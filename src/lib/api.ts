const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

class ApiClient {
  private baseUrl: string;
  private token: string | null = null;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('auth_token');
    }
  }

  setToken(token: string) {
    this.token = token;
    if (typeof window !== 'undefined') {
      localStorage.setItem('auth_token', token);
    }
  }

  clearToken() {
    this.token = null;
    if (typeof window !== 'undefined') {
      localStorage.removeItem('auth_token');
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
      ...options.headers,
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  private async uploadRequest<T>(
    endpoint: string,
    formData: FormData
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers: HeadersInit = {};

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || `HTTP ${response.status}`);
    }

    return response.json();
  }

  // Auth
  async login(email: string, password: string) {
    return this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  async register(data: {
    email: string;
    password: string;
    name: string;
    role: string;
    organizationName: string;
    organizationDomain: string;
  }) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async logout() {
    return this.request('/auth/logout', { method: 'POST' });
  }

  async getCurrentUser() {
    return this.request('/auth/me');
  }

  // Contracts
  async uploadContract(file: File, title: string, contractNumber: string) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('title', title);
    formData.append('contractNumber', contractNumber);
    return this.uploadRequest('/contracts/upload', formData);
  }

  async parseContract(contractId: string) {
    return this.request('/contracts/parse', {
      method: 'POST',
      body: JSON.stringify({ contractId }),
    });
  }

  async getContracts() {
    return this.request('/contracts');
  }

  async getContract(id: string) {
    return this.request(`/contracts/${id}`);
  }

  // Suppliers
  async createSupplier(data: {
    name: string;
    email: string;
    contactPerson: string;
  }) {
    return this.request('/suppliers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getSuppliers() {
    return this.request('/suppliers');
  }

  async getSupplier(id: string) {
    return this.request(`/suppliers/${id}`);
  }

  async getSupplierPortal(id: string) {
    return this.request(`/suppliers/${id}/portal`);
  }

  async updateSupplierAttestation(
    id: string,
    data: {
      cmmcLevel?: string;
      sprsScore?: number;
      itarNumber?: string;
    }
  ) {
    return this.request(`/suppliers/${id}/attest`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async uploadSupplierEvidence(id: string, file: File, description?: string, obligationId?: string) {
    const formData = new FormData();
    formData.append('file', file);
    if (description) formData.append('description', description);
    if (obligationId) formData.append('obligationId', obligationId);
    return this.uploadRequest(`/suppliers/${id}/evidence`, formData);
  }

  async validateSupplier(id: string) {
    return this.request(`/suppliers/validate/${id}`, { method: 'POST' });
  }

  // Flow-downs
  async generateFlowDown(data: {
    contractId: string;
    supplierId: string;
    poNumber?: string;
  }) {
    return this.request('/flowdowns/generate', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getFlowDownsByContract(contractId: string) {
    return this.request(`/flowdowns/contract/${contractId}`);
  }

  async getFlowDownsBySupplier(supplierId: string) {
    return this.request(`/flowdowns/supplier/${supplierId}`);
  }

  async getFlowDownPacket(id: string) {
    return this.request(`/flowdowns/${id}/packet`);
  }

  // Tasks
  async createTask(data: {
    supplierId: string;
    obligationId?: string;
    title: string;
    description: string;
    dueDate: string;
  }) {
    return this.request('/tasks/create', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async getTasks(filters?: { status?: string; supplierId?: string }) {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.supplierId) params.append('supplierId', filters.supplierId);
    
    const query = params.toString();
    return this.request(`/tasks${query ? `?${query}` : ''}`);
  }

  async updateTaskStatus(id: string, status: string) {
    return this.request(`/tasks/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
  }

  async uploadTaskEvidence(id: string, file: File) {
    const formData = new FormData();
    formData.append('file', file);
    return this.uploadRequest(`/tasks/${id}/evidence`, formData);
  }

  // Procurement
  async createPurchaseOrder(data: {
    poNumber: string;
    supplierId: string;
    amount?: number;
    description?: string;
  }) {
    return this.request('/procurement/po/create', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async checkPurchaseOrder(poNumber: string) {
    return this.request('/procurement/check', {
      method: 'POST',
      body: JSON.stringify({ poNumber }),
    });
  }

  async getPurchaseOrders(filters?: { status?: string; supplierId?: string }) {
    const params = new URLSearchParams();
    if (filters?.status) params.append('status', filters.status);
    if (filters?.supplierId) params.append('supplierId', filters.supplierId);
    
    const query = params.toString();
    return this.request(`/procurement/po${query ? `?${query}` : ''}`);
  }

  async releasePurchaseOrder(id: string) {
    return this.request(`/procurement/po/${id}/release`, { method: 'POST' });
  }

  async getProcurementStats() {
    return this.request('/procurement/integration/status');
  }

  // Audit
  async getAuditLogs(filters?: {
    page?: number;
    limit?: number;
    entityType?: string;
    action?: string;
    startDate?: string;
    endDate?: string;
  }) {
    const params = new URLSearchParams();
    if (filters?.page) params.append('page', filters.page.toString());
    if (filters?.limit) params.append('limit', filters.limit.toString());
    if (filters?.entityType) params.append('entityType', filters.entityType);
    if (filters?.action) params.append('action', filters.action);
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    
    const query = params.toString();
    return this.request(`/audit/logs${query ? `?${query}` : ''}`);
  }

  async exportAuditData(filters?: { startDate?: string; endDate?: string }) {
    const params = new URLSearchParams();
    if (filters?.startDate) params.append('startDate', filters.startDate);
    if (filters?.endDate) params.append('endDate', filters.endDate);
    
    const query = params.toString();
    const url = `${this.baseUrl}/audit/export${query ? `?${query}` : ''}`;
    
    const response = await fetch(url, {
      headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Export failed');
    }

    return response.blob();
  }

  async getDashboardStats() {
    return this.request('/audit/stats');
  }
}

export const api = new ApiClient(API_BASE_URL);