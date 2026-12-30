import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthenticatedIdentity } from '@farmer-pooling/contracts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AccountStatusRepository } from './identity-repository.port';
import { AccountStatusService } from './account-status.service';

const admin: AuthenticatedIdentity = {
  id: '39b21952-347c-4c12-8812-42990cdcf405',
  role: 'admin',
  accountStatus: 'active',
  phoneNumber: '+919876543210',
  phoneVerified: false,
};

describe('AccountStatusService', () => {
  let repository: AccountStatusRepository;
  let service: AccountStatusService;

  beforeEach(() => {
    repository = {
      getAccountState: vi.fn<AccountStatusRepository['getAccountState']>(),
      updateAccountStatus:
        vi.fn<AccountStatusRepository['updateAccountStatus']>(),
    };
    service = new AccountStatusService(repository);
  });

  it('audits a valid account status change through the repository boundary', async () => {
    vi.mocked(repository.getAccountState).mockResolvedValue({
      role: 'farmer',
      accountStatus: 'active',
    });
    vi.mocked(repository.updateAccountStatus).mockResolvedValue({
      previousStatus: 'active',
      status: 'suspended',
    });

    await expect(
      service.update(
        admin,
        '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
        'suspended',
      ),
    ).resolves.toEqual({
      previousStatus: 'active',
      status: 'suspended',
    });
    expect(repository.updateAccountStatus).toHaveBeenCalledWith({
      actorId: admin.id,
      identityId: '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
      expectedStatus: 'active',
      status: 'suspended',
    });
  });

  it('does not allow managing an administrator account', async () => {
    vi.mocked(repository.getAccountState).mockResolvedValue({
      role: 'super_admin',
      accountStatus: 'active',
    });

    await expect(
      service.update(
        admin,
        '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
        'suspended',
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(repository.updateAccountStatus).not.toHaveBeenCalled();
  });

  it('reports missing accounts and invalid transitions explicitly', async () => {
    vi.mocked(repository.getAccountState).mockResolvedValue(null);
    await expect(
      service.update(
        admin,
        '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
        'suspended',
      ),
    ).rejects.toThrow(NotFoundException);

    vi.mocked(repository.getAccountState).mockResolvedValue({
      role: 'farmer',
      accountStatus: 'active',
    });
    await expect(
      service.update(admin, '4a59bd7a-74f9-41b6-915a-2dde2754f24c', 'active'),
    ).rejects.toThrow(BadRequestException);
    expect(repository.updateAccountStatus).not.toHaveBeenCalled();
  });

  it('returns a conflict when the account changes concurrently', async () => {
    vi.mocked(repository.getAccountState).mockResolvedValue({
      role: 'driver',
      accountStatus: 'active',
    });
    vi.mocked(repository.updateAccountStatus).mockResolvedValue(null);

    await expect(
      service.update(
        admin,
        '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
        'deactivated',
      ),
    ).rejects.toThrow(ConflictException);
  });
});
