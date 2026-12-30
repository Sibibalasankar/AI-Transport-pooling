import { describe, expect, it } from 'vitest';
import {
  canManageAccountStatus,
  canTransitionAccountStatus,
} from './account-status-policy';

describe('account status policy', () => {
  it('lets admins manage non-admin accounts, but not other admins', () => {
    expect(canManageAccountStatus('admin', 'farmer')).toBe(true);
    expect(canManageAccountStatus('super_admin', 'support_operator')).toBe(
      true,
    );
    expect(canManageAccountStatus('admin', 'admin')).toBe(false);
    expect(canManageAccountStatus('super_admin', 'super_admin')).toBe(false);
    expect(canManageAccountStatus('driver', 'farmer')).toBe(false);
  });

  it.each([
    ['active', 'suspended', true],
    ['active', 'deactivated', true],
    ['suspended', 'active', true],
    ['suspended', 'deactivated', true],
    ['deactivated', 'active', true],
    ['deactivated', 'suspended', false],
    ['active', 'active', false],
  ] as const)(
    'allows account transition %s -> %s: %s',
    (current, next, expected) => {
      expect(canTransitionAccountStatus(current, next)).toBe(expected);
    },
  );
});
