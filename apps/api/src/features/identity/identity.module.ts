import { Module } from '@nestjs/common';
import { AuthenticationService } from './application/authentication.service';
import { AccountStatusService } from './application/account-status.service';
import { SessionsService } from './application/sessions.service';
import { IDENTITY_REPOSITORY } from './application/identity-repository.port';
import { IDENTITY_RATE_LIMITER } from './application/rate-limit.port';
import { IdentityRateLimitService } from './application/rate-limit.service';
import { ProfileService } from './application/profile.service';
import { VerificationService } from './application/verification.service';
import { AccessTokenGuard } from './adapters/http/access-token.guard';
import { AuthRateLimitGuard } from './adapters/http/auth-rate-limit.guard';
import { AuthenticationController } from './adapters/http/authentication.controller';
import { AccountStatusController } from './adapters/http/account-status.controller';
import { SessionsController } from './adapters/http/sessions.controller';
import { ProfileController } from './adapters/http/profile.controller';
import { RoleGuard } from './adapters/http/role.guard';
import { VerificationController } from './adapters/http/verification.controller';
import { PostgresIdentityRepository } from './adapters/persistence/postgres-identity.repository';

@Module({
  controllers: [
    AuthenticationController,
    AccountStatusController,
    SessionsController,
    ProfileController,
    VerificationController,
  ],
  providers: [
    AuthenticationService,
    AccountStatusService,
    SessionsService,
    ProfileService,
    VerificationService,
    AuthRateLimitGuard,
    AccessTokenGuard,
    RoleGuard,
    PostgresIdentityRepository,
    IdentityRateLimitService,
    {
      provide: IDENTITY_REPOSITORY,
      useExisting: PostgresIdentityRepository,
    },
    {
      provide: IDENTITY_RATE_LIMITER,
      useExisting: IdentityRateLimitService,
    },
  ],
})
export class IdentityModule {}
