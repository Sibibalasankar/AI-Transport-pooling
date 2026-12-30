import { describe, expect, it } from 'vitest';
import { EnvironmentSchema } from './environment';

const requiredEnvironment = {
  DATABASE_URL:
    'postgresql://pooling:local_dev_only@127.0.0.1:5432/farmer_pooling',
  REDIS_URL: 'redis://127.0.0.1:6379',
  API_RATE_LIMIT_HMAC_KEY: '1'.repeat(64),
};

describe('EnvironmentSchema', () => {
  it('accepts explicit trusted proxy IPs and CIDR ranges', () => {
    const result = EnvironmentSchema.safeParse({
      ...requiredEnvironment,
      TRUSTED_PROXY_ADDRESSES: '127.0.0.1,10.0.0.0/8',
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.TRUSTED_PROXY_ADDRESSES).toEqual([
        '127.0.0.1',
        '10.0.0.0/8',
      ]);
    }
  });

  it('rejects invalid trusted proxy ranges', () => {
    const result = EnvironmentSchema.safeParse({
      ...requiredEnvironment,
      TRUSTED_PROXY_ADDRESSES: '0.0.0.0/0',
    });

    expect(result.success).toBe(false);
  });

  it('rejects the development rate-limit key in production', () => {
    const result = EnvironmentSchema.safeParse({
      ...requiredEnvironment,
      NODE_ENV: 'production',
      API_RATE_LIMIT_HMAC_KEY: '0'.repeat(64),
    });

    expect(result.success).toBe(false);
  });

  it('rejects non-Redis connection URLs', () => {
    const result = EnvironmentSchema.safeParse({
      ...requiredEnvironment,
      REDIS_URL: 'https://example.com',
    });

    expect(result.success).toBe(false);
  });
});
