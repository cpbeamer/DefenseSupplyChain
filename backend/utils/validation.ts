import { PrismaClient, SupplierStatus, CMMCLevel } from '@prisma/client';
import { ValidationResult } from '../types/index.js';

export class ValidationEngine {
  constructor(private prisma: PrismaClient) {}

  async validateSupplier(supplierId: string): Promise<ValidationResult> {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
      include: {
        obligations: {
          include: {
            clause: true,
            evidence: true
          }
        },
        evidence: true
      }
    });

    if (!supplier) {
      throw new Error('Supplier not found');
    }

    const gaps: string[] = [];
    const recommendations: string[] = [];

    const hasDFARS7012 = supplier.obligations.some(
      obligation => obligation.clause.clauseId.includes('252.204-7012')
    );

    const hasDFARS7019 = supplier.obligations.some(
      obligation => obligation.clause.clauseId.includes('252.204-7019')
    );

    const hasDFARS7020 = supplier.obligations.some(
      obligation => obligation.clause.clauseId.includes('252.204-7020')
    );

    const hasITARClause = supplier.obligations.some(
      obligation => obligation.clause.clauseId.toLowerCase().includes('itar') ||
                   obligation.clause.clauseId.includes('225-7048')
    );

    if (hasDFARS7012) {
      const hasSSP = supplier.evidence.some(
        evidence => evidence.fileType.toLowerCase().includes('ssp') ||
                   evidence.description?.toLowerCase().includes('system security plan')
      );

      if (!hasSSP) {
        gaps.push('Missing System Security Plan (SSP) for DFARS 252.204-7012 compliance');
        recommendations.push('Upload System Security Plan documenting NIST 800-171 controls implementation');
      }

      const hasIncidentPlan = supplier.evidence.some(
        evidence => evidence.description?.toLowerCase().includes('incident') ||
                   evidence.description?.toLowerCase().includes('cyber')
      );

      if (!hasIncidentPlan) {
        gaps.push('Missing Cyber Incident Response Plan for DFARS 252.204-7012');
        recommendations.push('Upload Cyber Incident Response Plan as required by DFARS 252.204-7012');
      }
    }

    if ((hasDFARS7019 || hasDFARS7020) && !supplier.sprsScore) {
      gaps.push('Missing SPRS score for NIST 800-171 assessment requirements');
      recommendations.push('Complete SPRS assessment and provide score');
    }

    if (supplier.sprsScore && supplier.sprsScore < 80) {
      gaps.push(`SPRS score (${supplier.sprsScore}) below recommended threshold of 80`);
      recommendations.push('Improve NIST 800-171 controls implementation to achieve higher SPRS score');
    }

    if (!supplier.cmmcLevel) {
      gaps.push('CMMC level not specified');
      recommendations.push('Complete CMMC assessment and provide certification level');
    } else if (supplier.cmmcLevel === CMMCLevel.LEVEL_1 && (hasDFARS7012 || hasDFARS7019 || hasDFARS7020)) {
      gaps.push('CMMC Level 1 may be insufficient for contracts with DFARS cybersecurity requirements');
      recommendations.push('Consider upgrading to CMMC Level 2 for enhanced cybersecurity requirements');
    }

    if (hasITARClause && !supplier.itarNumber) {
      gaps.push('ITAR registration required but not provided');
      recommendations.push('Provide ITAR registration number for export-controlled items');
    }

    let status: SupplierStatus;
    if (gaps.length === 0) {
      status = SupplierStatus.GREEN;
    } else if (gaps.some(gap => gap.includes('ITAR') || gap.includes('missing'))) {
      status = SupplierStatus.RED;
    } else {
      status = SupplierStatus.YELLOW;
    }

    await this.prisma.supplier.update({
      where: { id: supplierId },
      data: { status }
    });

    return {
      status,
      gaps,
      recommendations
    };
  }

  async validateAllSuppliers(organizationId: string): Promise<void> {
    const suppliers = await this.prisma.supplier.findMany({
      where: { organizationId }
    });

    await Promise.all(
      suppliers.map(supplier => this.validateSupplier(supplier.id))
    );
  }
}