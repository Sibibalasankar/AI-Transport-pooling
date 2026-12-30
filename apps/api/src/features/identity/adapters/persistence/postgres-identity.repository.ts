import { Inject, Injectable } from '@nestjs/common';
import type {
  AccountStatus,
  IdentityRole,
  AuthenticatedIdentity,
  IdentitySessionSummary,
  ProfileResponse,
  ProfileUpdateRequest,
  VerificationStatus,
} from '@farmer-pooling/contracts';
import { Pool } from 'pg';
import type { PoolClient, QueryResultRow } from 'pg';
import { POSTGRES_POOL } from '../../../../infrastructure/database/postgres.module';
import type {
  IdentityCredential,
  IdentityRepository,
  IdentityAccountState,
  NewIdentity,
  NewSession,
  ReviewedVerification,
} from '../../application/identity-repository.port';

interface IdentityRow extends QueryResultRow {
  id: string;
  role: AuthenticatedIdentity['role'];
  account_status: AuthenticatedIdentity['accountStatus'];
  phone_number: string;
  phone_verified_at: Date | null;
}

interface CredentialRow extends IdentityRow {
  password_hash: string;
}

interface ProfileRow extends IdentityRow {
  farmer_display_name: string | null;
  preferred_language: string | null;
  driver_display_name: string | null;
  driver_verification_status: VerificationStatus | null;
  business_name: string | null;
  provider_verification_status: VerificationStatus | null;
  created_at: Date;
}

const IDENTITY_COLUMNS = `
  id,
  role,
  account_status,
  phone_number,
  phone_verified_at
`;

const QUALIFIED_IDENTITY_COLUMNS = `
  identity_user.id,
  identity_user.role,
  identity_user.account_status,
  identity_user.phone_number,
  identity_user.phone_verified_at
`;

@Injectable()
export class PostgresIdentityRepository implements IdentityRepository {
  constructor(@Inject(POSTGRES_POOL) private readonly pool: Pool) {}

  async create(identity: NewIdentity): Promise<AuthenticatedIdentity> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query<IdentityRow>(
        `INSERT INTO identity_user (id, role, phone_number, password_hash)
         VALUES ($1, $2, $3, $4)
         RETURNING ${IDENTITY_COLUMNS}`,
        [
          identity.id,
          identity.role,
          identity.phoneNumber,
          identity.passwordHash,
        ],
      );
      const user = rows[0];
      if (!user) {
        throw new Error('Identity insert returned no row');
      }

      await this.insertProfile(client, identity);
      await client.query(
        `INSERT INTO identity_audit_event
           (actor_id, subject_id, action, metadata)
         VALUES ($1, $1, 'identity_account_registered', $2::jsonb)`,
        [identity.id, JSON.stringify({ role: identity.role })],
      );
      await client.query('COMMIT');
      return this.toIdentity(user);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async findCredentialByPhone(
    phoneNumber: string,
  ): Promise<IdentityCredential | null> {
    const { rows } = await this.pool.query<CredentialRow>(
      `SELECT ${IDENTITY_COLUMNS}, password_hash
       FROM identity_user
       WHERE phone_number = $1`,
      [phoneNumber],
    );
    const row = rows[0];
    return row
      ? {
          identity: this.toIdentity(row),
          passwordHash: row.password_hash,
        }
      : null;
  }

