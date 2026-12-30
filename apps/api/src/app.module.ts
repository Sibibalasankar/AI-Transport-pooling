import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EnvironmentSchema } from './config/environment';
import { HealthModule } from './features/health/health.module';
import { IdentityModule } from './features/identity/identity.module';
import { PostgresModule } from './infrastructure/database/postgres.module';
import { RedisModule } from './infrastructure/redis/redis.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: (configuration: Record<string, unknown>) =>
        EnvironmentSchema.parse(configuration),
    }),
    PostgresModule,
    RedisModule,
    HealthModule,
    IdentityModule,
  ],
})
export class AppModule {}
