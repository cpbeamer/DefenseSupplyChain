import { PrismaClient } from '@prisma/client';
import { AuditLogEntry } from '../types/index.js';

export class AuditLogger {
  constructor(private prisma: PrismaClient) {}

  async log(organizationId: string, entry: AuditLogEntry) {
    await this.prisma.auditLog.create({
      data: {
        organizationId,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        oldValues: entry.oldValues || null,
        newValues: entry.newValues || null,
        userId: entry.userId || null,
        timestamp: entry.timestamp
      }
    });
  }

  async contractParsed(organizationId: string, contractId: string, userId: string, clauses: any[]) {
    return this.log(organizationId, {
      action: 'CONTRACT_PARSED',
      entityType: 'Contract',
      entityId: contractId,
      newValues: { clausesCount: clauses.length, clauses },
      userId,
      timestamp: new Date()
    });
  }

  async flowDownGenerated(organizationId: string, flowDownId: string, userId: string, obligations: any[]) {
    return this.log(organizationId, {
      action: 'FLOW_DOWN_GENERATED',
      entityType: 'FlowDown',
      entityId: flowDownId,
      newValues: { obligationsCount: obligations.length },
      userId,
      timestamp: new Date()
    });
  }

  async supplierAttestation(organizationId: string, supplierId: string, attestation: any) {
    return this.log(organizationId, {
      action: 'SUPPLIER_ATTESTATION',
      entityType: 'Supplier',
      entityId: supplierId,
      newValues: attestation,
      timestamp: new Date()
    });
  }

  async poStatusChanged(organizationId: string, poId: string, oldStatus: string, newStatus: string, userId?: string) {
    return this.log(organizationId, {
      action: 'PO_STATUS_CHANGED',
      entityType: 'PurchaseOrder',
      entityId: poId,
      oldValues: { status: oldStatus },
      newValues: { status: newStatus },
      userId,
      timestamp: new Date()
    });
  }
}