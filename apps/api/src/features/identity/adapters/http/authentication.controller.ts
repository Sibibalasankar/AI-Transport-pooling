import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  LoginRequestSchema,
  RefreshSessionRequestSchema,
  RegistrationRequestSchema,
} from '@farmer-pooling/contracts';
import { AuthenticationService } from '../../application/authentication.service';
import {
  AuthRateLimitGuard,
  RateLimitByIdentity,
} from './auth-rate-limit.guard';
import type { AuthenticatedRequest } from './authenticated-request';
import { AccessTokenGuard } from './access-token.guard';
import { parseRequest } from './parse-request';

@ApiTags('identity')
@Controller('identity/auth')
export class AuthenticationController {
  constructor(
    @Inject(AuthenticationService)
    private readonly authentication: AuthenticationService,
  ) {}

  @Post('register')
  @UseGuards(AuthRateLimitGuard)
  @RateLimitByIdentity()
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiAcceptedResponse({
    description:
      'Registration accepted. The response is intentionally identical for existing accounts.',
  })
  register(@Body() body: unknown) {
    const input = parseRequest(RegistrationRequestSchema, body);
    return this.authentication.register(input);
  }

  @Post('login')
  @UseGuards(AuthRateLimitGuard)
  @RateLimitByIdentity()
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Credentials accepted and session started.' })
  login(@Body() body: unknown) {
    const input = parseRequest(LoginRequestSchema, body);
    return this.authentication.login(input);
  }

  @Post('refresh')
  @UseGuards(AuthRateLimitGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Session rotated.' })
  refresh(@Body() body: unknown) {
    const input = parseRequest(RefreshSessionRequestSchema, body);
    return this.authentication.refresh(input.refreshToken);
  }

  @Post('logout')
  @UseGuards(AccessTokenGuard)
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOkResponse({ description: 'Current session revoked.' })
  async logout(@Req() request: AuthenticatedRequest) {
    await this.authentication.logout(request.accessToken);
    return { status: 'ok' as const };
  }
}
