import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  adminPasscode: process.env.ADMIN_PASSCODE ?? '',
  superAdminPasscode: process.env.SUPER_ADMIN_PASSCODE ?? '',
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-env',
  storageMode: process.env.STORAGE_MODE ?? 'auto',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? ''
};
