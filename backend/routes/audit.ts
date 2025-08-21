import { FastifyInstance } from 'fastify';
import { UserRole } from '@prisma/client';
import * as archiver from 'archiver';
import fs from 'fs';
import path from 'path';

export async function auditRoutes(fastify: FastifyInstance) {
  fastify.get('/logs', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    if (request.user!.role !== UserRole.AUDITOR && request.user!.role !== UserRole.COMPLIANCE_MANAGER) {
      return reply.status(403).send({ error: 'Insufficient permissions' });
    }

    const { page = 1, limit = 50, entityType, action, startDate, endDate } = request.query as {
      page?: number;
      limit?: number;
      entityType?: string;
      action?: string;
      startDate?: string;
      endDate?: string;
    };

    const where: any = {
      organizationId: request.user!.organizationId
    };

    if (entityType) {
      where.entityType = entityType;
    }

    if (action) {
      where.action = action;
    }

    if (startDate || endDate) {
      where.timestamp = {};
      if (startDate) {
        where.timestamp.gte = new Date(startDate);
      }
      if (endDate) {
        where.timestamp.lte = new Date(endDate);
      }
    }

    const [logs, total] = await Promise.all([
      fastify.prisma.auditLog.findMany({
        where,
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true
            }
          }
        },
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      fastify.prisma.auditLog.count({ where })
    ]);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  });

  fastify.get('/export', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    if (request.user!.role !== UserRole.AUDITOR && request.user!.role !== UserRole.COMPLIANCE_MANAGER) {
      return reply.status(403).send({ error: 'Insufficient permissions' });
    }

    const { startDate, endDate } = request.query as {
      startDate?: string;
      endDate?: string;
    };

    try {
      const where: any = {
        organizationId: request.user!.organizationId
      };

      if (startDate || endDate) {
        where.timestamp = {};
        if (startDate) {
          where.timestamp.gte = new Date(startDate);
        }
        if (endDate) {
          where.timestamp.lte = new Date(endDate);
        }
      }

      const [organization, contracts, suppliers, auditLogs] = await Promise.all([
        fastify.prisma.organization.findUnique({
          where: { id: request.user!.organizationId }
        }),
        fastify.prisma.contract.findMany({
          where: { organizationId: request.user!.organizationId },
          include: {
            clauses: true,
            flowDowns: {
              include: {
                supplier: true,
                obligations: true
              }
            }
          }
        }),
        fastify.prisma.supplier.findMany({
          where: { organizationId: request.user!.organizationId },
          include: {
            obligations: {
              include: {
                clause: true
              }
            },
            evidence: true,
            tasks: true,
            purchaseOrders: true
          }
        }),
        fastify.prisma.auditLog.findMany({
          where,
          include: {
            user: {
              select: {
                name: true,
                email: true,
                role: true
              }
            }
          },
          orderBy: { timestamp: 'desc' }
        })
      ]);

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const zipFileName = `audit-export-${timestamp}.zip`;
      const zipPath = path.join('./uploads', zipFileName);

      const output = fs.createWriteStream(zipPath);
      const archive = archiver('zip', { zlib: { level: 9 } });

      output.on('close', () => {
        console.log(`Archive created: ${archive.pointer()} total bytes`);
      });

      archive.on('error', (err) => {
        throw err;
      });

      archive.pipe(output);

      const auditData = {
        organization,
        exportedAt: new Date().toISOString(),
        exportedBy: {
          id: request.user!.id,
          name: request.user!.name,
          email: request.user!.email
        },
        summary: {
          contractsCount: contracts.length,
          suppliersCount: suppliers.length,
          auditLogsCount: auditLogs.length,
          dateRange: {
            start: startDate || 'All time',
            end: endDate || 'All time'
          }
        },
        contracts: contracts.map(contract => ({
          id: contract.id,
          title: contract.title,
          contractNumber: contract.contractNumber,
          parsedAt: contract.parsedAt,
          clausesCount: contract.clauses.length,
          clauses: contract.clauses,
          flowDowns: contract.flowDowns.map(fd => ({
            id: fd.id,
            supplier: fd.supplier.name,
            poNumber: fd.poNumber,
            obligationsCount: fd.obligations.length,
            createdAt: fd.createdAt
          }))
        })),
        suppliers: suppliers.map(supplier => ({
          id: supplier.id,
          name: supplier.name,
          email: supplier.email,
          status: supplier.status,
          cmmcLevel: supplier.cmmcLevel,
          sprsScore: supplier.sprsScore,
          itarNumber: supplier.itarNumber,
          obligationsCount: supplier.obligations.length,
          evidenceCount: supplier.evidence.length,
          tasksCount: supplier.tasks.length,
          purchaseOrdersCount: supplier.purchaseOrders.length,
          obligations: supplier.obligations.map(o => ({
            id: o.id,
            clauseId: o.clause.clauseId,
            title: o.clause.title,
            completed: o.completed
          })),
          evidence: supplier.evidence.map(e => ({
            id: e.id,
            fileName: e.fileName,
            fileType: e.fileType,
            description: e.description,
            uploadedAt: e.uploadedAt
          }))
        })),
        auditLogs
      };

      archive.append(JSON.stringify(auditData, null, 2), { name: 'audit-data.json' });

      const evidenceFiles = suppliers.flatMap(s => s.evidence);
      for (const evidence of evidenceFiles) {
        try {
          if (fs.existsSync(evidence.filePath)) {
            archive.file(evidence.filePath, { 
              name: `evidence/${evidence.supplierId}/${evidence.fileName}` 
            });
          }
        } catch (err) {
          console.warn(`Could not include evidence file: ${evidence.filePath}`);
        }
      }

      await archive.finalize();

      return new Promise((resolve, reject) => {
        output.on('close', () => {
          reply.type('application/zip');
          reply.header('Content-Disposition', `attachment; filename="${zipFileName}"`);
          
          const fileStream = fs.createReadStream(zipPath);
          fileStream.on('end', () => {
            fs.unlinkSync(zipPath);
          });
          
          resolve(reply.send(fileStream));
        });

        output.on('error', reject);
      });

    } catch (error) {
      console.error('Export error:', error);
      return reply.status(500).send({ error: 'Export failed' });
    }
  });

  fastify.get('/stats', { 
    preHandler: fastify.authenticate 
  }, async (request, reply) => {
    const [
      totalContracts,
      totalSuppliers,
      suppliersGreen,
      suppliersYellow,
      suppliersRed,
      totalPOs,
      blockedPOs,
      releasedPOs,
      totalTasks,
      overdueTasks
    ] = await Promise.all([
      fastify.prisma.contract.count({
        where: { organizationId: request.user!.organizationId }
      }),
      fastify.prisma.supplier.count({
        where: { organizationId: request.user!.organizationId }
      }),
      fastify.prisma.supplier.count({
        where: { 
          organizationId: request.user!.organizationId,
          status: 'GREEN'
        }
      }),
      fastify.prisma.supplier.count({
        where: { 
          organizationId: request.user!.organizationId,
          status: 'YELLOW'
        }
      }),
      fastify.prisma.supplier.count({
        where: { 
          organizationId: request.user!.organizationId,
          status: 'RED'
        }
      }),
      fastify.prisma.purchaseOrder.count({
        where: {
          supplier: {
            organizationId: request.user!.organizationId
          }
        }
      }),
      fastify.prisma.purchaseOrder.count({
        where: {
          status: 'BLOCKED',
          supplier: {
            organizationId: request.user!.organizationId
          }
        }
      }),
      fastify.prisma.purchaseOrder.count({
        where: {
          status: 'RELEASED',
          supplier: {
            organizationId: request.user!.organizationId
          }
        }
      }),
      fastify.prisma.task.count({
        where: {
          supplier: {
            organizationId: request.user!.organizationId
          }
        }
      }),
      fastify.prisma.task.count({
        where: {
          status: 'OVERDUE',
          supplier: {
            organizationId: request.user!.organizationId
          }
        }
      })
    ]);

    return {
      contracts: { total: totalContracts },
      suppliers: {
        total: totalSuppliers,
        green: suppliersGreen,
        yellow: suppliersYellow,
        red: suppliersRed
      },
      purchaseOrders: {
        total: totalPOs,
        blocked: blockedPOs,
        released: releasedPOs
      },
      tasks: {
        total: totalTasks,
        overdue: overdueTasks
      }
    };
  });
}