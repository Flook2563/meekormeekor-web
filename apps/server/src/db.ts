import type { PrismaClient } from '@prisma/client';
import { config } from './config.js';

let prismaInstance: PrismaClient | null = null;
let dbAvailable = false;

export async function initPrisma(): Promise<PrismaClient | null> {
  if (!config.databaseUrl || config.storageMode === 'memory') {
    console.log('💾 [Storage] Running in Local JSON mode (set DATABASE_URL to use PostgreSQL)');
    return null;
  }

  try {
    const mod = await import('@prisma/client');
    const client = new mod.PrismaClient();
    await client.$connect();
    prismaInstance = client;
    dbAvailable = true;
    console.log('🐘 [PostgreSQL] Connected via Prisma successfully');
    return client;
  } catch (err) {
    console.warn(
      '[PostgreSQL] Connection failed, falling back to Local JSON mode:',
      (err as Error).message
    );
    prismaInstance = null;
    dbAvailable = false;
    return null;
  }
}

export function getPrisma(): PrismaClient | null {
  return dbAvailable ? prismaInstance : null;
}

export function isPostgresActive(): boolean {
  return dbAvailable && prismaInstance !== null;
}
