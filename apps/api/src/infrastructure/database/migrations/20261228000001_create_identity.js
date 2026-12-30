exports.up = (pgm) => {
  pgm.sql(`
    CREATE TABLE identity_user (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      role TEXT NOT NULL CHECK (
        role IN (
          'farmer',
          'driver',
          'transport_provider',
          'support_operator',
          'admin',
          'super_admin'
        )
      ),
      account_status TEXT NOT NULL DEFAULT 'active' CHECK (
        account_status IN ('active', 'suspended', 'deactivated')
      ),
      phone_number TEXT NOT NULL UNIQUE CHECK (
        phone_number ~ '^[+][1-9][0-9]{7,14}$'
      ),
      phone_verified_at TIMESTAMPTZ,
      password_hash TEXT NOT NULL CHECK (
        password_hash LIKE 'scrypt$32768$8$1$%$%'
        AND char_length(password_hash) = 83
      ),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE farmer_profile (
      identity_id UUID PRIMARY KEY REFERENCES identity_user(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
      preferred_language TEXT NOT NULL DEFAULT 'en' CHECK (
        preferred_language IN ('en', 'ta')
      ),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE driver_profile (
      identity_id UUID PRIMARY KEY REFERENCES identity_user(id) ON DELETE CASCADE,
      display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        verification_status IN ('pending', 'in_review', 'verified', 'rejected')
      ),
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE provider_profile (
      identity_id UUID PRIMARY KEY REFERENCES identity_user(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL CHECK (char_length(business_name) BETWEEN 1 AND 120),
      verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
        verification_status IN ('pending', 'in_review', 'verified', 'rejected')
      ),
      reviewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE identity_session (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      identity_id UUID NOT NULL REFERENCES identity_user(id) ON DELETE CASCADE,
      access_token_hash TEXT NOT NULL UNIQUE CHECK (
        access_token_hash ~ '^[a-f0-9]{64}$'
      ),
      refresh_token_hash TEXT NOT NULL UNIQUE CHECK (
        refresh_token_hash ~ '^[a-f0-9]{64}$'
      ),
      access_token_expires_at TIMESTAMPTZ NOT NULL,
      refresh_token_expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CHECK (access_token_expires_at < refresh_token_expires_at)
    );
    CREATE INDEX identity_session_user_idx ON identity_session(identity_id);
    CREATE INDEX identity_session_expiry_idx
      ON identity_session(refresh_token_expires_at);

    CREATE TABLE identity_audit_event (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      actor_id UUID REFERENCES identity_user(id) ON DELETE SET NULL,
      subject_id UUID NOT NULL,
      action TEXT NOT NULL CHECK (
        action IN (
          'identity_account_registered',
          'initial_admin_bootstrapped',
          'driver_verification_reviewed',
          'transport_provider_verification_reviewed'
        )
      ),
      metadata JSONB NOT NULL DEFAULT '{}'::jsonb CHECK (
        jsonb_typeof(metadata) = 'object'
      ),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX identity_audit_subject_idx
      ON identity_audit_event(subject_id, created_at DESC);
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    DROP TABLE IF EXISTS identity_audit_event;
    DROP TABLE IF EXISTS identity_session;
    DROP TABLE IF EXISTS provider_profile;
    DROP TABLE IF EXISTS driver_profile;
    DROP TABLE IF EXISTS farmer_profile;
    DROP TABLE IF EXISTS identity_user;
  `);
};
