import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import cookie from '@fastify/cookie';
import session from '@fastify/session';
import { PrismaClient } from '@prisma/client';
import { authRoutes } from './routes/auth.js';
import { contractRoutes } from './routes/contracts.js';
import { flowDownRoutes } from './routes/flowdowns.js';
import { supplierRoutes } from './routes/suppliers.js';
import { taskRoutes } from './routes/tasks.js';
import { procurementRoutes } from './routes/procurement.js';
import { auditRoutes } from './routes/audit.js';
import { authMiddleware } from './middleware/auth.js';

const prisma = new PrismaClient();
const fastify = Fastify({
  logger: true
});

fastify.register(cors, {
  origin: ['http://localhost:3000'],
  credentials: true
});

fastify.register(cookie);
fastify.register(session, {
  secret: process.env.JWT_SECRET || 'fallback-secret',
  cookie: { 
    secure: false,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000
  }
});

fastify.register(multipart);

fastify.decorate('prisma', prisma);
fastify.decorate('authenticate', authMiddleware);

fastify.register(authRoutes, { prefix: '/api/auth' });
fastify.register(contractRoutes, { prefix: '/api/contracts' });
fastify.register(flowDownRoutes, { prefix: '/api/flowdowns' });
fastify.register(supplierRoutes, { prefix: '/api/suppliers' });
fastify.register(taskRoutes, { prefix: '/api/tasks' });
fastify.register(procurementRoutes, { prefix: '/api/procurement' });
fastify.register(auditRoutes, { prefix: '/api/audit' });

fastify.get('/health', async (request, reply) => {
  return { status: 'ok', timestamp: new Date().toISOString() };
});

const start = async () => {
  try {
    await fastify.listen({ port: 8000, host: '0.0.0.0' });
    console.log('Server listening on http://localhost:8000');
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();