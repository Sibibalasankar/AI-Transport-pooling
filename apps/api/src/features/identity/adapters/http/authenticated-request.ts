import type { AuthenticatedIdentity } from '@farmer-pooling/contracts';

export interface AuthenticatedRequest {
  headers: {
    authorization?: string;
  };
  identity: AuthenticatedIdentity;
  accessToken: string;
}