  async createSession(session: NewSession): Promise<void> {
    await this.pool.query(
      `INSERT INTO identity_session
         (identity_id, access_token_hash, refresh_token_hash,
          access_token_expires_at, refresh_token_expires_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        session.identityId,
        session.accessTokenHash,
        session.refreshTokenHash,
        session.accessTokenExpiresAt,
        session.refreshTokenExpiresAt,
      ],
    );
  }

  async rotateSession(
    currentRefreshTokenHash: string,
    nextSession: Omit<NewSession, 'identityId'>,
  ): Promise<AuthenticatedIdentity | null> {
    const { rows } = await this.pool.query<IdentityRow>(
      `WITH rotated AS (
         UPDATE identity_session AS session
         SET access_token_hash = $2,
             refresh_token_hash = $3,
             access_token_expires_at = $4,
             refresh_token_expires_at = $5
         WHERE session.refresh_token_hash = $1
           AND session.revoked_at IS NULL
           AND session.refresh_token_expires_at > NOW()
           AND EXISTS (
             SELECT 1
             FROM identity_user AS active_user
             WHERE active_user.id = session.identity_id
               AND active_user.account_status = 'active'
           )
         RETURNING session.identity_id
       )
       SELECT ${QUALIFIED_IDENTITY_COLUMNS}
       FROM rotated
       JOIN identity_user ON identity_user.id = rotated.identity_id`,
      [
        currentRefreshTokenHash,
        nextSession.accessTokenHash,
        nextSession.refreshTokenHash,
        nextSession.accessTokenExpiresAt,
        nextSession.refreshTokenExpiresAt,
      ],
    );
    return rows[0] ? this.toIdentity(rows[0]) : null;
  }

  async findIdentityByAccessTokenHash(
    accessTokenHash: string,
  ): Promise<AuthenticatedIdentity | null> {
    const { rows } = await this.pool.query<IdentityRow>(
      `SELECT ${QUALIFIED_IDENTITY_COLUMNS}
       FROM identity_session
       JOIN identity_user ON identity_user.id = identity_session.identity_id
       WHERE identity_session.access_token_hash = $1
         AND identity_session.access_token_expires_at > NOW()
         AND identity_session.revoked_at IS NULL
         AND identity_user.account_status = 'active'`,
      [accessTokenHash],
    );
    return rows[0] ? this.toIdentity(rows[0]) : null;
  }

  async revokeSessionByAccessTokenHash(
    accessTokenHash: string,
  ): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE identity_session
       SET revoked_at = NOW()
       WHERE access_token_hash = $1
         AND revoked_at IS NULL`,
      [accessTokenHash],
    );
    return result.rowCount === 1;
  }

  async getProfile(identityId: string): Promise<ProfileResponse | null> {
    const { rows } = await this.pool.query<ProfileRow>(
      `SELECT
         ${QUALIFIED_IDENTITY_COLUMNS},
         identity_user.created_at,
         farmer_profile.display_name AS farmer_display_name,
         farmer_profile.preferred_language,
         driver_profile.display_name AS driver_display_name,
         driver_profile.verification_status AS driver_verification_status,
         provider_profile.business_name,
         provider_profile.verification_status AS provider_verification_status
       FROM identity_user
       LEFT JOIN farmer_profile ON farmer_profile.identity_id = identity_user.id
       LEFT JOIN driver_profile ON driver_profile.identity_id = identity_user.id
       LEFT JOIN provider_profile ON provider_profile.identity_id = identity_user.id
       WHERE identity_user.id = $1`,
      [identityId],
    );
    const row = rows[0];
    if (!row) {
      return null;
    }

    const base = {
      id: row.id,
      phoneNumber: row.phone_number,
      phoneVerified: row.phone_verified_at !== null,
      accountStatus: row.account_status,
      createdAt: row.created_at.toISOString(),
    };

    switch (row.role) {
      case 'farmer':
        if (!row.farmer_display_name || !row.preferred_language) {
          throw new Error('Farmer profile is missing for an identity');
        }
        return {
          ...base,
          role: 'farmer',
          displayName: row.farmer_display_name,
          preferredLanguage: row.preferred_language,
        };
      case 'driver':
        if (!row.driver_display_name || !row.driver_verification_status) {
          throw new Error('Driver profile is missing for an identity');
        }
        return {
          ...base,
          role: 'driver',
          displayName: row.driver_display_name,
          verificationStatus: row.driver_verification_status,
        };
      case 'transport_provider':
        if (!row.business_name || !row.provider_verification_status) {
          throw new Error('Provider profile is missing for an identity');
        }
        return {
          ...base,
          role: 'transport_provider',
          businessName: row.business_name,
          verificationStatus: row.provider_verification_status,
        };
      case 'support_operator':
      case 'admin':
      case 'super_admin':
        return { ...base, role: row.role };
    }
  }

