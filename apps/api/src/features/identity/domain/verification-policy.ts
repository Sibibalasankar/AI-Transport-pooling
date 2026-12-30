import type { VerificationStatus } from '@farmer-pooling/contracts';

const allowedTransitions: Readonly<
  Record<VerificationStatus, readonly VerificationStatus[]>
> = {
  pending: ['in_review', 'rejected'],
  in_review: ['verified', 'rejected'],
  verified: [],
  rejected: ['in_review'],
};

export function canTransitionVerification(
  current: VerificationStatus,
  next: VerificationStatus,
): boolean {
  return allowedTransitions[current].includes(next);
}
