import {
  Body,
  Controller,
  Inject,
  Param,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { AccountStatusChangeRequestSchema } from '@farmer-pooling/contracts';
import { AccountStatusService } from '../../application/account-status.service';
import { AccessTokenGuard } from './access-token.guard';
import type { AuthenticatedRequest } from './authenticated-request';
import { parseRequest } from './parse-request';
import { RequireRoles, RoleGuard } from './role.guard';

@ApiTags('identity')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RoleGuard)
@RequireRoles('admin', 'super_admin')
@Controller('identity/accounts')
export class AccountStatusController {
  constructor(
    @Inject(AccountStatusService)
    private readonly accountStatuses: AccountStatusService,
  ) {}

  @Patch(':identityId/status')
  @ApiOkResponse({ description: 'Account status updated and recorded.' })
  update(
    @Req() request: AuthenticatedRequest,
    @Param('identityId') identityId: string,
    @Body() body: unknown,
  ) {
    const validatedId = parseRequest(z.uuid(), identityId);
    const input = parseRequest(AccountStatusChangeRequestSchema, body);
    return this.accountStatuses.update(
      request.identity,
      validatedId,
      input.status,
    );
  }
}
