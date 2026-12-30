import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  AccountStatus,
  AuthenticatedIdentity,
} from '@farmer-pooling/contracts';
import {
  IDENTITY_REPOSITORY,
  type AccountStatusRepository,
} from './identity-repository.port';
import {
  canManageAccountStatus,
  canTransitionAccountStatus,
} from '../domain/account-status-policy';

@Injectable()
export class AccountStatusService {
  constructor(
    @Inject(IDENTITY_REPOSITORY)
    private readonly repository: AccountStatusRepository,
  ) {}

  async update(
    actor: AuthenticatedIdentity,
    identityId: string,
    nextStatus: AccountStatus,
  ): Promise<{ previousStatus: AccountStatus; status: AccountStatus }> {
    const target = await this.repository.getAccountState(identityId);
    if (!target) {
      throw new NotFoundException('Account was not found');
    }

    if (!canManageAccountStatus(actor.role, target.role)) {
      throw new ForbiddenException(
        'You are not allowed to manage this account',
      );
    }

    if (!canTransitionAccountStatus(target.accountStatus, nextStatus)) {
      throw new BadRequestException(
        `Account status cannot transition from ${target.accountStatus} to ${nextStatus}`,
      );
    }

    const result = await this.repository.updateAccountStatus({
      actorId: actor.id,
      identityId,
      expectedStatus: target.accountStatus,
      status: nextStatus,
    });
    if (!result) {
      throw new ConflictException(
        'Account status changed; reload the account and try again',
      );
    }
    return result;
  }
}
