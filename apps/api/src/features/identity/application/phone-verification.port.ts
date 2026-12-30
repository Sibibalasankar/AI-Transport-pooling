export interface PhoneVerificationPort {
  sendChallenge(phoneNumber: string): Promise<void>;
  verifyChallenge(phoneNumber: string, code: string): Promise<boolean>;
}
