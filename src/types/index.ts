export enum UserRole {
  COMPLIANCE_MANAGER = 'COMPLIANCE_MANAGER',
  PROCUREMENT_MANAGER = 'PROCUREMENT_MANAGER',
  SUPPLIER = 'SUPPLIER',
  AUDITOR = 'AUDITOR'
}

export enum SupplierStatus {
  GREEN = 'GREEN',
  YELLOW = 'YELLOW',
  RED = 'RED'
}

export enum TaskStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',
  OVERDUE = 'OVERDUE'
}

export enum CMMCLevel {
  LEVEL_1 = 'LEVEL_1',
  LEVEL_2 = 'LEVEL_2',
  LEVEL_3 = 'LEVEL_3'
}

export enum POStatus {
  BLOCKED = 'BLOCKED',
  RELEASED = 'RELEASED'
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  organizationId: string;
  organization?: Organization;
}

export interface Organization {
  id: string;
  name: string;
  domain: string;
  createdAt: string;
  updatedAt: string;
}

export interface Contract {
  id: string;
  title: string;
  contractNumber: string;
  filePath: string;
  organizationId: string;
  parsedAt?: string;
  createdAt: string;
  updatedAt: string;
  clauses?: Clause[];
  flowDowns?: FlowDown[];
  _count?: {
    flowDowns: number;
  };
}

export interface Clause {
  id: string;
  clauseId: string;
  title: string;
  description: string;
  requiredFlowDown: boolean;
  contractId: string;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  email: string;
  contactPerson: string;
  organizationId: string;
  status: SupplierStatus;
  cmmcLevel?: CMMCLevel;
  sprsScore?: number;
  itarNumber?: string;
  createdAt: string;
  updatedAt: string;
  obligations?: Obligation[];
  evidence?: Evidence[];
  tasks?: Task[];
  purchaseOrders?: PurchaseOrder[];
  _count?: {
    obligations: number;
    evidence: number;
    tasks: number;
  };
}

export interface FlowDown {
  id: string;
  contractId: string;
  supplierId: string;
  poNumber?: string;
  createdAt: string;
  updatedAt: string;
  contract?: Contract;
  supplier?: Supplier;
  obligations?: Obligation[];
}

export interface Obligation {
  id: string;
  flowDownId: string;
  clauseId: string;
  supplierId: string;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
  flowDown?: FlowDown;
  clause?: Clause;
  supplier?: Supplier;
  evidence?: Evidence[];
  tasks?: Task[];
}

export interface Evidence {
  id: string;
  supplierId: string;
  obligationId?: string;
  fileName: string;
  filePath: string;
  fileType: string;
  description?: string;
  uploadedAt: string;
  supplier?: Supplier;
  obligation?: Obligation;
}

export interface Task {
  id: string;
  supplierId: string;
  obligationId?: string;
  assignedById: string;
  title: string;
  description: string;
  dueDate: string;
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  supplier?: Supplier;
  obligation?: Obligation;
  assignedBy?: User;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  status: POStatus;
  amount?: number;
  description?: string;
  createdAt: string;
  updatedAt: string;
  supplier?: Supplier;
}

export interface AuditLog {
  id: string;
  organizationId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: any;
  newValues?: any;
  timestamp: string;
  organization?: Organization;
  user?: User;
}

export interface ValidationResult {
  status: SupplierStatus;
  gaps: string[];
  recommendations: string[];
}

export interface DashboardStats {
  contracts: { total: number };
  suppliers: {
    total: number;
    green: number;
    yellow: number;
    red: number;
  };
  purchaseOrders: {
    total: number;
    blocked: number;
    released: number;
  };
  tasks: {
    total: number;
    overdue: number;
  };
}