  async updateProfile(
    identityId: string,
    input: ProfileUpdateRequest,
  ): Promise<ProfileResponse | null> {
    switch (input.role) {
      case 'farmer': {
        const result = await this.pool.query(
          `UPDATE farmer_profile
           SET display_name = $2, preferred_language = $3, updated_at = NOW()
           WHERE identity_id = $1`,
          [identityId, input.displayName, input.preferredLanguage],
        );
        if (result.rowCount !== 1) {
          return null;
        }
        break;
      }
      case 'driver': {
        const result = await this.pool.query(
          `UPDATE driver_profile
           SET display_name = $2, updated_at = NOW()
           WHERE identity_id = $1`,
          [identityId, input.displayName],
        );
        if (result.rowCount !== 1) {
          return null;
        }
        break;
      }
      case 'transport_provider': {
        const result = await this.pool.query(
          `UPDATE provider_profile
           SET business_name = $2, updated_at = NOW()
           WHERE identity_id = $1`,
          [identityId, input.businessName],
        );
        if (result.rowCount !== 1) {
          return null;
        }
        break;
      }
    }
    return this.getProfile(identityId);
  }

  async getVerificationStatus(
    role: 'driver' | 'transport_provider',
    profileId: string,
  ): Promise<VerificationStatus | null> {
    const table = role === 'driver' ? 'driver_profile' : 'provider_profile';
    const { rows } = await this.pool.query<{
      verification_status: VerificationStatus;
    }>(
      `SELECT verification_status
       FROM ${table}
       WHERE identity_id = $1`,
      [profileId],
    );
    return rows[0]?.verification_status ?? null;
  }

  async updateVerificationStatus(input: {
    actorId: string;
    role: 'driver' | 'transport_provider';
    profileId: string;
    expectedStatus: VerificationStatus;
    status: VerificationStatus;
  }): Promise<ReviewedVerification | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const table =
        input.role === 'driver' ? 'driver_profile' : 'provider_profile';
      const { rows } = await client.query<{
        verification_status: VerificationStatus;
      }>(
        `SELECT verification_status
         FROM ${table}
         WHERE identity_id = $1
         FOR UPDATE`,
        [input.profileId],
      );
      const currentStatus = rows[0]?.verification_status;
      if (currentStatus !== input.expectedStatus) {
        await client.query('ROLLBACK');
        return null;
      }

      await client.query(
        `UPDATE ${table}
         SET verification_status = $2, reviewed_at = NOW()
         WHERE identity_id = $1`,
        [input.profileId, input.status],
      );
      await client.query(
        `INSERT INTO identity_audit_event
           (actor_id, subject_id, action, metadata)
         VALUES ($1, $2, $3, $4::jsonb)`,
        [
          input.actorId,
          input.profileId,
          `${input.role}_verification_reviewed`,
          JSON.stringify({ from: currentStatus, to: input.status }),
        ],
      );
      await client.query('COMMIT');
      return { previousStatus: currentStatus, status: input.status };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getAccountState(
    identityId: string,
  ): Promise<IdentityAccountState | null> {
    const { rows } = await this.pool.query<{
      role: IdentityRole;
      account_status: AccountStatus;
    }>(
      `SELECT role, account_status
       FROM identity_user
       WHERE id = $1`,
      [identityId],
    );
    const row = rows[0];
    return row ? { role: row.role, accountStatus: row.account_status } : null;
  }

