import { FastifyInstance } from 'fastify';
import path from 'path';
import fs from 'fs/promises';
import { ContractParser } from '../utils/contractParser.js';
import { AuditLogger } from '../utils/audit.js';

export async function contractRoutes(fastify: FastifyInstance) {
  const contractParser = new ContractParser();
  const auditLogger = new AuditLogger(fastify.prisma);

  fastify.post('/upload', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    try {
      const data = await request.file();
      
      if (!data) {
        return reply.status(400).send({ error: 'No file uploaded' });
      }

      const { title, contractNumber } = request.body as any;
      
      if (!title || !contractNumber) {
        return reply.status(400).send({ error: 'Title and contract number are required' });
      }

      const uploadDir = process.env.UPLOAD_DIR || './uploads';
      await fs.mkdir(uploadDir, { recursive: true });
      
      const filename = `${Date.now()}-${data.filename}`;
      const filePath = path.join(uploadDir, filename);
      
      const buffer = await data.toBuffer();
      await fs.writeFile(filePath, buffer);

      const contract = await fastify.prisma.contract.create({
        data: {
          title,
          contractNumber,
          filePath,
          organizationId: request.user!.organizationId
        }
      });

      return { 
        id: contract.id,
        title: contract.title,
        contractNumber: contract.contractNumber,
        createdAt: contract.createdAt
      };
    } catch (error) {
      console.error('Upload error:', error);
      return reply.status(500).send({ error: 'Upload failed' });
    }
  });

  fastify.post('/parse', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { contractId } = request.body as { contractId: string };

    try {
      const contract = await fastify.prisma.contract.findFirst({
        where: {
          id: contractId,
          organizationId: request.user!.organizationId
        }
      });

      if (!contract) {
        return reply.status(404).send({ error: 'Contract not found' });
      }

      const clauses = await contractParser.parseContract(contract.filePath);

      const createdClauses = await Promise.all(
        clauses.map(clause =>
          fastify.prisma.clause.create({
            data: {
              clauseId: clause.clauseId,
              title: clause.title,
              description: clause.description,
              requiredFlowDown: clause.requiredFlowDown,
              contractId: contract.id
            }
          })
        )
      );

      await fastify.prisma.contract.update({
        where: { id: contract.id },
        data: { parsedAt: new Date() }
      });

      await auditLogger.contractParsed(
        request.user!.organizationId,
        contract.id,
        request.user!.id,
        createdClauses
      );

      return { 
        contractId: contract.id,
        clauses: createdClauses
      };
    } catch (error) {
      console.error('Parse error:', error);
      return reply.status(500).send({ error: 'Parsing failed' });
    }
  });

  fastify.get('/', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const contracts = await fastify.prisma.contract.findMany({
      where: {
        organizationId: request.user!.organizationId
      },
      include: {
        clauses: true,
        _count: {
          select: {
            flowDowns: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    });

    return contracts;
  });

  fastify.get('/:id', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const { id } = request.params as { id: string };

    const contract = await fastify.prisma.contract.findFirst({
      where: {
        id,
        organizationId: request.user!.organizationId
      },
      include: {
        clauses: true,
        flowDowns: {
          include: {
            supplier: true,
            obligations: true
          }
        }
      }
    });

    if (!contract) {
      return reply.status(404).send({ error: 'Contract not found' });
    }

    return contract;
  });
}