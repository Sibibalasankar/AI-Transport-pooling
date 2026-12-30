import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import type { RegistrationRequest } from '@farmer-pooling/contracts';
import { z } from 'zod';
import {
  IDENTITY_REPOSITORY,
  type IdentityRepository,
  type NewIdentity,
} from '../../application/identity-repository.port';
import { hashPassword, verifyPassword } from '../../domain/password-hasher';

const DemoSeedEnvironmentSchema = z.object({
  NODE_ENV: z.literal('development').default('development'),
  DATABASE_URL: z
    .string()
    .url()
    .refine((value) =>
      ['postgres:', 'postgresql:'].includes(new URL(value).protocol),
    ),
  DEMO_SEED_PASSWORD: z.string().min(16).max(128),
  DEMO_SEED_CONFIRM: z.literal('CREATE_LOCAL_DEMO_USERS'),
});

type WithoutPassword<T> = T extends { password: string }
  ? Omit<T, 'password'>
  : never;
type DemoAccount = WithoutPassword<RegistrationRequest>;

const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: 'farmer',
    phoneNumber: '+12125550101',
    displayName: 'Local Demo Farmer',
  },
  {
    role: 'driver',
    phoneNumber: '+12125550102',
    displayName: 'Local Demo Driver',
  },
  {
    role: 'transport_provider',
    phoneNumber: '+12125550103',
    businessName: 'Local Demo Transport',
  },
];

type DemoSeedResult = {
  role: DemoAccount['role'];
  phoneNumber: string;
  status: 'created' | 'already-exists';
};

export function parseDemoSeedConfiguration(environment: NodeJS.ProcessEnv) {
  const parsed = DemoSeedEnvironmentSchema.safeParse(environment);
  if (!parsed.success) {
    throw new Error(
      'Demo seed configuration invalid. Set NODE_ENV=development, a loopback PostgreSQL URL, a 16+ character DEMO_SEED_PASSWORD, and DEMO_SEED_CONFIRM=CREATE_LOCAL_DEMO_USERS.',
    );
  }

  const databaseHost = new URL(parsed.data.DATABASE_URL).hostname.replace(
    /^\[|\]$/g,
    '',
  );
  if (!['localhost', '127.0.0.1', '::1'].includes(databaseHost)) {
    throw new Error('Demo seeding is allowed only for a loopback database.');
  }

  return parsed.data;
}

export async function seedDemoUsers(
  repository: Pick<IdentityRepository, 'create' | 'findCredentialByPhone'>,
  password: string,
): Promise<DemoSeedResult[]> {
  const existingUsers = await Promise.all(
    DEMO_ACCOUNTS.map((account) =>
      repository.findCredentialByPhone(account.phoneNumber),
    ),
  );

  for (const [index, account] of DEMO_ACCOUNTS.entries()) {
    const existing = existingUsers[index];
    if (
      existing &&
      (existing.identity.role !== account.role ||
        !(await verifyPassword(password, existing.passwordHash)))
    ) {
      throw new Error(
        `Demo account ${account.phoneNumber} already exists with different role or credentials; no accounts were changed.`,
      );
    }
  }

  const results: DemoSeedResult[] = [];
  for (const [index, account] of DEMO_ACCOUNTS.entries()) {
    const existing = existingUsers[index];
    if (existing) {
      results.push({
        role: account.role,
        phoneNumber: account.phoneNumber,
        status: 'already-exists',
      });
      continue;
    }

    const identity: NewIdentity = {
      id: randomUUID(),
      role: account.role,
      phoneNumber: account.phoneNumber,
      passwordHash: await hashPassword(password),
      ...('displayName' in account
        ? { displayName: account.displayName }
        : { businessName: account.businessName }),
    };
    await repository.create(identity);
    results.push({
      role: account.role,
      phoneNumber: account.phoneNumber,
      status: 'created',
    });
  }

  return results;
}

async function main(): Promise<void> {
  const configuration = parseDemoSeedConfiguration(process.env);
  const { AppModule } = await import('../../../../app.module');
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    const repository = app.get<IdentityRepository>(IDENTITY_REPOSITORY);
    const results = await seedDemoUsers(
      repository,
      configuration.DEMO_SEED_PASSWORD,
    );

    for (const result of results) {
      console.info(`${result.status}: ${result.role} ${result.phoneNumber}`);
    }
    console.info(
      'Use the password configured as DEMO_SEED_PASSWORD to sign in.',
    );
  } finally {
    await app.close();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    const message =
      error instanceof Error ? error.message : 'Demo account seeding failed.';
    console.error(message);
    process.exitCode = 1;
  });
}
