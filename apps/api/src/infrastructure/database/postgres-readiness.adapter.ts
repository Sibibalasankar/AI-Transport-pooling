import { Inject, Injectable } from '@nestjs/common';
import { Pool } from 'pg';
import type { ReadinessCheckPort } from '../../features/health/application/readiness-check.port';
import { POSTGRES_POOL } from './postgres.module';

@Injectable()
export class PostgresReadinessAdapter implements ReadinessCheckPort {
  constructor(@Inject(POSTGRES_POOL) private readonly pool: Pool) {}

  async check(): Promise<void> {
    await this.pool.query('SELECT 1');
  }
}
