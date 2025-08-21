import { FastifyInstance } from 'fastify';
import { TaskStatus } from '@prisma/client';

export async function taskRoutes(fastify: FastifyInstance) {
  fastify.post('/create', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { supplierId, obligationId, title, description, dueDate } = request.body as {
      supplierId: string;
      obligationId?: string;
      title: string;
      description: string;
      dueDate: string;
    };

    try {
      const supplier = await fastify.prisma.supplier.findFirst({
        where: {
          id: supplierId,
          organizationId: request.user!.organizationId
        }
      });

      if (!supplier) {
        return reply.status(404).send({ error: 'Supplier not found' });
      }

      const task = await fastify.prisma.task.create({
        data: {
          supplierId,
          obligationId: obligationId || null,
          assignedById: request.user!.id,
          title,
          description,
          dueDate: new Date(dueDate)
        },
        include: {
          supplier: true,
          obligation: {
            include: {
              clause: true
            }
          },
          assignedBy: true
        }
      });

      return task;
    } catch (error) {
      console.error('Task creation error:', error);
      return reply.status(500).send({ error: 'Failed to create task' });
    }
  });

  fastify.get('/', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { status, supplierId } = request.query as {
      status?: TaskStatus;
      supplierId?: string;
    };

    const where: any = {
      supplier: {
        organizationId: request.user!.organizationId
      }
    };

    if (status) {
      where.status = status;
    }

    if (supplierId) {
      where.supplierId = supplierId;
    }

    const tasks = await fastify.prisma.task.findMany({
      where,
      include: {
        supplier: true,
        obligation: {
          include: {
            clause: true
          }
        },
        assignedBy: true
      },
      orderBy: { dueDate: 'asc' }
    });

    const now = new Date();
    const tasksWithStatus = tasks.map(task => ({
      ...task,
      isOverdue: task.status !== TaskStatus.COMPLETED && new Date(task.dueDate) < now
    }));

    await Promise.all(
      tasksWithStatus
        .filter(task => task.isOverdue && task.status !== TaskStatus.OVERDUE)
        .map(task =>
          fastify.prisma.task.update({
            where: { id: task.id },
            data: { status: TaskStatus.OVERDUE }
          })
        )
    );

    return tasksWithStatus;
  });

  fastify.put('/:id/status', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { status } = request.body as { status: TaskStatus };

    try {
      const task = await fastify.prisma.task.findUnique({
        where: { id },
        include: {
          supplier: true
        }
      });

      if (!task) {
        return reply.status(404).send({ error: 'Task not found' });
      }

      const updatedTask = await fastify.prisma.task.update({
        where: { id },
        data: { 
          status,
          updatedAt: new Date()
        },
        include: {
          supplier: true,
          obligation: {
            include: {
              clause: true
            }
          },
          assignedBy: true
        }
      });

      if (status === TaskStatus.COMPLETED && task.obligationId) {
        await fastify.prisma.obligation.update({
          where: { id: task.obligationId },
          data: { completed: true }
        });
      }

      return updatedTask;
    } catch (error) {
      console.error('Task update error:', error);
      return reply.status(500).send({ error: 'Failed to update task' });
    }
  });

  fastify.get('/supplier/:supplierId', async (request, reply) => {
    const { supplierId } = request.params as { supplierId: string };

    const tasks = await fastify.prisma.task.findMany({
      where: { supplierId },
      include: {
        obligation: {
          include: {
            clause: true
          }
        },
        assignedBy: true
      },
      orderBy: { dueDate: 'asc' }
    });

    return tasks;
  });

  fastify.post('/:id/evidence', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const data = await request.file();
      
      if (!data) {
        return reply.status(400).send({ error: 'No file uploaded' });
      }

      const task = await fastify.prisma.task.findUnique({
        where: { id },
        include: { supplier: true }
      });

      if (!task) {
        return reply.status(404).send({ error: 'Task not found' });
      }

      const uploadDir = './uploads/tasks';
      const fs = await import('fs/promises');
      const path = await import('path');
      
      await fs.mkdir(uploadDir, { recursive: true });
      
      const filename = `${Date.now()}-${data.filename}`;
      const filePath = path.join(uploadDir, filename);
      
      const buffer = await data.toBuffer();
      await fs.writeFile(filePath, buffer);

      const evidence = await fastify.prisma.evidence.create({
        data: {
          supplierId: task.supplierId,
          obligationId: task.obligationId,
          fileName: data.filename!,
          filePath,
          fileType: data.mimetype!,
          description: `Evidence for task: ${task.title}`
        }
      });

      await fastify.prisma.task.update({
        where: { id },
        data: { status: TaskStatus.COMPLETED }
      });

      return { evidence, message: 'Evidence uploaded and task completed' };
    } catch (error) {
      console.error('Task evidence upload error:', error);
      return reply.status(500).send({ error: 'Failed to upload evidence' });
    }
  });
}