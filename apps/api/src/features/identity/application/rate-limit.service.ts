import { createHmac } from 'node:crypto';
import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { REDIS_CLIENT } from '../../../infrastructure/redis/redis.module';
import type { IdentityRateLimiter } from './rate-limit.port';

const RATE_LIMIT_SCRIPT = `
local ipCount = redis.call('INCR', KEYS[1])
if ipCount == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
local identityCount = redis.call('INCR', KEYS[2])
if identityCount == 1 then
  redis.call('EXPIRE', KEYS[2], ARGV[2])
end
return { ipCount, identityCount }
`;

const IP_ONLY_LIMIT_SCRIPT = `
local count = redis.call('INCR', KEYS[1])
if count == 1 then
  redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return count
`;

@Injectable()
export class IdentityRateLimitService implements IdentityRateLimiter {
  private readonly logger = new Logger(IdentityRateLimitService.name);
  private readonly hmacKey: Buffer;

  constructor(
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
    @Inject(ConfigService) config: ConfigService,
  ) {
    this.hmacKey = Buffer.from(
      config.getOrThrow<string>('API_RATE_LIMIT_HMAC_KEY'),
      'hex',
    );
  }

  async consume(input: {
    ipAddress: string;
    identity?: string;
  }): Promise<boolean> {
    const ipKey = this.rateLimitKey('ip', input.ipAddress);

    try {
      if (!input.identity) {
        const count = await this.redis.eval(
          IP_ONLY_LIMIT_SCRIPT,
          1,
          ipKey,
          '60',
        );
        return Number(count) <= 20;
      }

      const identityKey = this.rateLimitKey('identity', input.identity);
      const counts = await this.redis.eval(
        RATE_LIMIT_SCRIPT,
        2,
        ipKey,
        identityKey,
        '60',
        '300',
      );
      if (!Array.isArray(counts) || counts.length !== 2) {
        throw new Error('Unexpected rate-limit response');
      }
      return Number(counts[0]) <= 20 && Number(counts[1]) <= 5;
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String(error.code)
          : 'unknown';
      this.logger.error(`Identity rate-limit storage failed (${code})`);
      throw new ServiceUnavailableException(
        'Authentication is temporarily unavailable',
        { cause: error },
      );
    }
  }

  private rateLimitKey(scope: string, value: string): string {
    const digest = createHmac('sha256', this.hmacKey)
      .update(value)
      .digest('hex');
    return `identity-rate-limit:${scope}:${digest}`;
  }
}
