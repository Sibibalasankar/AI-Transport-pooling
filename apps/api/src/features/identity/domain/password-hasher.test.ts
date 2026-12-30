import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password-hasher';

describe('password hashing', () => {
  it('stores a salted scrypt hash and verifies the password', async () => {
    const encodedHash = await hashPassword('a secure passphrase 123');

    expect(encodedHash).toMatch(
      /^scrypt\$32768\$8\$1\$[A-Za-z0-9_-]{22}\$[A-Za-z0-9_-]{43}$/,
    );
    await expect(
      verifyPassword('a secure passphrase 123', encodedHash),
    ).resolves.toBe(true);
    await expect(
      verifyPassword('different password', encodedHash),
    ).resolves.toBe(false);
  });

  it('rejects malformed or unsupported password hashes', async () => {
    await expect(verifyPassword('any password', 'not-a-hash')).resolves.toBe(
      false,
    );
  });
});
