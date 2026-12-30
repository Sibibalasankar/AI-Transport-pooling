import { isIP } from 'node:net';
import { z } from 'zod';

const corsOrigin = z
  .string()
  .url()
  .refine((value) => {
    const url = new URL(value);
    return (
      ['http:', 'https:'].includes(url.protocol) &&
      url.origin === value.replace(/\/$/, '') &&
      !url.username &&
      !url.password
    );
  }, 'Must be an HTTP(S) origin without a path or credentials');

const trustedProxyAddress = z.string().refine((value) => {
  const [address, prefix, ...extra] = value.split('/');
  if (!address || extra.length > 0) {
    return false;
  }
  const family = isIP(address);
  if (!family) {
    return false;
  }
  if (prefix === undefined) {
    return true;
  }
  if (!/^\d+$/.test(prefix)) {
    return false;
  }
  const prefixLength = Number(prefix);
  return prefixLength > 0 && prefixLength <= (family === 4 ? 32 : 128);
}, 'Must be a trusted IP address or CIDR range');

export const EnvironmentSchema = z
  .object({
    NODE_ENV: z
      .enum(['development', 'test', 'production'])
      .default('development'),
    API_HOST: z.string().min(1).default('127.0.0.1'),
    API_PORT: z.coerce.number().int().min(1).max(65_535).default(3001),
    TRUSTED_PROXY_ADDRESSES: z
      .string()
      .default('')
      .transform((value) =>
        value
          .split(',')
          .map((address) => address.trim())
          .filter(Boolean),
      )
      .pipe(z.array(trustedProxyAddress)),
    DATABASE_URL: z
      .string()
      .url()
      .refine(
        (value) =>
          ['postgres:', 'postgresql:'].includes(new URL(value).protocol),
        'Must use a PostgreSQL connection URL',
      ),
    REDIS_URL: z
      .string()
      .url()
      .refine(
        (value) => ['redis:', 'rediss:'].includes(new URL(value).protocol),
        {
          message: 'Must use a Redis connection URL',
        },
      ),
    API_RATE_LIMIT_HMAC_KEY: z.string().regex(/^[a-f0-9]{64}$/i),
    ADMIN_INITIAL_PHONE: z.string().optional(),
    ADMIN_INITIAL_PASSWORD: z.string().optional(),
    ADMIN_BOOTSTRAP_CONFIRM: z.string().optional(),
    CORS_ORIGINS: z
      .string()
      .default(
        'http://localhost:3000,http://127.0.0.1:3000,http://localhost:8081,http://127.0.0.1:8081',
      )
      .transform((value) => value.split(',').map((origin) => origin.trim()))
      .pipe(z.array(corsOrigin).min(1)),
  })
  .superRefine((environment, context) => {
    if (
      environment.NODE_ENV === 'production' &&
      /^0+$/.test(environment.API_RATE_LIMIT_HMAC_KEY)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['API_RATE_LIMIT_HMAC_KEY'],
        message: 'A generated rate-limit HMAC key is required in production',
      });
    }
  });
