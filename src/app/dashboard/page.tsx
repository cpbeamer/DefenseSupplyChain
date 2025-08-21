'use client';

import { useState, useEffect } from 'react';
import { 
  Shield, 
  FileText, 
  Users, 
  AlertTriangle, 
  CheckCircle, 
  Clock,
  TrendingUp,
  AlertCircle
} from 'lucide-react';
import { Header } from '@/components/layout/header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { DashboardStats, Supplier, Contract, Task } from '@/types';
import { getStatusColor, formatDate } from '@/lib/utils';
import Link from 'next/link';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const [statsData, suppliersData, contractsData, tasksData] = await Promise.all([
          api.getDashboardStats(),
          api.getSuppliers(),
          api.getContracts(),
          api.getTasks({ status: 'PENDING' })
        ]);

        setStats(statsData);
        setSuppliers(suppliersData.slice(0, 5));
        setContracts(contractsData.slice(0, 5));
        setTasks(tasksData.slice(0, 5));
      } catch (error) {
        console.error('Failed to fetch dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchDashboardData();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex items-center justify-center h-96">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="mt-2 text-gray-600">
              Overview of your defense supply chain compliance status
            </p>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Suppliers</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.suppliers.total || 0}</div>
                <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                  <span className="text-green-600">{stats?.suppliers.green || 0} Green</span>
                  <span className="text-yellow-600">{stats?.suppliers.yellow || 0} Yellow</span>
                  <span className="text-red-600">{stats?.suppliers.red || 0} Red</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active Contracts</CardTitle>
                <FileText className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.contracts.total || 0}</div>
                <p className="text-xs text-muted-foreground">
                  DFARS/NIST compliance tracking
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Purchase Orders</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.purchaseOrders.total || 0}</div>
                <div className="flex items-center space-x-2 text-xs text-muted-foreground">
                  <span className="text-red-600">{stats?.purchaseOrders.blocked || 0} Blocked</span>
                  <span className="text-green-600">{stats?.purchaseOrders.released || 0} Released</span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Open Tasks</CardTitle>
                <Clock className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.tasks.total || 0}</div>
                <p className="text-xs text-red-600">
                  {stats?.tasks.overdue || 0} overdue
                </p>
              </CardContent>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Supplier Status */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="h-5 w-5" />
                  <span>Supplier Compliance Status</span>
                </CardTitle>
                <CardDescription>
                  Recent supplier compliance assessments
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {suppliers.map((supplier) => (
                    <div key={supplier.id} className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="font-medium">{supplier.name}</div>
                        <div className="text-sm text-gray-500">{supplier.contactPerson}</div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge 
                          variant={supplier.status === 'GREEN' ? 'success' : supplier.status === 'YELLOW' ? 'warning' : 'danger'}
                        >
                          {supplier.status}
                        </Badge>
                        {supplier.status === 'RED' && (
                          <AlertCircle className="h-4 w-4 text-red-500" />
                        )}
                      </div>
                    </div>
                  ))}
                  {suppliers.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      No suppliers found
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <Link href="/suppliers">
                    <Button variant="outline" className="w-full">
                      View All Suppliers
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Recent Contracts */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="h-5 w-5" />
                  <span>Recent Contracts</span>
                </CardTitle>
                <CardDescription>
                  Recently uploaded and parsed contracts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {contracts.map((contract) => (
                    <div key={contract.id} className="flex items-center justify-between">
                      <div className="flex-1">
                        <div className="font-medium">{contract.title}</div>
                        <div className="text-sm text-gray-500">
                          {contract.contractNumber} • {formatDate(contract.createdAt)}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        {contract.parsedAt ? (
                          <Badge variant="success">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Parsed
                          </Badge>
                        ) : (
                          <Badge variant="warning">
                            <Clock className="h-3 w-3 mr-1" />
                            Pending
                          </Badge>
                        )}
                      </div>
                    </div>
                  ))}
                  {contracts.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      No contracts found
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <Link href="/contracts">
                    <Button variant="outline" className="w-full">
                      View All Contracts
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Pending Tasks */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <AlertTriangle className="h-5 w-5" />
                  <span>Pending Corrective Actions</span>
                </CardTitle>
                <CardDescription>
                  Tasks requiring immediate attention
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {tasks.map((task) => (
                    <div key={task.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium">{task.title}</div>
                        <div className="text-sm text-gray-500 mt-1">{task.description}</div>
                        <div className="text-sm text-gray-400 mt-1">
                          Supplier: {task.supplier?.name} • Due: {formatDate(task.dueDate)}
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge 
                          variant={task.status === 'OVERDUE' ? 'danger' : 'warning'}
                        >
                          {task.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                  {tasks.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      No pending tasks
                    </div>
                  )}
                </div>
                <div className="mt-4">
                  <Link href="/tasks">
                    <Button variant="outline" className="w-full">
                      View All Tasks
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>
    </div>
  );
}