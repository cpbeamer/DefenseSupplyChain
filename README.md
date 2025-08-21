# DFARS/NIST Flow-Down & Supplier Onboarding Agent

A comprehensive defense supply chain compliance management system that automates DFARS/NIST/ITAR clause flow-down and supplier onboarding for defense contractors.

## Features

### Core Functionality
- **Contract Ingestion**: Upload and parse prime contracts for compliance clauses
- **LLM-Powered Parsing**: Automatically extract DFARS, NIST, and ITAR requirements
- **Flow-Down Generation**: Create supplier-specific compliance obligation packets
- **Supplier Portal**: Clean interface for suppliers to complete attestations
- **Validation Engine**: Automated compliance checking with gap analysis
- **Procurement Gating**: Block purchase orders until suppliers achieve GREEN status
- **Audit Trail**: Immutable compliance history for audit readiness

### Supported Compliance Frameworks
- **DFARS 252.204-7012**: Safeguarding Covered Defense Information
- **DFARS 252.204-7019**: NIST SP 800-171 DoD Assessment Requirements
- **DFARS 252.204-7020**: NIST SP 800-171 DoD Basic Assessment Requirements
- **DFARS 252.225-7048**: Export-Controlled Items (ITAR)
- **CMMC Levels 1-3**: Cybersecurity Maturity Model Certification
- **NIST 800-171**: Protecting Controlled Unclassified Information

## Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL database
- Redis server (for job queue)
- OpenAI API key (for contract parsing)

### Installation

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment**
   Update `.env` with your configuration:
   ```env
   DATABASE_URL="postgresql://username:password@localhost:5432/dfars_compliance"
   JWT_SECRET="your-super-secret-jwt-key"
   OPENAI_API_KEY="your-openai-api-key"
   REDIS_URL="redis://localhost:6379"
   ```

3. **Setup database**
   ```bash
   npm run db:generate
   npm run db:push
   npm run db:seed
   ```

4. **Start the application**
   ```bash
   # Terminal 1 - Backend API
   npm run backend
   
   # Terminal 2 - Frontend
   npm run dev
   ```

5. **Access the application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:8000

## Demo Accounts

| Email | Role | Password |
|-------|------|----------|
| compliance@acmedefense.com | Compliance Manager | password123 |
| procurement@acmedefense.com | Procurement Manager | password123 |
| auditor@acmedefense.com | Auditor | password123 |

## Architecture

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Fastify, Node.js, TypeScript
- **Database**: PostgreSQL with Prisma ORM
- **Authentication**: JWT-based with RBAC
- **AI Integration**: OpenAI GPT-4 for contract parsing

## Key Features Implemented

✅ **Authentication & RBAC** - Role-based access control  
✅ **Contract Parsing** - LLM-powered clause extraction  
✅ **Flow-Down Generation** - Automated obligation packets  
✅ **Supplier Portal** - External supplier interface  
✅ **Validation Engine** - Compliance gap analysis  
✅ **Procurement Gating** - PO blocking until GREEN status  
✅ **Audit Trail** - Immutable compliance logs  
✅ **Dashboard** - Compliance overview and metrics  
✅ **Task Management** - Corrective action tracking

## End-to-End Demo Flow

1. **Login** as compliance manager
2. **Upload Contract** - DoD R&D contract with DFARS clauses
3. **Parse Contract** - LLM extracts compliance requirements
4. **Generate Flow-Down** - Create obligations for suppliers
5. **Supplier Access** - External portal for attestations
6. **Validation** - Automated compliance checking
7. **Procurement Gating** - PO blocked until GREEN status
8. **Audit Export** - Generate compliance evidence pack
