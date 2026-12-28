import jwt from 'jsonwebtoken';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { config } from './config.js';

export interface AdminJwtPayload {
  role: 'admin';
  iat?: number;
  exp?: number;
}

export function signAdminToken(): string {
  return jwt.sign({ role: 'admin' } satisfies AdminJwtPayload, config.jwtSecret, {
    expiresIn: '24h'
  });
}

export function verifyAdminToken(token?: string | null): boolean {
  if (!token) return false;
  try {
    const decoded = jwt.verify(token, config.jwtSecret) as AdminJwtPayload;
    return decoded.role === 'admin';
  } catch {
    return false;
  }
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
  const token = extractAdminToken(req);
  if (!verifyAdminToken(token)) {
    reply.code(401).send({ error: 'Unauthorized: Admin access required' });
  }
}
