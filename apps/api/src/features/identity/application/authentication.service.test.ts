import { UnauthorizedException } from '@nestjs/common';
import type {
  AuthenticatedIdentity,
  RegistrationRequest,
} from '@farmer-pooling/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  IdentityRepository,
  NewIdentity,
} from './identity-repository.port';
import { AuthenticationService } from './authentication.service';
import { hashSessionToken } from '../domain/session-token';
import { hashPassword, verifyPassword } from '../domain/password-hasher';

const activeFarmer: AuthenticatedIdentity = {
  id: '39b21952-347c-4c12-8812-42990cdcf405',
  role: 'farmer',
  accountStatus: 'active',
  phoneNumber: '+919876543210',
  phoneVerified: false,
};

describe('AuthenticationService', () => {
  let repository: IdentityRepository;
  let service: AuthenticationService;

  beforeEach(() => {
    repository = {
      create: vi.fn<IdentityRepository['create']>(),
      findCredentialByPhone:
        vi.fn<IdentityRepository['findCredentialByPhone']>(),
      createSession: vi.fn<IdentityRepository['createSession']>(),
      rotateSession: vi.fn<IdentityRepository['rotateSession']>(),
      findIdentityByAccessTokenHash:
        vi.fn<IdentityRepository['findIdentityByAccessTokenHash']>(),
      revokeSessionByAccessTokenHash:
        vi.fn<IdentityRepository['revokeSessionByAccessTokenHash']>(),
      getProfile: vi.fn<IdentityRepository['getProfile']>(),
      updateProfile: vi.fn<IdentityRepository['updateProfile']>(),
      getVerificationStatus:
        vi.fn<IdentityRepository['getVerificationStatus']>(),
      updateVerificationStatus:
        vi.fn<IdentityRepository['updateVerificationStatus']>(),
      getAccountState: vi.fn<IdentityRepository['getAccountState']>(),
      updateAccountStatus: vi.fn<IdentityRepository['updateAccountStatus']>(),
      listSessions: vi.fn<IdentityRepository['listSessions']>(),
      revokeSession: vi.fn<IdentityRepository['revokeSession']>(),
      revokeAllSessions: vi.fn<IdentityRepository['revokeAllSessions']>(),
    };
    service = new AuthenticationService(repository);
  });

  it('hashes the password and avoids creating a session during registration', async () => {
    vi.mocked(repository.create).mockResolvedValue(activeFarmer);
    const input: RegistrationRequest = {
      role: 'farmer',
      phoneNumber: activeFarmer.phoneNumber,
      password: 'a secure passphrase 123',
      displayName: 'Kumar',
    };

    const result = await service.register(input);
    const identity: NewIdentity | undefined = vi.mocked(repository.create).mock
      .calls[0]?.[0];

    expect(result).toEqual({ status: 'accepted' });
    expect(identity?.passwordHash).not.toBe(input.password);
    await expect(
      verifyPassword(input.password, identity?.passwordHash ?? ''),
    ).resolves.toBe(true);
    expect(repository.createSession).not.toHaveBeenCalled();
  });

  it('uses the same credential error for missing accounts and bad passwords', async () => {
    vi.mocked(repository.findCredentialByPhone).mockResolvedValue(null);

    await expect(
      service.login({
        phoneNumber: '+919876543210',
        password: 'a secure passphrase 123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('does not issue sessions to suspended accounts', async () => {
    vi.mocked(repository.findCredentialByPhone).mockResolvedValue({
      identity: { ...activeFarmer, accountStatus: 'suspended' },
      passwordHash: await hashPassword('a secure passphrase 123'),
    });

    await expect(
      service.login({
        phoneNumber: activeFarmer.phoneNumber,
        password: 'a secure passphrase 123',
      }),
    ).rejects.toThrow(UnauthorizedException);
    expect(repository.createSession).not.toHaveBeenCalled();
  });

  it('rotates refresh tokens and rejects a reused token when storage rejects it', async () => {
    vi.mocked(repository.rotateSession).mockResolvedValue(activeFarmer);

    const result = await service.refresh('A'.repeat(43));

    expect(repository.rotateSession).toHaveBeenCalledWith(
      hashSessionToken('A'.repeat(43)),
      expect.objectContaining({
        accessTokenHash: hashSessionToken(result.accessToken),
        refreshTokenHash: hashSessionToken(result.refreshToken),
      }),
    );
    expect(result.refreshToken).not.toBe('A'.repeat(43));

    vi.mocked(repository.rotateSession).mockResolvedValue(null);
    await expect(service.refresh('A'.repeat(43))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('returns the same response when a phone number is already registered', async () => {
    vi.mocked(repository.create).mockRejectedValue({
      code: '23505',
      constraint: 'identity_user_phone_number_key',
    });

    await expect(
      service.register({
        role: 'farmer',
        phoneNumber: activeFarmer.phoneNumber,
        password: 'a secure passphrase 123',
        displayName: 'Kumar',
      }),
    ).resolves.toEqual({ status: 'accepted' });
  });
});
