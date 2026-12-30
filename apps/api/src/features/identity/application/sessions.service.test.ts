import { NotFoundException } from '@nestjs/common';
import type { AuthenticatedIdentity } from '@farmer-pooling/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IdentitySessionsRepository } from './identity-repository.port';
import { SessionsService } from './sessions.service';
import { hashSessionToken } from '../domain/session-token';

const farmer: AuthenticatedIdentity = {
  id: '39b21952-347c-4c12-8812-42990cdcf405',
  role: 'farmer',
  accountStatus: 'active',
  phoneNumber: '+919876543210',
  phoneVerified: false,
};

describe('SessionsService', () => {
  let repository: IdentitySessionsRepository;
  let service: SessionsService;

  beforeEach(() => {
    repository = {
      listSessions: vi.fn<IdentitySessionsRepository['listSessions']>(),
      revokeSession: vi.fn<IdentitySessionsRepository['revokeSession']>(),
      revokeAllSessions:
        vi.fn<IdentitySessionsRepository['revokeAllSessions']>(),
    };
    service = new SessionsService(repository);
  });

  it('lists only the authenticated identity’s sessions and hashes its current token', async () => {
    vi.mocked(repository.listSessions).mockResolvedValue([]);

    await expect(service.list(farmer, 'A'.repeat(43))).resolves.toEqual([]);
    expect(repository.listSessions).toHaveBeenCalledWith(
      farmer.id,
      hashSessionToken('A'.repeat(43)),
    );
  });

  it('revokes an owned session and rejects unknown or foreign session IDs', async () => {
    const sessionId = '4a59bd7a-74f9-41b6-915a-2dde2754f24c';
    vi.mocked(repository.revokeSession).mockResolvedValue(true);
    await expect(service.revoke(farmer, sessionId)).resolves.toEqual({
      status: 'revoked',
    });
    expect(repository.revokeSession).toHaveBeenCalledWith(farmer.id, sessionId);

    vi.mocked(repository.revokeSession).mockResolvedValue(false);
    await expect(service.revoke(farmer, sessionId)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('revokes all sessions only for the authenticated identity', async () => {
    vi.mocked(repository.revokeAllSessions).mockResolvedValue(2);

    await expect(service.revokeAll(farmer)).resolves.toEqual({
      status: 'revoked',
      revokedCount: 2,
    });
    expect(repository.revokeAllSessions).toHaveBeenCalledWith(farmer.id);
  });
});
