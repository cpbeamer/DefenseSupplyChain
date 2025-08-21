import { PrismaClient, UserRole, CMMCLevel, SupplierStatus, POStatus } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  const organization = await prisma.organization.create({
    data: {
      name: 'Acme Defense Corp',
      domain: 'acmedefense.com'
    }
  });

  console.log(`Created organization: ${organization.name}`);

  const passwordHash = await bcrypt.hash('password123', 12);

  const complianceManager = await prisma.user.create({
    data: {
      email: 'compliance@acmedefense.com',
      name: 'Jane Compliance',
      passwordHash,
      role: UserRole.COMPLIANCE_MANAGER,
      organizationId: organization.id
    }
  });

  const procurementManager = await prisma.user.create({
    data: {
      email: 'procurement@acmedefense.com',
      name: 'John Procurement',
      passwordHash,
      role: UserRole.PROCUREMENT_MANAGER,
      organizationId: organization.id
    }
  });

  const auditor = await prisma.user.create({
    data: {
      email: 'auditor@acmedefense.com',
      name: 'Alice Auditor',
      passwordHash,
      role: UserRole.AUDITOR,
      organizationId: organization.id
    }
  });

  console.log('Created users');

  const contract = await prisma.contract.create({
    data: {
      title: 'DoD R&D Contract 2025',
      contractNumber: 'DOD-RD-2025-001',
      filePath: '/fake/path/contract.pdf',
      organizationId: organization.id,
      parsedAt: new Date()
    }
  });

  console.log(`Created contract: ${contract.title}`);

  const clauses = await Promise.all([
    prisma.clause.create({
      data: {
        clauseId: 'DFARS 252.204-7012',
        title: 'Safeguarding Covered Defense Information and Cyber Incident Reporting',
        description: 'Requirements for protecting covered defense information and reporting cyber incidents',
        requiredFlowDown: true,
        contractId: contract.id
      }
    }),
    prisma.clause.create({
      data: {
        clauseId: 'DFARS 252.204-7019',
        title: 'Notice of NIST SP 800-171 DoD Assessment Requirements',
        description: 'Notice that contractor may be subject to DoD assessment of NIST SP 800-171 implementation',
        requiredFlowDown: true,
        contractId: contract.id
      }
    }),
    prisma.clause.create({
      data: {
        clauseId: 'DFARS 252.204-7020',
        title: 'NIST SP 800-171 DoD Basic Assessment Requirements',
        description: 'Requirements for basic assessment of NIST SP 800-171 security controls',
        requiredFlowDown: true,
        contractId: contract.id
      }
    }),
    prisma.clause.create({
      data: {
        clauseId: 'DFARS 252.225-7048',
        title: 'Export-Controlled Items',
        description: 'Requirements for handling export-controlled items and ITAR compliance',
        requiredFlowDown: true,
        contractId: contract.id
      }
    })
  ]);

  console.log('Created clauses');

  const supplierA = await prisma.supplier.create({
    data: {
      name: 'TechCorp Industries',
      email: 'supplier@techcorp.com',
      contactPerson: 'Bob Tech',
      organizationId: organization.id,
      status: SupplierStatus.YELLOW,
      cmmcLevel: CMMCLevel.LEVEL_2,
      sprsScore: 88
    }
  });

  const supplierB = await prisma.supplier.create({
    data: {
      name: 'SecureManufacturing LLC',
      email: 'contact@securemanufacturing.com',
      contactPerson: 'Carol Secure',
      organizationId: organization.id,
      status: SupplierStatus.RED
    }
  });

  console.log('Created suppliers');

  const flowDownA = await prisma.flowDown.create({
    data: {
      contractId: contract.id,
      supplierId: supplierA.id,
      poNumber: 'PO-2025-001'
    }
  });

  const flowDownB = await prisma.flowDown.create({
    data: {
      contractId: contract.id,
      supplierId: supplierB.id,
      poNumber: 'PO-2025-002'
    }
  });

  console.log('Created flow-downs');

  const obligationsA = await Promise.all(
    clauses.map(clause =>
      prisma.obligation.create({
        data: {
          flowDownId: flowDownA.id,
          clauseId: clause.id,
          supplierId: supplierA.id,
          completed: clause.clauseId === 'DFARS 252.204-7019'
        }
      })
    )
  );

  const obligationsB = await Promise.all(
    clauses.map(clause =>
      prisma.obligation.create({
        data: {
          flowDownId: flowDownB.id,
          clauseId: clause.id,
          supplierId: supplierB.id,
          completed: false
        }
      })
    )
  );

  console.log('Created obligations');

  await prisma.evidence.create({
    data: {
      supplierId: supplierA.id,
      obligationId: obligationsA.find(o => o.clauseId === clauses[1].id)?.id,
      fileName: 'nist-assessment-report.pdf',
      filePath: '/fake/path/evidence/nist-assessment.pdf',
      fileType: 'application/pdf',
      description: 'NIST SP 800-171 Assessment Report'
    }
  });

  const task = await prisma.task.create({
    data: {
      supplierId: supplierA.id,
      obligationId: obligationsA.find(o => o.clauseId === clauses[0].id)?.id,
      assignedById: complianceManager.id,
      title: 'Upload System Security Plan',
      description: 'Please upload your System Security Plan (SSP) documenting NIST 800-171 controls implementation as required by DFARS 252.204-7012.',
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    }
  });

  const taskB = await prisma.task.create({
    data: {
      supplierId: supplierB.id,
      obligationId: obligationsB.find(o => o.clauseId === clauses[3].id)?.id,
      assignedById: complianceManager.id,
      title: 'Provide ITAR Registration',
      description: 'Please provide your ITAR registration number as required for export-controlled items.',
      dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000)
    }
  });

  console.log('Created tasks');

  const poA = await prisma.purchaseOrder.create({
    data: {
      poNumber: 'PO-2025-001',
      supplierId: supplierA.id,
      status: POStatus.BLOCKED,
      amount: 250000,
      description: 'Advanced radar components'
    }
  });

  const poB = await prisma.purchaseOrder.create({
    data: {
      poNumber: 'PO-2025-002',
      supplierId: supplierB.id,
      status: POStatus.BLOCKED,
      amount: 150000,
      description: 'Secure communication modules'
    }
  });

  console.log('Created purchase orders');

  await Promise.all([
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: complianceManager.id,
        action: 'CONTRACT_PARSED',
        entityType: 'Contract',
        entityId: contract.id,
        newValues: { clausesCount: clauses.length },
        timestamp: new Date()
      }
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: complianceManager.id,
        action: 'FLOW_DOWN_GENERATED',
        entityType: 'FlowDown',
        entityId: flowDownA.id,
        newValues: { obligationsCount: obligationsA.length },
        timestamp: new Date()
      }
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        action: 'SUPPLIER_ATTESTATION',
        entityType: 'Supplier',
        entityId: supplierA.id,
        newValues: { cmmcLevel: CMMCLevel.LEVEL_2, sprsScore: 88 },
        timestamp: new Date()
      }
    }),
    prisma.auditLog.create({
      data: {
        organizationId: organization.id,
        userId: procurementManager.id,
        action: 'PO_STATUS_CHANGED',
        entityType: 'PurchaseOrder',
        entityId: poA.id,
        oldValues: { status: '' },
        newValues: { status: POStatus.BLOCKED },
        timestamp: new Date()
      }
    })
  ]);

  console.log('Created audit logs');

  console.log('Seed completed successfully!');
  console.log('\nTest users created:');
  console.log('- compliance@acmedefense.com (Compliance Manager)');
  console.log('- procurement@acmedefense.com (Procurement Manager)');
  console.log('- auditor@acmedefense.com (Auditor)');
  console.log('- Password for all users: password123');
  console.log('\nSample data:');
  console.log('- 1 DoD contract with 4 DFARS clauses');
  console.log('- 2 suppliers (TechCorp: YELLOW status, SecureManufacturing: RED status)');
  console.log('- Flow-down obligations generated');
  console.log('- 2 corrective action tasks');
  console.log('- 2 blocked purchase orders');
  console.log('- Audit trail with sample entries');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });