import jwt from 'jsonwebtoken';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from './config.js';

export type AdminRole = 'admin' | 'superadmin';

export interface AdminJwtPayload {
  role: AdminRole;
  iat?: number;
  exp?: number;
}

export function signAdminToken(role: AdminRole = 'admin'): string {
  return jwt.sign({ role } satisfies AdminJwtPayload, config.jwtSecret, {
    expiresIn: '24h'
  });
}

export function getAdminRole(token?: string | null): AdminRole | null {
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AdminJwtPayload;
    if (decoded.role === 'superadmin' || decoded.role === 'admin') {
      return decoded.role;
    }
    return null;
  } catch {
    return null;
  }
}

export function verifyAdminToken(token?: string | null): boolean {
  return getAdminRole(token) !== null;
}

export function extractAdminToken(req: FastifyRequest): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  const cookieToken = req.cookies?.meekor_admin;
  if (cookieToken) return cookieToken;
  return null;
}

export async function requireAdmin(
  req: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const role = getAdminRole(extractAdminToken(req));
  if (!role) {
    reply.code(401).send({ error: 'Unauthorized: Admin access required' });
    return;
  }
  (req as FastifyRequest & { adminRole?: AdminRole }).adminRole = role;
}

export async function requireSuperAdmin(
  req: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  const role = getAdminRole(extractAdminToken(req));
  if (!role) {
    reply.code(401).send({ error: 'Unauthorized: Admin access required' });
    return;
  }
  if (role !== 'superadmin') {
    reply.code(403).send({ error: 'Forbidden: Super Admin permission required' });
    return;
  }
  (req as FastifyRequest & { adminRole?: AdminRole }).adminRole = role;
}
