import { UserRole, SupplierStatus, TaskStatus, CMMCLevel, POStatus } from '@prisma/client';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
}

export interface ParsedClause {
  clauseId: string;
  title: string;
  description: string;
  requiredFlowDown: boolean;
}

export interface SupplierAttestation {
  cmmcLevel?: CMMCLevel;
  sprsScore?: number;
  itarNumber?: string;
  evidence: {
    fileName: string;
    fileType: string;
    description?: string;
  }[];
}

export interface ValidationResult {
  status: SupplierStatus;
  gaps: string[];
  recommendations: string[];
}

export interface AuditLogEntry {
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: any;
  newValues?: any;
  userId?: string;
  timestamp: Date;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthenticatedUser;
  }
  
  interface FastifyInstance {
    prisma: import('@prisma/client').PrismaClient;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}