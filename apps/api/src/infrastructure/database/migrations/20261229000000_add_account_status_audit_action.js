exports.up = (pgm) => {
  pgm.sql(`
    ALTER TABLE identity_audit_event
      DROP CONSTRAINT identity_audit_event_action_check;

    ALTER TABLE identity_audit_event
      ADD CONSTRAINT identity_audit_event_action_check CHECK (
        action IN (
          'identity_account_registered',
          'initial_admin_bootstrapped',
          'driver_verification_reviewed',
          'transport_provider_verification_reviewed',
          'identity_account_status_changed'
        )
      );
  `);
};

exports.down = (pgm) => {
  pgm.sql(`
    ALTER TABLE identity_audit_event
      DROP CONSTRAINT identity_audit_event_action_check;

    ALTER TABLE identity_audit_event
      ADD CONSTRAINT identity_audit_event_action_check CHECK (
        action IN (
          'identity_account_registered',
          'initial_admin_bootstrapped',
          'driver_verification_reviewed',
          'transport_provider_verification_reviewed'
        )
      );
  `);
};
