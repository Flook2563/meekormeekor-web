import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  adminPasscode: process.env.ADMIN_PASSCODE ?? 'meekor2026',
  superAdminPasscode: process.env.SUPER_ADMIN_PASSCODE ?? 'pedlovemhee2026',
  jwtSecret: process.env.JWT_SECRET ?? 'meekor-dev-secret-change-me',
  storageMode: process.env.STORAGE_MODE ?? 'auto',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? ''
};
