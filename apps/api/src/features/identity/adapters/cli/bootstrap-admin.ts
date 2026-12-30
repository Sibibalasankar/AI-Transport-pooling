import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { z } from 'zod';
import { hashPassword } from '../../domain/password-hasher';

const BootstrapInputSchema = z.object({
  DATABASE_URL: z.string().url(),
  ADMIN_INITIAL_PHONE: z.string().regex(/^\+[1-9]\d{7,14}$/),
  ADMIN_INITIAL_PASSWORD: z.string().min(16).max(128),
  ADMIN_BOOTSTRAP_CONFIRM: z.literal('CREATE_INITIAL_ADMIN'),
});

async function createInitialAdmin(): Promise<void> {
  const parsed = BootstrapInputSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(
      'Bootstrap configuration invalid. Set a PostgreSQL URL, E.164 admin phone, 16+ character password, and ADMIN_BOOTSTRAP_CONFIRM=CREATE_INITIAL_ADMIN.',
    );
  }

  const { DATABASE_URL, ADMIN_INITIAL_PHONE, ADMIN_INITIAL_PASSWORD } =
    parsed.data;
  const pool = new Pool({ connectionString: DATABASE_URL, max: 1 });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock($1)', [7_061_228]);

    const existingAdmin = await client.query(
      `SELECT 1
       FROM identity_user
       WHERE role IN ('admin', 'super_admin')
       LIMIT 1`,
    );
    if (existingAdmin.rowCount !== 0) {
      throw new Error(
        'An administrator already exists; initial bootstrap is disabled.',
      );
    }

    const identityId = randomUUID();
    const passwordHash = await hashPassword(ADMIN_INITIAL_PASSWORD);
    await client.query(
      `INSERT INTO identity_user (id, role, phone_number, password_hash)
       VALUES ($1, 'admin', $2, $3)`,
      [identityId, ADMIN_INITIAL_PHONE, passwordHash],
    );
    await client.query(
      `INSERT INTO identity_audit_event
         (actor_id, subject_id, action, metadata)
       VALUES (NULL, $1, 'initial_admin_bootstrapped',
               '{"method":"operator_cli"}'::jsonb)`,
      [identityId],
    );
    await client.query('COMMIT');
    console.info(
      'Initial administrator created. Remove bootstrap credentials.',
    );
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

void createInitialAdmin().catch((error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : 'Initial administrator bootstrap failed.';
  console.error(message);
  process.exitCode = 1;
});
