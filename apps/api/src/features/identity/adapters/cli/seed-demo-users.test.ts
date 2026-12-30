import type {
  IdentityRepository,
  NewIdentity,
} from '../../application/identity-repository.port';
import { hashPassword, verifyPassword } from '../../domain/password-hasher';
import { describe, expect, it } from 'vitest';
import { parseDemoSeedConfiguration, seedDemoUsers } from './seed-demo-users';

function createInMemoryRepository() {
  const identities: NewIdentity[] = [];
  const repository: Pick<
    IdentityRepository,
    'create' | 'findCredentialByPhone'
  > = {
    async findCredentialByPhone(phoneNumber) {
      const identity = identities.find(
        (candidate) => candidate.phoneNumber === phoneNumber,
      );
      return identity
        ? {
            identity: {
              id: identity.id,
              role: identity.role,
              accountStatus: 'active',
              phoneNumber: identity.phoneNumber,
              phoneVerified: false,
            },
            passwordHash: identity.passwordHash,
          }
        : null;
    },
    async create(identity) {
      identities.push(identity);
      return {
        id: identity.id,
        role: identity.role,
        accountStatus: 'active',
        phoneNumber: identity.phoneNumber,
        phoneVerified: false,
      };
    },
  };

  return { identities, repository };
}

describe('demo identity seeding', () => {
  it('creates local public roles with hashed passwords and is idempotent', async () => {
    const { identities, repository } = createInMemoryRepository();
    const password = 'local-demo-password-2026';

    const firstRun = await seedDemoUsers(repository, password);
    const secondRun = await seedDemoUsers(repository, password);

    expect(firstRun.map(({ role, status }) => [role, status])).toEqual([
      ['farmer', 'created'],
      ['driver', 'created'],
      ['transport_provider', 'created'],
    ]);
    expect(secondRun.every(({ status }) => status === 'already-exists')).toBe(
      true,
    );
    expect(identities).toHaveLength(3);
    for (const identity of identities) {
      expect(identity.passwordHash).not.toBe(password);
      await expect(
        verifyPassword(password, identity.passwordHash),
      ).resolves.toBe(true);
    }
  });

  it('rejects non-development and non-loopback database configuration', () => {
    const baseConfiguration = {
      DATABASE_URL:
        'postgresql://pooling:local_dev_only@127.0.0.1:5432/farmer_pooling',
      DEMO_SEED_PASSWORD: 'local-demo-password-2026',
      DEMO_SEED_CONFIRM: 'CREATE_LOCAL_DEMO_USERS',
    };

    expect(() =>
      parseDemoSeedConfiguration({
        ...baseConfiguration,
        NODE_ENV: 'production',
      }),
    ).toThrow('Demo seed configuration invalid');
    expect(() =>
      parseDemoSeedConfiguration({
        ...baseConfiguration,
        DATABASE_URL:
          'postgresql://pooling:password@database.example/farmer_pooling',
      }),
    ).toThrow('loopback database');
  });

  it('does not modify accounts if a seeded phone has conflicting credentials', async () => {
    const { identities, repository } = createInMemoryRepository();
    await repository.create({
      id: 'existing-id',
      role: 'farmer',
      phoneNumber: '+12125550101',
      passwordHash: await hashPassword('a-different-local-password'),
      displayName: 'Existing Farmer',
    });

    await expect(
      seedDemoUsers(repository, 'local-demo-password-2026'),
    ).rejects.toThrow('already exists with different role or credentials');
    expect(identities).toHaveLength(1);
  });
});
