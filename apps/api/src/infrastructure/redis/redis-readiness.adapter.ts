import { Inject, Injectable } from '@nestjs/common';
import Redis from 'ioredis';
import type { ReadinessCheckPort } from '../../features/health/application/readiness-check.port';
import { REDIS_CLIENT } from './redis.module';

@Injectable()
export class RedisReadinessAdapter implements ReadinessCheckPort {
  constructor(@Inject(REDIS_CLIENT) private readonly redis: Redis) {}

  async check(): Promise<void> {
    await this.redis.ping();
  }
}
