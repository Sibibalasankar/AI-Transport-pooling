import type { PhoneVerificationPort } from './phone-verification.port';

export class PhoneVerificationService {
  constructor(private readonly verification: PhoneVerificationPort) {}

  requestChallenge(phoneNumber: string): Promise<void> {
    return this.verification.sendChallenge(phoneNumber);
  }

  async confirmChallenge(
    phoneNumber: string,
    code: string,
  ): Promise<{ status: 'challenge_confirmed' | 'challenge_rejected' }> {
    const confirmed = await this.verification.verifyChallenge(
      phoneNumber,
      code,
    );
    return {
      status: confirmed ? 'challenge_confirmed' : 'challenge_rejected',
    };
  }
}
