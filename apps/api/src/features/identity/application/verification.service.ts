import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AuthenticatedIdentity,
  VerificationStatus,
} from '@farmer-pooling/contracts';
import {
  IDENTITY_REPOSITORY,
  type IdentityRepository,
} from './identity-repository.port';
import { canTransitionVerification } from '../domain/verification-policy';

@Injectable()
export class VerificationService {
  constructor(
    @Inject(IDENTITY_REPOSITORY)
    private readonly repository: IdentityRepository,
  ) {}

  async review(
    actor: AuthenticatedIdentity,
    role: 'driver' | 'transport_provider',
    profileId: string,
    nextStatus: VerificationStatus,
  ): Promise<{
    previousStatus: VerificationStatus;
    status: VerificationStatus;
  }> {
    const currentStatus = await this.repository.getVerificationStatus(
      role,
      profileId,
    );
    if (!currentStatus) {
      throw new NotFoundException('Verification profile was not found');
    }

    if (!canTransitionVerification(currentStatus, nextStatus)) {
      throw new BadRequestException(
        `Verification cannot transition from ${currentStatus} to ${nextStatus}`,
      );
    }

    const result = await this.repository.updateVerificationStatus({
      actorId: actor.id,
      role,
      profileId,
      expectedStatus: currentStatus,
      status: nextStatus,
    });
    if (!result) {
      throw new ConflictException(
        'Verification status changed; reload the profile and try again',
      );
    }
    return result;
  }
}
