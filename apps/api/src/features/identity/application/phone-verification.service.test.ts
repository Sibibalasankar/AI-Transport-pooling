import { beforeEach, describe, expect, it } from 'vitest';
import type { PhoneVerificationPort } from './phone-verification.port';
import { PhoneVerificationService } from './phone-verification.service';

class TestOnlyPhoneVerificationAdapter implements PhoneVerificationPort {
  private readonly pendingPhones = new Set<string>();
  private readonly code = '246810';

  async sendChallenge(phoneNumber: string): Promise<void> {
    this.pendingPhones.add(phoneNumber);
  }

  async verifyChallenge(phoneNumber: string, code: string): Promise<boolean> {
    if (code !== this.code || !this.pendingPhones.has(phoneNumber)) {
      return false;
    }
    this.pendingPhones.delete(phoneNumber);
    return true;
  }
}

describe('PhoneVerificationService with its test-only adapter', () => {
  let service: PhoneVerificationService;

  beforeEach(() => {
    service = new PhoneVerificationService(
      new TestOnlyPhoneVerificationAdapter(),
    );
  });

  it('confirms an issued test challenge without asserting phone ownership', async () => {
    await service.requestChallenge('+919876543210');

    await expect(
      service.confirmChallenge('+919876543210', '246810'),
    ).resolves.toEqual({ status: 'challenge_confirmed' });
  });

  it('rejects a wrong code and does not consume the pending challenge', async () => {
    await service.requestChallenge('+919876543210');

    await expect(
      service.confirmChallenge('+919876543210', '000000'),
    ).resolves.toEqual({ status: 'challenge_rejected' });
    await expect(
      service.confirmChallenge('+919876543210', '246810'),
    ).resolves.toEqual({ status: 'challenge_confirmed' });
  });

  it('rejects reused codes and codes for a different phone number', async () => {
    await service.requestChallenge('+919876543210');

    await expect(
      service.confirmChallenge('+919876543211', '246810'),
    ).resolves.toEqual({ status: 'challenge_rejected' });
    await expect(
      service.confirmChallenge('+919876543210', '246810'),
    ).resolves.toEqual({ status: 'challenge_confirmed' });
    await expect(
      service.confirmChallenge('+919876543210', '246810'),
    ).resolves.toEqual({ status: 'challenge_rejected' });
  });
});
