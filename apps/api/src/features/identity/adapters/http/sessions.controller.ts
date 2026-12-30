import {
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { SessionsService } from '../../application/sessions.service';
import { AccessTokenGuard } from './access-token.guard';
import type { AuthenticatedRequest } from './authenticated-request';
import { parseRequest } from './parse-request';

@ApiTags('identity')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('identity/sessions')
export class SessionsController {
  constructor(
    @Inject(SessionsService)
    private readonly sessions: SessionsService,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'Active sessions for the authenticated user.' })
  async list(@Req() request: AuthenticatedRequest) {
    return {
      sessions: await this.sessions.list(request.identity, request.accessToken),
    };
  }

  @Delete(':sessionId')
  @ApiOkResponse({ description: 'The selected session was revoked.' })
  revoke(
    @Req() request: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
  ) {
    return this.sessions.revoke(
      request.identity,
      parseRequest(z.uuid(), sessionId),
    );
  }

  @Delete()
  @ApiOkResponse({ description: 'All sessions for the user were revoked.' })
  revokeAll(@Req() request: AuthenticatedRequest) {
    return this.sessions.revokeAll(request.identity);
  }
}
