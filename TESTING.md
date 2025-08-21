# Testing Guide

## Prerequisites for Testing

### Database Setup
1. Install PostgreSQL locally or use a cloud provider
2. Create a database named `dfars_compliance`
3. Update the DATABASE_URL in `.env`

### Redis Setup (Optional for basic testing)
1. Install Redis locally or use a cloud provider
2. Update REDIS_URL in `.env`
3. For basic testing, the app will work without Redis (job queue features disabled)

### OpenAI API (Optional for basic testing)
1. Get API key from OpenAI
2. Update OPENAI_API_KEY in `.env`
3. For basic testing, contract parsing will use fallback method

## Test Scenarios

### 1. Basic Authentication Test
```bash
# Start backend
npm run backend

# Test user registration
curl -X POST http://localhost:8000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "name": "Test User",
    "role": "COMPLIANCE_MANAGER",
    "organizationName": "Test Corp",
    "organizationDomain": "testcorp.com"
  }'

# Test login
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "password123"
  }'
```

### 2. Database Seed Test
```bash
# Generate Prisma client
npm run db:generate

# Push schema to database
npm run db:push

# Seed with sample data
npm run db:seed
```

### 3. Frontend Test
```bash
# Start frontend (in another terminal)
npm run dev

# Navigate to http://localhost:3000
# Login with: compliance@acmedefense.com / password123
```

### 4. End-to-End Workflow Test

1. **Login** with demo account
2. **Dashboard** - View supplier compliance overview
3. **Suppliers** - Check TechCorp (YELLOW) and SecureManufacturing (RED)
4. **Contracts** - View DoD R&D contract with parsed clauses
5. **Tasks** - See corrective action tasks
6. **Supplier Portal** - Access external supplier interface
7. **Procurement** - Check blocked purchase orders

### 5. API Health Check
```bash
curl http://localhost:8000/health
```

## Expected Test Results

### Seed Data Verification
- 1 organization: "Acme Defense Corp"
- 3 users with different roles
- 1 contract with 4 DFARS clauses
- 2 suppliers with different compliance statuses
- 2 flow-downs with obligations
- 2 purchase orders (both blocked)
- Sample tasks and audit logs

### Frontend Pages Working
- ✅ Login/Registration
- ✅ Dashboard with stats
- ✅ Supplier list with status badges
- ✅ Contract details
- ✅ Supplier portal (external access)

### API Endpoints Working
- ✅ Authentication (`/api/auth/*`)
- ✅ Contracts (`/api/contracts/*`)
- ✅ Suppliers (`/api/suppliers/*`)
- ✅ Flow-downs (`/api/flowdowns/*`)
- ✅ Tasks (`/api/tasks/*`)
- ✅ Procurement (`/api/procurement/*`)
- ✅ Audit (`/api/audit/*`)

## Troubleshooting

### Database Connection Issues
- Verify PostgreSQL is running
- Check DATABASE_URL format
- Ensure database exists and is accessible

### Port Conflicts
- Backend runs on port 8000
- Frontend runs on port 3000
- Change ports in scripts if needed

### Missing Dependencies
```bash
npm install
```

### Prisma Issues
```bash
npm run db:generate
npx prisma studio  # Browse database
```

## Manual Testing Checklist

### Authentication
- [ ] User registration works
- [ ] User login works
- [ ] JWT token is stored
- [ ] Protected routes require authentication
- [ ] Role-based access control works

### Contract Management
- [ ] Can upload contract files
- [ ] Contract parsing extracts clauses
- [ ] Flow-down generation creates obligations
- [ ] Clause requirements are enforced

### Supplier Management
- [ ] Can create suppliers
- [ ] Supplier attestation updates work
- [ ] Evidence upload functions
- [ ] Validation engine runs correctly
- [ ] Status updates based on compliance

### Procurement Gating
- [ ] Purchase orders are created
- [ ] RED/YELLOW suppliers block POs
- [ ] GREEN suppliers allow PO release
- [ ] Status changes update PO gating

### Audit Trail
- [ ] Actions are logged automatically
- [ ] Audit logs are immutable
- [ ] Export functionality works
- [ ] Evidence pack includes all data

### Supplier Portal
- [ ] External access works (no authentication)
- [ ] Suppliers can submit attestations
- [ ] File upload works
- [ ] Progress tracking displays correctly