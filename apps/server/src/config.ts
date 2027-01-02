import 'dotenv/config';

const adminPasscodes = Array.from(
  new Set(
    [
      process.env.ADMIN_PASSCODE ?? '',
      ...(process.env.ADMIN_PASSCODES ?? '').split(',')
    ]
      .map((s) => s.trim())
      .filter(Boolean)
  )
);

const modPasscodes = Array.from(
  new Set(
    (process.env.MOD_PASSCODES ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  )
);

export const config = {
  port: Number(process.env.PORT ?? 4000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  brand: (process.env.SITE_BRAND === 'ananped' ? 'ananped' : 'meekor') as 'meekor' | 'ananped',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:3000',
  adminPasscode: process.env.ADMIN_PASSCODE ?? '',
  adminPasscodes,
  modPasscodes,
  superAdminPasscode: process.env.SUPER_ADMIN_PASSCODE ?? '',
  cookieDomain: (process.env.COOKIE_DOMAIN ?? '').trim(),
  jwtSecret: process.env.JWT_SECRET ?? 'change-me-in-env',
  storageMode: process.env.STORAGE_MODE ?? 'auto',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? ''
};
