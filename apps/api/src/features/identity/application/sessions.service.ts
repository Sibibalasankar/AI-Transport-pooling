import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import type {
  AuthenticatedIdentity,
  IdentitySessionSummary,
} from '@farmer-pooling/contracts';
import {
  IDENTITY_REPOSITORY,
  type IdentitySessionsRepository,
} from './identity-repository.port';
import { hashSessionToken } from '../domain/session-token';

@Injectable()
export class SessionsService {
  constructor(
    @Inject(IDENTITY_REPOSITORY)
    private readonly repository: IdentitySessionsRepository,
  ) {}

  list(
    identity: AuthenticatedIdentity,
    currentAccessToken: string,
  ): Promise<IdentitySessionSummary[]> {
    return this.repository.listSessions(
      identity.id,
      hashSessionToken(currentAccessToken),
    );
  }

  async revoke(
    identity: AuthenticatedIdentity,
    sessionId: string,
  ): Promise<{ status: 'revoked' }> {
    const revoked = await this.repository.revokeSession(identity.id, sessionId);
    if (!revoked) {
      throw new NotFoundException('Active session was not found');
    }
    return { status: 'revoked' };
  }

  async revokeAll(
    identity: AuthenticatedIdentity,
  ): Promise<{ status: 'revoked'; revokedCount: number }> {
    const revokedCount = await this.repository.revokeAllSessions(identity.id);
    return { status: 'revoked', revokedCount };
  }
}
