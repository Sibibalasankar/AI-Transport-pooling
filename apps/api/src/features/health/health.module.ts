import { Module } from '@nestjs/common';
import { READINESS_CHECKS } from './application/readiness-check.port';
import { ReadinessService } from './application/readiness.service';
import { HealthController } from './adapters/http/health.controller';
import { PostgresReadinessAdapter } from '../../infrastructure/database/postgres-readiness.adapter';
import { RedisReadinessAdapter } from '../../infrastructure/redis/redis-readiness.adapter';

@Module({
  controllers: [HealthController],
  providers: [
    ReadinessService,
    PostgresReadinessAdapter,
    RedisReadinessAdapter,
    {
      provide: READINESS_CHECKS,
      useFactory: (
        postgresReadiness: PostgresReadinessAdapter,
        redisReadiness: RedisReadinessAdapter,
      ) => [postgresReadiness, redisReadiness],
      inject: [PostgresReadinessAdapter, RedisReadinessAdapter],
    },
  ],
})
export class HealthModule {}
