import { FastifyInstance } from 'fastify';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';

export async function authRoutes(fastify: FastifyInstance) {
  fastify.post('/register', async (request, reply) => {
    const { email, password, name, role, organizationName, organizationDomain } = request.body as {
      email: string;
      password: string;
      name: string;
      role: UserRole;
      organizationName: string;
      organizationDomain: string;
    };

    try {
      let organization = await fastify.prisma.organization.findUnique({
        where: { domain: organizationDomain }
      });

      if (!organization) {
        organization = await fastify.prisma.organization.create({
          data: {
            name: organizationName,
            domain: organizationDomain
          }
        });
      }

      const passwordHash = await bcrypt.hash(password, 12);
      
      const user = await fastify.prisma.user.create({
        data: {
          email,
          name,
          passwordHash,
          role,
          organizationId: organization.id
        }
      });

      const token = jwt.sign(
        {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          organizationId: user.organizationId
        },
        process.env.JWT_SECRET!,
        { expiresIn: '7d' }
      );

      request.session.set('token', token);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          organizationId: user.organizationId
        },
        token
      };
    } catch (error) {
      if (error.code === 'P2002') {
        return reply.status(400).send({ error: 'Email already exists' });
      }
      throw error;
    }
  });

  fastify.post('/login', async (request, reply) => {
    const { email, password } = request.body as {
      email: string;
      password: string;
    };

    const user = await fastify.prisma.user.findUnique({
      where: { email },
      include: { organization: true }
    });

    if (!user || !await bcrypt.compare(password, user.passwordHash)) {
      return reply.status(401).send({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId
      },
      process.env.JWT_SECRET!,
      { expiresIn: '7d' }
    );

    request.session.set('token', token);

    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        organization: user.organization
      },
      token
    };
  });

  fastify.post('/logout', { preHandler: fastify.authenticate }, async (request, reply) => {
    request.session.destroy();
    return { message: 'Logged out successfully' };
  });

  fastify.get('/me', { preHandler: fastify.authenticate }, async (request, reply) => {
    const user = await fastify.prisma.user.findUnique({
      where: { id: request.user!.id },
      include: { organization: true }
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationId: user.organizationId,
      organization: user.organization
    };
  });
}