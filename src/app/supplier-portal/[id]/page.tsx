'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { 
  Shield, 
  Upload, 
  CheckCircle, 
  AlertTriangle, 
  Clock,
  FileText,
  Award,
  Target
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { getStatusColor, formatDate } from '@/lib/utils';

interface SupplierPortalData {
  supplier: {
    id: string;
    name: string;
    email: string;
    contactPerson: string;
    status: string;
    cmmcLevel?: string;
    sprsScore?: number;
    itarNumber?: string;
  };
  obligations: any[];
  evidence: any[];
  tasks: any[];
  progress: {
    completedObligations: number;
    totalObligations: number;
    percentage: number;
  };
}

export default function SupplierPortalPage() {
  const params = useParams();
  const supplierId = params.id as string;
  
  const [data, setData] = useState<SupplierPortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadDescription, setUploadDescription] = useState('');
  const [attestationData, setAttestationData] = useState({
    cmmcLevel: '',
    sprsScore: '',
    itarNumber: ''
  });

  useEffect(() => {
    const fetchSupplierData = async () => {
      try {
        const supplierData = await api.getSupplierPortal(supplierId);
        setData(supplierData);
        setAttestationData({
          cmmcLevel: supplierData.supplier.cmmcLevel || '',
          sprsScore: supplierData.supplier.sprsScore?.toString() || '',
          itarNumber: supplierData.supplier.itarNumber || ''
        });
      } catch (error) {
        console.error('Failed to fetch supplier data:', error);
      } finally {
        setLoading(false);
      }
    };

    if (supplierId) {
      fetchSupplierData();
    }
  }, [supplierId]);

  const handleFileUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    try {
      await api.uploadSupplierEvidence(supplierId, selectedFile, uploadDescription);
      setSelectedFile(null);
      setUploadDescription('');
      
      const updatedData = await api.getSupplierPortal(supplierId);
      setData(updatedData);
    } catch (error) {
      console.error('Upload failed:', error);
      alert('Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  };

  const handleAttestationSubmit = async () => {
    try {
      const submitData: any = {};
      if (attestationData.cmmcLevel) submitData.cmmcLevel = attestationData.cmmcLevel;
      if (attestationData.sprsScore) submitData.sprsScore = parseInt(attestationData.sprsScore);
      if (attestationData.itarNumber) submitData.itarNumber = attestationData.itarNumber;

      await api.updateSupplierAttestation(supplierId, submitData);
      
      const updatedData = await api.getSupplierPortal(supplierId);
      setData(updatedData);
      
      alert('Attestation updated successfully!');
    } catch (error) {
      console.error('Attestation update failed:', error);
      alert('Update failed. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900">Supplier Not Found</h1>
          <p className="text-gray-600">The supplier portal you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-6">
            <div className="flex items-center space-x-3">
              <Shield className="h-8 w-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">Supplier Portal</h1>
                <p className="text-gray-600">{data.supplier.name}</p>
              </div>
            </div>
            <Badge 
              variant={data.supplier.status === 'GREEN' ? 'success' : data.supplier.status === 'YELLOW' ? 'warning' : 'danger'}
              className="text-lg px-4 py-2"
            >
              {data.supplier.status}
            </Badge>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        <div className="px-4 py-6 sm:px-0">
          {/* Progress Overview */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Target className="h-5 w-5" />
                <span>Compliance Progress</span>
              </CardTitle>
              <CardDescription>
                Your current compliance status and completion progress
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium">Overall Progress</span>
                <span className="text-sm text-gray-500">
                  {data.progress.completedObligations} of {data.progress.totalObligations} completed
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                <div 
                  className="bg-blue-600 h-2.5 rounded-full transition-all duration-300" 
                  style={{ width: `${data.progress.percentage}%` }}
                ></div>
              </div>
              <div className="mt-2 text-sm text-gray-600">
                {data.progress.percentage}% complete
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Attestation Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Award className="h-5 w-5" />
                  <span>Compliance Attestation</span>
                </CardTitle>
                <CardDescription>
                  Update your compliance certifications and scores
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    CMMC Level
                  </label>
                  <select
                    value={attestationData.cmmcLevel}
                    onChange={(e) => setAttestationData(prev => ({ ...prev, cmmcLevel: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Select CMMC Level</option>
                    <option value="LEVEL_1">Level 1</option>
                    <option value="LEVEL_2">Level 2</option>
                    <option value="LEVEL_3">Level 3</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    NIST 800-171 SPRS Score
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="110"
                    value={attestationData.sprsScore}
                    onChange={(e) => setAttestationData(prev => ({ ...prev, sprsScore: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter SPRS score (0-110)"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ITAR Registration Number
                  </label>
                  <input
                    type="text"
                    value={attestationData.itarNumber}
                    onChange={(e) => setAttestationData(prev => ({ ...prev, itarNumber: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter ITAR registration number"
                  />
                </div>

                <Button onClick={handleAttestationSubmit} className="w-full">
                  Update Attestation
                </Button>
              </CardContent>
            </Card>

            {/* File Upload */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Upload className="h-5 w-5" />
                  <span>Upload Evidence</span>
                </CardTitle>
                <CardDescription>
                  Upload compliance documents and evidence
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Select File
                  </label>
                  <input
                    type="file"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    accept=".pdf,.doc,.docx,.txt"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Description
                  </label>
                  <textarea
                    value={uploadDescription}
                    onChange={(e) => setUploadDescription(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    rows={3}
                    placeholder="Describe this document..."
                  />
                </div>

                <Button 
                  onClick={handleFileUpload} 
                  disabled={!selectedFile || uploading}
                  className="w-full"
                >
                  {uploading ? 'Uploading...' : 'Upload File'}
                </Button>
              </CardContent>
            </Card>

            {/* Compliance Obligations */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <FileText className="h-5 w-5" />
                  <span>Compliance Obligations</span>
                </CardTitle>
                <CardDescription>
                  Required compliance items for your contracts
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {data.obligations.map((obligation) => (
                    <div key={obligation.id} className="flex items-start justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="font-medium">{obligation.clause.title}</div>
                        <div className="text-sm text-gray-600 mt-1">{obligation.clause.description}</div>
                        <div className="text-xs text-gray-500 mt-2">
                          Clause ID: {obligation.clause.clauseId}
                        </div>
                      </div>
                      <div className="ml-4">
                        {obligation.completed ? (
                          <Badge variant="success">
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Complete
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
                </div>
              </CardContent>
            </Card>

            {/* Uploaded Evidence */}
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Uploaded Evidence</CardTitle>
                <CardDescription>
                  Documents you've submitted for compliance verification
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {data.evidence.map((evidence) => (
                    <div key={evidence.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center space-x-3">
                        <FileText className="h-5 w-5 text-gray-400" />
                        <div>
                          <div className="font-medium">{evidence.fileName}</div>
                          {evidence.description && (
                            <div className="text-sm text-gray-600">{evidence.description}</div>
                          )}
                        </div>
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatDate(evidence.uploadedAt)}
                      </div>
                    </div>
                  ))}
                  {data.evidence.length === 0 && (
                    <div className="text-center py-6 text-gray-500">
                      No evidence uploaded yet
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Open Tasks */}
            {data.tasks.length > 0 && (
              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <AlertTriangle className="h-5 w-5" />
                    <span>Open Tasks</span>
                  </CardTitle>
                  <CardDescription>
                    Action items requiring your attention
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {data.tasks.map((task) => (
                      <div key={task.id} className="flex items-start justify-between p-4 border rounded-lg">
                        <div className="flex-1">
                          <div className="font-medium">{task.title}</div>
                          <div className="text-sm text-gray-600 mt-1">{task.description}</div>
                          <div className="text-sm text-gray-500 mt-2">
                            Due: {formatDate(task.dueDate)}
                          </div>
                        </div>
                        <Badge variant="warning">
                          {task.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}