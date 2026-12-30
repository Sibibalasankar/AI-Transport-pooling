import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  READINESS_CHECKS,
  type ReadinessCheckPort,
} from './readiness-check.port';
import type { HealthResponse } from '@farmer-pooling/contracts';

@Injectable()
export class ReadinessService {
  constructor(
    @Inject(READINESS_CHECKS)
    private readonly readinessChecks: ReadinessCheckPort[],
  ) {}

  async check(): Promise<HealthResponse> {
    try {
      await Promise.all(this.readinessChecks.map((check) => check.check()));
    } catch (cause) {
      throw new ServiceUnavailableException(
        'A required service is unavailable',
        {
          cause,
        },
      );
    }

    return { status: 'ok' };
  }
}
