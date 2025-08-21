import { FastifyInstance } from 'fastify';
import { POStatus, SupplierStatus } from '@prisma/client';
import { AuditLogger } from '../utils/audit.js';

export async function procurementRoutes(fastify: FastifyInstance) {
  const auditLogger = new AuditLogger(fastify.prisma);

  fastify.post('/po/create', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { poNumber, supplierId, amount, description } = request.body as {
      poNumber: string;
      supplierId: string;
      amount?: number;
      description?: string;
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

      const status = supplier.status === SupplierStatus.GREEN ? POStatus.RELEASED : POStatus.BLOCKED;

      const po = await fastify.prisma.purchaseOrder.create({
        data: {
          poNumber,
          supplierId,
          amount,
          description,
          status
        },
        include: {
          supplier: true
        }
      });

      await auditLogger.poStatusChanged(
        request.user!.organizationId,
        po.id,
        '',
        status,
        request.user!.id
      );

      return po;
    } catch (error) {
      if (error.code === 'P2002') {
        return reply.status(400).send({ error: 'PO number already exists' });
      }
      console.error('PO creation error:', error);
      return reply.status(500).send({ error: 'Failed to create purchase order' });
    }
  });

  fastify.post('/check', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { poNumber } = request.body as { poNumber: string };

    try {
      const po = await fastify.prisma.purchaseOrder.findFirst({
        where: {
          poNumber,
          supplier: {
            organizationId: request.user!.organizationId
          }
        },
        include: {
          supplier: true
        }
      });

      if (!po) {
        return reply.status(404).send({ error: 'Purchase order not found' });
      }

      const newStatus = po.supplier.status === SupplierStatus.GREEN ? POStatus.RELEASED : POStatus.BLOCKED;

      if (newStatus !== po.status) {
        await fastify.prisma.purchaseOrder.update({
          where: { id: po.id },
          data: { status: newStatus }
        });

        await auditLogger.poStatusChanged(
          request.user!.organizationId,
          po.id,
          po.status,
          newStatus,
          request.user!.id
        );
      }

      return {
        poNumber: po.poNumber,
        status: newStatus,
        supplier: {
          id: po.supplier.id,
          name: po.supplier.name,
          status: po.supplier.status
        },
        blocked: newStatus === POStatus.BLOCKED,
        reason: newStatus === POStatus.BLOCKED ? 
          `Supplier status is ${po.supplier.status}. Must be GREEN to release PO.` : 
          null
      };
    } catch (error) {
      console.error('PO check error:', error);
      return reply.status(500).send({ error: 'Failed to check purchase order' });
    }
  });

  fastify.get('/po', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { status, supplierId } = request.query as {
      status?: POStatus;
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

    const pos = await fastify.prisma.purchaseOrder.findMany({
      where,
      include: {
        supplier: true
      },
      orderBy: { createdAt: 'desc' }
    });

    return pos;
  });

  fastify.get('/po/:id', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const po = await fastify.prisma.purchaseOrder.findFirst({
      where: {
        id,
        supplier: {
          organizationId: request.user!.organizationId
        }
      },
      include: {
        supplier: {
          include: {
            obligations: {
              include: {
                clause: true
              }
            },
            tasks: {
              where: {
                status: { in: ['PENDING', 'IN_PROGRESS', 'OVERDUE'] }
              }
            }
          }
        }
      }
    });

    if (!po) {
      return reply.status(404).send({ error: 'Purchase order not found' });
    }

    return po;
  });

  fastify.post('/po/:id/release', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    try {
      const po = await fastify.prisma.purchaseOrder.findFirst({
        where: {
          id,
          supplier: {
            organizationId: request.user!.organizationId
          }
        },
        include: {
          supplier: true
        }
      });

      if (!po) {
        return reply.status(404).send({ error: 'Purchase order not found' });
      }

      if (po.supplier.status !== SupplierStatus.GREEN) {
        return reply.status(400).send({ 
          error: 'Cannot release PO. Supplier status must be GREEN.',
          supplierStatus: po.supplier.status
        });
      }

      const updatedPO = await fastify.prisma.purchaseOrder.update({
        where: { id },
        data: { status: POStatus.RELEASED },
        include: {
          supplier: true
        }
      });

      await auditLogger.poStatusChanged(
        request.user!.organizationId,
        po.id,
        po.status,
        POStatus.RELEASED,
        request.user!.id
      );

      return updatedPO;
    } catch (error) {
      console.error('PO release error:', error);
      return reply.status(500).send({ error: 'Failed to release purchase order' });
    }
  });

  fastify.get('/integration/status', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const stats = await fastify.prisma.purchaseOrder.groupBy({
      by: ['status'],
      where: {
        supplier: {
          organizationId: request.user!.organizationId
        }
      },
      _count: true
    });

    const suppliers = await fastify.prisma.supplier.groupBy({
      by: ['status'],
      where: {
        organizationId: request.user!.organizationId
      },
      _count: true
    });

    return {
      purchaseOrders: stats,
      suppliers: suppliers,
      integrationActive: true,
      lastSync: new Date().toISOString()
    };
  });
}