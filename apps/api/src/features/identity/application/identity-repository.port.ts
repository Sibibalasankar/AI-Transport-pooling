import type {
  AuthenticatedIdentity,
  AccountStatus,
  IdentityRole,
  IdentitySessionSummary,
  ProfileResponse,
  ProfileUpdateRequest,
  PublicRegistrationRole,
  VerificationStatus,
} from '@farmer-pooling/contracts';

export const IDENTITY_REPOSITORY = Symbol('IDENTITY_REPOSITORY');

export interface NewIdentity {
  id: string;
  role: PublicRegistrationRole;
  phoneNumber: string;
  passwordHash: string;
  displayName?: string;
  businessName?: string;
}

export interface NewSession {
  identityId: string;
  accessTokenHash: string;
  refreshTokenHash: string;
  accessTokenExpiresAt: Date;
  refreshTokenExpiresAt: Date;
}

export interface IdentityCredential {
  identity: AuthenticatedIdentity;
  passwordHash: string;
}

export interface ReviewedVerification {
  previousStatus: VerificationStatus;
  status: VerificationStatus;
}

export interface IdentityAccountState {
  role: IdentityRole;
  accountStatus: AccountStatus;
}

export interface IdentityRepository {
  create(identity: NewIdentity): Promise<AuthenticatedIdentity>;
  findCredentialByPhone(
    phoneNumber: string,
  ): Promise<IdentityCredential | null>;
  createSession(session: NewSession): Promise<void>;
  rotateSession(
    currentRefreshTokenHash: string,
    nextSession: Omit<NewSession, 'identityId'>,
  ): Promise<AuthenticatedIdentity | null>;
  findIdentityByAccessTokenHash(
    accessTokenHash: string,
  ): Promise<AuthenticatedIdentity | null>;
  revokeSessionByAccessTokenHash(accessTokenHash: string): Promise<boolean>;
  getProfile(identityId: string): Promise<ProfileResponse | null>;
  updateProfile(
    identityId: string,
    input: ProfileUpdateRequest,
  ): Promise<ProfileResponse | null>;
  getVerificationStatus(
    role: 'driver' | 'transport_provider',
    profileId: string,
  ): Promise<VerificationStatus | null>;
  updateVerificationStatus(input: {
    actorId: string;
    role: 'driver' | 'transport_provider';
    profileId: string;
    expectedStatus: VerificationStatus;
    status: VerificationStatus;
  }): Promise<ReviewedVerification | null>;
  getAccountState(identityId: string): Promise<IdentityAccountState | null>;
  updateAccountStatus(input: {
    actorId: string;
    identityId: string;
    expectedStatus: AccountStatus;
    status: AccountStatus;
  }): Promise<{ previousStatus: AccountStatus; status: AccountStatus } | null>;
  listSessions(
    identityId: string,
    currentAccessTokenHash: string,
  ): Promise<IdentitySessionSummary[]>;
  revokeSession(identityId: string, sessionId: string): Promise<boolean>;
  revokeAllSessions(identityId: string): Promise<number>;
}

export type AccountStatusRepository = Pick<
  IdentityRepository,
  'getAccountState' | 'updateAccountStatus'
>;

export type IdentitySessionsRepository = Pick<
  IdentityRepository,
  'listSessions' | 'revokeSession' | 'revokeAllSessions'
>;
