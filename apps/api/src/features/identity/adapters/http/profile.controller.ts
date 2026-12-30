import {
  Body,
  Controller,
  Get,
  Inject,
  Patch,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiTags } from '@nestjs/swagger';
import { ProfileUpdateRequestSchema } from '@farmer-pooling/contracts';
import { ProfileService } from '../../application/profile.service';
import { AccessTokenGuard } from './access-token.guard';
import type { AuthenticatedRequest } from './authenticated-request';
import { parseRequest } from './parse-request';

@ApiTags('identity')
@ApiBearerAuth()
@UseGuards(AccessTokenGuard)
@Controller('identity/profile')
export class ProfileController {
  constructor(
    @Inject(ProfileService) private readonly profiles: ProfileService,
  ) {}

  @Get()
  @ApiOkResponse({ description: 'The authenticated account profile.' })
  getProfile(@Req() request: AuthenticatedRequest) {
    return this.profiles.get(request.identity);
  }

  @Patch()
  @ApiOkResponse({ description: 'The updated authenticated account profile.' })
  updateProfile(@Req() request: AuthenticatedRequest, @Body() body: unknown) {
    const input = parseRequest(ProfileUpdateRequestSchema, body);
    return this.profiles.update(request.identity, input);
  }
}
