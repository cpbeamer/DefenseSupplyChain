'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Shield, LogOut, User, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { User as UserType } from '@/types';

export function Header() {
  const [user, setUser] = useState<UserType | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const userData = await api.getCurrentUser();
        setUser(userData);
      } catch (error) {
        console.error('Failed to fetch user:', error);
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    fetchUser();
  }, [router]);

  const handleLogout = async () => {
    try {
      await api.logout();
      api.clearToken();
      router.push('/login');
    } catch (error) {
      console.error('Logout failed:', error);
      api.clearToken();
      router.push('/login');
    }
  };

  if (loading) {
    return (
      <header className="border-b bg-white shadow-sm">
        <div className="flex h-16 items-center px-4">
          <div className="flex items-center space-x-2">
            <Shield className="h-8 w-8 text-blue-600" />
            <span className="text-xl font-bold text-gray-900">DFARS Compliance</span>
          </div>
        </div>
      </header>
    );
  }

  return (
    <header className="border-b bg-white shadow-sm">
      <div className="flex h-16 items-center justify-between px-4">
        <div className="flex items-center space-x-8">
          <Link href="/dashboard" className="flex items-center space-x-2">
            <Shield className="h-8 w-8 text-blue-600" />
            <span className="text-xl font-bold text-gray-900">DFARS Compliance</span>
          </Link>
          
          <nav className="hidden md:flex items-center space-x-6">
            <Link href="/dashboard" className="text-sm font-medium text-gray-700 hover:text-gray-900">
              Dashboard
            </Link>
            <Link href="/contracts" className="text-sm font-medium text-gray-700 hover:text-gray-900">
              Contracts
            </Link>
            <Link href="/suppliers" className="text-sm font-medium text-gray-700 hover:text-gray-900">
              Suppliers
            </Link>
            <Link href="/tasks" className="text-sm font-medium text-gray-700 hover:text-gray-900">
              Tasks
            </Link>
            <Link href="/procurement" className="text-sm font-medium text-gray-700 hover:text-gray-900">
              Procurement
            </Link>
            {(user?.role === 'AUDITOR' || user?.role === 'COMPLIANCE_MANAGER') && (
              <Link href="/audit" className="text-sm font-medium text-gray-700 hover:text-gray-900">
                Audit
              </Link>
            )}
          </nav>
        </div>

        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="icon">
            <Bell className="h-4 w-4" />
          </Button>
          
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-2">
              <User className="h-4 w-4 text-gray-600" />
              <span className="text-sm font-medium text-gray-700">{user?.name}</span>
              <span className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                {user?.role?.replace('_', ' ')}
              </span>
            </div>
            
            <Button variant="ghost" size="icon" onClick={handleLogout}>
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </header>
  );
}