import { Controller, Get, Inject } from '@nestjs/common';
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { HealthResponse } from '@farmer-pooling/contracts';
import { ReadinessService } from '../../application/readiness.service';

@ApiTags('system')
@Controller()
export class HealthController {
  constructor(
    @Inject(ReadinessService) private readonly readiness: ReadinessService,
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Check API process liveness' })
  @ApiOkResponse({ description: 'The API process is running.' })
  health(): HealthResponse {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({ summary: 'Check API and database readiness' })
  @ApiOkResponse({ description: 'The API and required database are ready.' })
  @ApiServiceUnavailableResponse({
    description: 'A required service is unavailable.',
  })
  ready(): Promise<HealthResponse> {
    return this.readiness.check();
  }
}
