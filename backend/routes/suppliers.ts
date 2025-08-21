import { FastifyInstance } from 'fastify';
import path from 'path';
import fs from 'fs/promises';
import { ValidationEngine } from '../utils/validation.js';
import { AuditLogger } from '../utils/audit.js';
import { CMMCLevel } from '@prisma/client';

export async function supplierRoutes(fastify: FastifyInstance) {
  const validationEngine = new ValidationEngine(fastify.prisma);
  const auditLogger = new AuditLogger(fastify.prisma);

  fastify.post('/', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { name, email, contactPerson } = request.body as {
      name: string;
      email: string;
      contactPerson: string;
    };

    try {
      const supplier = await fastify.prisma.supplier.create({
        data: {
          name,
          email,
          contactPerson,
          organizationId: request.user!.organizationId
        }
      });

      return supplier;
    } catch (error) {
      console.error('Supplier creation error:', error);
      return reply.status(500).send({ error: 'Failed to create supplier' });
    }
  });

  fastify.get('/', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const suppliers = await fastify.prisma.supplier.findMany({
      where: {
        organizationId: request.user!.organizationId
      },
      include: {
        _count: {
          select: {
            obligations: true,
            evidence: true,
            tasks: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return suppliers;
  });

  fastify.get('/:id', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const supplier = await fastify.prisma.supplier.findFirst({
      where: {
        id,
        organizationId: request.user!.organizationId
      },
      include: {
        obligations: {
          include: {
            clause: true,
            evidence: true
          }
        },
        evidence: true,
        tasks: {
          include: {
            assignedBy: true
          }
        },
        purchaseOrders: true
      }
    });

    if (!supplier) {
      return reply.status(404).send({ error: 'Supplier not found' });
    }

    return supplier;
  });

  fastify.post('/:id/attest', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { cmmcLevel, sprsScore, itarNumber } = request.body as {
      cmmcLevel?: CMMCLevel;
      sprsScore?: number;
      itarNumber?: string;
    };

    try {
      const supplier = await fastify.prisma.supplier.findUnique({
        where: { id }
      });

      if (!supplier) {
        return reply.status(404).send({ error: 'Supplier not found' });
      }

      const updatedSupplier = await fastify.prisma.supplier.update({
        where: { id },
        data: {
          cmmcLevel,
          sprsScore,
          itarNumber
        }
      });

      await auditLogger.supplierAttestation(
        supplier.organizationId,
        id,
        { cmmcLevel, sprsScore, itarNumber }
      );

      const validation = await validationEngine.validateSupplier(id);

      return {
        supplier: updatedSupplier,
        validation
      };
    } catch (error) {
      console.error('Attestation error:', error);
      return reply.status(500).send({ error: 'Failed to update attestation' });
    }
  });

  fastify.post('/:id/evidence', async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const data = await request.file();
      
      if (!data) {
        return reply.status(400).send({ error: 'No file uploaded' });
      }

      const { description, obligationId } = request.body as any;

      const supplier = await fastify.prisma.supplier.findUnique({
        where: { id }
      });

      if (!supplier) {
        return reply.status(404).send({ error: 'Supplier not found' });
      }

      const uploadDir = path.join(process.env.UPLOAD_DIR || './uploads', 'evidence');
      await fs.mkdir(uploadDir, { recursive: true });
      
      const filename = `${Date.now()}-${data.filename}`;
      const filePath = path.join(uploadDir, filename);
      
      const buffer = await data.toBuffer();
      await fs.writeFile(filePath, buffer);

      const evidence = await fastify.prisma.evidence.create({
        data: {
          supplierId: id,
          obligationId: obligationId || null,
          fileName: data.filename!,
          filePath,
          fileType: data.mimetype!,
          description: description || null
        }
      });

      const validation = await validationEngine.validateSupplier(id);

      return {
        evidence,
        validation
      };
    } catch (error) {
      console.error('Evidence upload error:', error);
      return reply.status(500).send({ error: 'Failed to upload evidence' });
    }
  });

  fastify.post('/validate/:id', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const supplier = await fastify.prisma.supplier.findFirst({
        where: {
          id,
          organizationId: request.user!.organizationId
        }
      });

      if (!supplier) {
        return reply.status(404).send({ error: 'Supplier not found' });
      }

      const validation = await validationEngine.validateSupplier(id);
      return validation;
    } catch (error) {
      console.error('Validation error:', error);
      return reply.status(500).send({ error: 'Validation failed' });
    }
  });

  fastify.get('/:id/portal', async (request, reply) => {
    const { id } = request.params as { id: string };

    const supplier = await fastify.prisma.supplier.findUnique({
      where: { id },
      include: {
        obligations: {
          include: {
            clause: true,
            evidence: true
          }
        },
        evidence: true,
        tasks: {
          where: {
            status: { in: ['PENDING', 'IN_PROGRESS'] }
          }
        }
      }
    });

    if (!supplier) {
      return reply.status(404).send({ error: 'Supplier not found' });
    }

    const completedObligations = supplier.obligations.filter(o => o.completed).length;
    const totalObligations = supplier.obligations.length;
    const completionPercentage = totalObligations > 0 ? (completedObligations / totalObligations) * 100 : 0;

    return {
      supplier: {
        id: supplier.id,
        name: supplier.name,
        email: supplier.email,
        contactPerson: supplier.contactPerson,
        status: supplier.status,
        cmmcLevel: supplier.cmmcLevel,
        sprsScore: supplier.sprsScore,
        itarNumber: supplier.itarNumber
      },
      obligations: supplier.obligations,
      evidence: supplier.evidence,
      tasks: supplier.tasks,
      progress: {
        completedObligations,
        totalObligations,
        percentage: Math.round(completionPercentage)
      }
    };
  });
}