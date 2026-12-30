import { describe, expect, it } from 'vitest';
import { canTransitionVerification } from './verification-policy';

describe('verification status transitions', () => {
  it.each([
    ['pending', 'in_review', true],
    ['pending', 'verified', false],
    ['in_review', 'verified', true],
    ['in_review', 'rejected', true],
    ['verified', 'in_review', false],
    ['rejected', 'in_review', true],
  ] as const)('allows transition %s -> %s: %s', (current, next, expected) => {
    expect(canTransitionVerification(current, next)).toBe(expected);
  });
});
