import { FastifyInstance } from 'fastify';
import { AuditLogger } from '../utils/audit.js';

export async function flowDownRoutes(fastify: FastifyInstance) {
  const auditLogger = new AuditLogger(fastify.prisma);

  fastify.post('/generate', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { contractId, supplierId, poNumber } = request.body as {
      contractId: string;
      supplierId: string;
      poNumber?: string;
    };

    try {
      const contract = await fastify.prisma.contract.findFirst({
        where: {
          id: contractId,
          organizationId: request.user!.organizationId
        },
        include: {
          clauses: {
            where: {
              requiredFlowDown: true
            }
          }
        }
      });

      if (!contract) {
        return reply.status(404).send({ error: 'Contract not found' });
      }

      const supplier = await fastify.prisma.supplier.findFirst({
        where: {
          id: supplierId,
          organizationId: request.user!.organizationId
        }
      });

      if (!supplier) {
        return reply.status(404).send({ error: 'Supplier not found' });
      }

      const existingFlowDown = await fastify.prisma.flowDown.findFirst({
        where: {
          contractId,
          supplierId
        }
      });

      if (existingFlowDown) {
        return reply.status(400).send({ error: 'Flow-down already exists for this supplier and contract' });
      }

      const flowDown = await fastify.prisma.flowDown.create({
        data: {
          contractId,
          supplierId,
          poNumber
        }
      });

      const obligations = await Promise.all(
        contract.clauses.map(clause =>
          fastify.prisma.obligation.create({
            data: {
              flowDownId: flowDown.id,
              clauseId: clause.id,
              supplierId
            }
          })
        )
      );

      await auditLogger.flowDownGenerated(
        request.user!.organizationId,
        flowDown.id,
        request.user!.id,
        obligations
      );

      return {
        flowDown,
        obligations: obligations.map(obligation => ({
          id: obligation.id,
          clauseId: obligation.clauseId,
          completed: obligation.completed,
          clause: contract.clauses.find(c => c.id === obligation.clauseId)
        }))
      };
    } catch (error) {
      console.error('Flow-down generation error:', error);
      return reply.status(500).send({ error: 'Failed to generate flow-down' });
    }
  });

  fastify.get('/contract/:contractId', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { contractId } = request.params as { contractId: string };

    const flowDowns = await fastify.prisma.flowDown.findMany({
      where: {
        contractId,
        contract: {
          organizationId: request.user!.organizationId
        }
      },
      include: {
        supplier: true,
        obligations: {
          include: {
            clause: true
          }
        }
      }
    });

    return flowDowns;
  });

  fastify.get('/supplier/:supplierId', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { supplierId } = request.params as { supplierId: string };

    const flowDowns = await fastify.prisma.flowDown.findMany({
      where: {
        supplierId,
        supplier: {
          organizationId: request.user!.organizationId
        }
      },
      include: {
        contract: true,
        obligations: {
          include: {
            clause: true,
            evidence: true
          }
        }
      }
    });

    return flowDowns;
  });

  fastify.get('/:id/packet', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const flowDown = await fastify.prisma.flowDown.findFirst({
      where: {
        id,
        contract: {
          organizationId: request.user!.organizationId
        }
      },
      include: {
        contract: true,
        supplier: true,
        obligations: {
          include: {
            clause: true
          }
        }
      }
    });

    if (!flowDown) {
      return reply.status(404).send({ error: 'Flow-down not found' });
    }

    const packet = {
      contract: flowDown.contract,
      supplier: flowDown.supplier,
      poNumber: flowDown.poNumber,
      obligations: flowDown.obligations.map(obligation => ({
        clauseId: obligation.clause.clauseId,
        title: obligation.clause.title,
        description: obligation.clause.description,
        completed: obligation.completed
      })),
      generatedAt: flowDown.createdAt
    };

    return packet;
  });
}