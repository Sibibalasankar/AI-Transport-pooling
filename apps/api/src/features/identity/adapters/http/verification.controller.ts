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
import { VerificationReviewRequestSchema } from '@farmer-pooling/contracts';
import { VerificationService } from '../../application/verification.service';
import { AccessTokenGuard } from './access-token.guard';
import type { AuthenticatedRequest } from './authenticated-request';
import { RequireRoles, RoleGuard } from './role.guard';
import { parseRequest } from './parse-request';

const VerificationRoleSchema = z.enum(['driver', 'transport_provider']);
const ProfileIdSchema = z.uuid();

@ApiTags('identity')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard, RoleGuard)
@RequireRoles('admin', 'super_admin')
@Controller('identity/verification')
export class VerificationController {
  constructor(
    @Inject(VerificationService)
    private readonly verification: VerificationService,
  ) {}

  @Patch(':role/:profileId')
  @ApiOkResponse({ description: 'Verification status reviewed and recorded.' })
  review(
    @Req() request: AuthenticatedRequest,
    @Param('role') role: string,
    @Param('profileId') profileId: string,
    @Body() body: unknown,
  ) {
    const validatedRole = parseRequest(VerificationRoleSchema, role);
    const validatedId = parseRequest(ProfileIdSchema, profileId);
    const input = parseRequest(VerificationReviewRequestSchema, body);
    return this.verification.review(
      request.identity,
      validatedRole,
      validatedId,
      input.status,
    );
  }
}