  async updateAccountStatus(input: {
    actorId: string;
    identityId: string;
    expectedStatus: AccountStatus;
    status: AccountStatus;
  }): Promise<{ previousStatus: AccountStatus; status: AccountStatus } | null> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const { rows } = await client.query<{
        role: IdentityRole;
        account_status: AccountStatus;
      }>(
        `UPDATE identity_user
         SET account_status = $3, updated_at = NOW()
         WHERE id = $1
           AND account_status = $2
           AND role IN ('farmer', 'driver', 'transport_provider', 'support_operator')
         RETURNING role, account_status`,
        [input.identityId, input.expectedStatus, input.status],
      );
      const updated = rows[0];
      if (!updated) {
        await client.query('ROLLBACK');
        return null;
      }

      if (input.status !== 'active') {
        await client.query(
          `UPDATE identity_session
           SET revoked_at = NOW()
           WHERE identity_id = $1 AND revoked_at IS NULL`,
          [input.identityId],
        );
      }

      await client.query(
        `INSERT INTO identity_audit_event
           (actor_id, subject_id, action, metadata)
         VALUES ($1, $2, 'identity_account_status_changed', $3::jsonb)`,
        [
          input.actorId,
          input.identityId,
          JSON.stringify({
            from: input.expectedStatus,
            to: updated.account_status,
            role: updated.role,
          }),
        ],
      );
      await client.query('COMMIT');
      return {
        previousStatus: input.expectedStatus,
        status: updated.account_status,
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listSessions(
    identityId: string,
    currentAccessTokenHash: string,
  ): Promise<IdentitySessionSummary[]> {
    const { rows } = await this.pool.query<{
      id: string;
      created_at: Date;
      refresh_token_expires_at: Date;
      access_token_hash: string;
    }>(
      `SELECT id, created_at, refresh_token_expires_at, access_token_hash
       FROM identity_session
       WHERE identity_id = $1
         AND revoked_at IS NULL
         AND refresh_token_expires_at > NOW()
       ORDER BY created_at DESC`,
      [identityId],
    );
    return rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at.toISOString(),
      expiresAt: row.refresh_token_expires_at.toISOString(),
      isCurrent: row.access_token_hash === currentAccessTokenHash,
    }));
  }

  async revokeSession(identityId: string, sessionId: string): Promise<boolean> {
    const result = await this.pool.query(
      `UPDATE identity_session
       SET revoked_at = NOW()
       WHERE identity_id = $1
         AND id = $2
         AND revoked_at IS NULL`,
      [identityId, sessionId],
    );
    return result.rowCount === 1;
  }

  async revokeAllSessions(identityId: string): Promise<number> {
    const result = await this.pool.query(
      `UPDATE identity_session
       SET revoked_at = NOW()
       WHERE identity_id = $1 AND revoked_at IS NULL`,
      [identityId],
    );
    return result.rowCount ?? 0;
  }

  private async insertProfile(
    client: PoolClient,
    identity: NewIdentity,
  ): Promise<void> {
    switch (identity.role) {
      case 'farmer':
        await client.query(
          `INSERT INTO farmer_profile (identity_id, display_name)
           VALUES ($1, $2)`,
          [identity.id, identity.displayName],
        );
        return;
      case 'driver':
        await client.query(
          `INSERT INTO driver_profile (identity_id, display_name)
           VALUES ($1, $2)`,
          [identity.id, identity.displayName],
        );
        return;
      case 'transport_provider':
        await client.query(
          `INSERT INTO provider_profile (identity_id, business_name)
           VALUES ($1, $2)`,
          [identity.id, identity.businessName],
        );
        return;
    }
  }

  private toIdentity(row: IdentityRow): AuthenticatedIdentity {
    return {
      id: row.id,
      role: row.role,
      accountStatus: row.account_status,
      phoneNumber: row.phone_number,
      phoneVerified: row.phone_verified_at !== null,
    };
  }
}
