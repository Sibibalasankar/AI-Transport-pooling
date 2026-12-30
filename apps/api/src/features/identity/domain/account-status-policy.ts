import type { AccountStatus, IdentityRole } from '@farmer-pooling/contracts';

const manageableRoles: readonly IdentityRole[] = [
  'farmer',
  'driver',
  'transport_provider',
  'support_operator',
];

const allowedTransitions: Readonly<
  Record<AccountStatus, readonly AccountStatus[]>
> = {
  active: ['suspended', 'deactivated'],
  suspended: ['active', 'deactivated'],
  deactivated: ['active'],
};

export function canManageAccountStatus(
  actorRole: IdentityRole,
  targetRole: IdentityRole,
): boolean {
  return (
    (actorRole === 'admin' || actorRole === 'super_admin') &&
    manageableRoles.includes(targetRole)
  );
}

export function canTransitionAccountStatus(
  current: AccountStatus,
  next: AccountStatus,
): boolean {
  return allowedTransitions[current].includes(next);
}
