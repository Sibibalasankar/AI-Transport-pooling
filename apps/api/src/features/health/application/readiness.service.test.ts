import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import type { ReadinessCheckPort } from './readiness-check.port';
import { ReadinessService } from './readiness.service';

describe('ReadinessService', () => {
  it('reports ready when every required dependency is ready', async () => {
    const databaseReadiness: ReadinessCheckPort = {
      check: vi.fn().mockResolvedValue(undefined),
    };
    const redisReadiness: ReadinessCheckPort = {
      check: vi.fn().mockResolvedValue(undefined),
    };
    const service = new ReadinessService([databaseReadiness, redisReadiness]);

    await expect(service.check()).resolves.toEqual({ status: 'ok' });
  });

  it('reports unavailable when a required service is unavailable', async () => {
    const databaseReadiness: ReadinessCheckPort = {
      check: vi.fn().mockRejectedValue(new Error('connection refused')),
    };
    const redisReadiness: ReadinessCheckPort = {
      check: vi.fn().mockResolvedValue(undefined),
    };
    const service = new ReadinessService([databaseReadiness, redisReadiness]);

    await expect(service.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it('reports unavailable when Redis is unavailable', async () => {
    const databaseReadiness: ReadinessCheckPort = {
      check: vi.fn().mockResolvedValue(undefined),
    };
    const redisReadiness: ReadinessCheckPort = {
      check: vi.fn().mockRejectedValue(new Error('connection refused')),
    };
    const service = new ReadinessService([databaseReadiness, redisReadiness]);

    await expect(service.check()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
