import { z } from 'zod';

export const APP_CONSTANTS = {
  PLATFORM_NAME: 'LMS SaaS Platform',
  API_DEFAULT_PORT: 4000,
  API_DEFAULT_PREFIX: 'api/v1',
  TENANT_HEADER: 'x-tenant-id',
  REQUEST_ID_HEADER: 'x-request-id',
} as const;

export const apiEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().positive().default(4000),
  API_PREFIX: z.string().min(1).default('api/v1'),
  CORS_ORIGINS: z.string().default('http://localhost:3000'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug', 'verbose']).default('info'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 chars').optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 chars').optional(),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
});

export type ApiEnv = z.infer<typeof apiEnvSchema>;

export function validateApiEnv(rawEnv: Record<string, unknown>): ApiEnv {
  const parsed = apiEnvSchema.safeParse(rawEnv);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}

