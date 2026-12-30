import { ConflictException, Inject, Injectable } from '@nestjs/common';
import type {
  AuthenticatedIdentity,
  ProfileResponse,
  ProfileUpdateRequest,
} from '@farmer-pooling/contracts';
import {
  IDENTITY_REPOSITORY,
  type IdentityRepository,
} from './identity-repository.port';

@Injectable()
export class ProfileService {
  constructor(
    @Inject(IDENTITY_REPOSITORY)
    private readonly repository: IdentityRepository,
  ) {}

  async get(identity: AuthenticatedIdentity): Promise<ProfileResponse> {
    const profile = await this.repository.getProfile(identity.id);
    if (!profile) {
      throw new Error('Identity profile is missing');
    }
    return profile;
  }

  async update(
    identity: AuthenticatedIdentity,
    input: ProfileUpdateRequest,
  ): Promise<ProfileResponse> {
    if (identity.role !== input.role) {
      throw new ConflictException(
        'Profile type cannot be changed after registration',
      );
    }

    const profile = await this.repository.updateProfile(identity.id, input);
    if (!profile) {
      throw new Error('Identity profile is missing');
    }
    return profile;
  }
}
