import { randomBytes, randomUUID } from 'node:crypto';
import { Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import type {
  AuthenticatedIdentity,
  LoginRequest,
  RegistrationRequest,
  TokenPair,
} from '@farmer-pooling/contracts';
import {
  IDENTITY_REPOSITORY,
  type IdentityRepository,
} from './identity-repository.port';
import {
  ACCESS_TOKEN_TTL_SECONDS,
  createSessionToken,
  hashSessionToken,
  REFRESH_TOKEN_TTL_SECONDS,
} from '../domain/session-token';
import { hashPassword, verifyPassword } from '../domain/password-hasher';

const DUMMY_PASSWORD_HASH = [
  'scrypt',
  '32768',
  '8',
  '1',
  randomBytes(16).toString('base64url'),
  randomBytes(32).toString('base64url'),
].join('$');

@Injectable()
export class AuthenticationService {
  constructor(
    @Inject(IDENTITY_REPOSITORY)
    private readonly repository: IdentityRepository,
  ) {}

  async register(input: RegistrationRequest): Promise<{ status: 'accepted' }> {
    const passwordHash = await hashPassword(input.password);
    try {
      await this.repository.create({
        id: randomUUID(),
        role: input.role,
        phoneNumber: input.phoneNumber,
        passwordHash,
        ...('displayName' in input
          ? { displayName: input.displayName }
          : { businessName: input.businessName }),
      });
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === '23505' &&
        'constraint' in error &&
        error.constraint === 'identity_user_phone_number_key'
      ) {
        return { status: 'accepted' };
      }
      throw error;
    }

    return { status: 'accepted' };
  }

  async login(input: LoginRequest): Promise<TokenPair> {
    const credential = await this.repository.findCredentialByPhone(
      input.phoneNumber,
    );
    const passwordMatches = await verifyPassword(
      input.password,
      credential?.passwordHash ?? DUMMY_PASSWORD_HASH,
    );

    if (
      !credential ||
      !passwordMatches ||
      credential.identity.accountStatus !== 'active'
    ) {
      throw new UnauthorizedException('Invalid phone number or password');
    }

    return this.createSession(credential.identity);
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    const accessToken = createSessionToken();
    const nextRefreshToken = createSessionToken();
    const now = Date.now();
    const identity = await this.repository.rotateSession(
      hashSessionToken(refreshToken),
      {
        accessTokenHash: hashSessionToken(accessToken),
        refreshTokenHash: hashSessionToken(nextRefreshToken),
        accessTokenExpiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1_000),
        refreshTokenExpiresAt: new Date(
          now + REFRESH_TOKEN_TTL_SECONDS * 1_000,
        ),
      },
    );

    if (!identity) {
      throw new UnauthorizedException('Invalid or expired refresh token');
    }

    return this.tokenPair(identity, accessToken, nextRefreshToken);
  }

  async authenticate(accessToken: string): Promise<AuthenticatedIdentity> {
    const identity = await this.repository.findIdentityByAccessTokenHash(
      hashSessionToken(accessToken),
    );
    if (!identity || identity.accountStatus !== 'active') {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    return identity;
  }

  async logout(accessToken: string): Promise<void> {
    await this.repository.revokeSessionByAccessTokenHash(
      hashSessionToken(accessToken),
    );
  }

  private async createSession(
    identity: AuthenticatedIdentity,
  ): Promise<TokenPair> {
    const accessToken = createSessionToken();
    const refreshToken = createSessionToken();
    const now = Date.now();

    await this.repository.createSession({
      identityId: identity.id,
      accessTokenHash: hashSessionToken(accessToken),
      refreshTokenHash: hashSessionToken(refreshToken),
      accessTokenExpiresAt: new Date(now + ACCESS_TOKEN_TTL_SECONDS * 1_000),
      refreshTokenExpiresAt: new Date(now + REFRESH_TOKEN_TTL_SECONDS * 1_000),
    });

    return this.tokenPair(identity, accessToken, refreshToken);
  }

  private tokenPair(
    identity: AuthenticatedIdentity,
    accessToken: string,
    refreshToken: string,
  ): TokenPair {
    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      accessTokenExpiresIn: ACCESS_TOKEN_TTL_SECONDS,
      refreshTokenExpiresIn: REFRESH_TOKEN_TTL_SECONDS,
      identity,
    };
  }
}
