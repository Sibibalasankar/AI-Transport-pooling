import {
  LoginRequestSchema,
  LogoutResponseSchema,
  IdentitySessionsResponseSchema,
  ProfileResponseSchema,
  ProfileUpdateRequestSchema,
  RegistrationAcceptedSchema,
  RefreshSessionRequestSchema,
  RegistrationRequestSchema,
  TokenPairSchema,
  SessionRevokedResponseSchema,
  SessionsRevokedResponseSchema,
  VerificationReviewRequestSchema,
  VerificationReviewResponseSchema,
  type LoginRequest,
  type IdentitySessionsResponse,
  type RegistrationAccepted,
  type ProfileResponse,
  type ProfileUpdateRequest,
  type RegistrationRequest,
  type TokenPair,
  type VerificationStatus,
} from '@farmer-pooling/contracts';

interface ResponseSchema<Output> {
  parse(input: unknown): Output;
}

interface ApiRequest {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  accessToken?: string;
  body?: unknown;
}

export class ApiRequestError extends Error {
  constructor(readonly status: number) {
    super(`Request failed with HTTP ${status}`);
    this.name = 'ApiRequestError';
  }
}

async function request<Output>(
  apiBaseUrl: string,
  path: string,
  options: ApiRequest,
  responseSchema: ResponseSchema<Output>,
): Promise<Output> {
  const baseUrl = new URL(apiBaseUrl);
  if (!['http:', 'https:'].includes(baseUrl.protocol)) {
    throw new Error('API base URL must use HTTP or HTTPS');
  }
  if (baseUrl.username || baseUrl.password) {
    throw new Error('API base URL must not contain credentials');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10_000);
  try {
    const response = await fetch(new URL(`/api/v1${path}`, baseUrl), {
      method: options.method,
      headers: {
        Accept: 'application/json',
        ...(options.body === undefined
          ? {}
          : { 'Content-Type': 'application/json' }),
        ...(options.accessToken
          ? { Authorization: `Bearer ${options.accessToken}` }
          : {}),
      },
      ...(options.body === undefined
        ? {}
        : { body: JSON.stringify(options.body) }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new ApiRequestError(response.status);
    }

    const payload: unknown = await response.json();
    return responseSchema.parse(payload);
  } finally {
    clearTimeout(timeout);
  }
}

export function registerIdentity(
  apiBaseUrl: string,
  input: RegistrationRequest,
): Promise<RegistrationAccepted> {
  return request(
    apiBaseUrl,
    '/identity/auth/register',
    {
      method: 'POST',
      body: RegistrationRequestSchema.parse(input),
    },
    RegistrationAcceptedSchema,
  );
}

export function loginIdentity(
  apiBaseUrl: string,
  input: LoginRequest,
): Promise<TokenPair> {
  return request(
    apiBaseUrl,
    '/identity/auth/login',
    {
      method: 'POST',
      body: LoginRequestSchema.parse(input),
    },
    TokenPairSchema,
  );
}

export function refreshIdentity(
  apiBaseUrl: string,
  refreshToken: string,
): Promise<TokenPair> {
  return request(
    apiBaseUrl,
    '/identity/auth/refresh',
    {
      method: 'POST',
      body: RefreshSessionRequestSchema.parse({ refreshToken }),
    },
    TokenPairSchema,
  );
}

export function logoutIdentity(
  apiBaseUrl: string,
  accessToken: string,
): Promise<{ status: 'ok' }> {
  return request(
    apiBaseUrl,
    '/identity/auth/logout',
    { method: 'POST', accessToken },
    LogoutResponseSchema,
  );
}

export function getMySessions(
  apiBaseUrl: string,
  accessToken: string,
): Promise<IdentitySessionsResponse> {
  return request(
    apiBaseUrl,
    '/identity/sessions',
    { method: 'GET', accessToken },
    IdentitySessionsResponseSchema,
  );
}

export function revokeMySession(
  apiBaseUrl: string,
  accessToken: string,
  sessionId: string,
): Promise<{ status: 'revoked' }> {
  return request(
    apiBaseUrl,
    `/identity/sessions/${encodeURIComponent(sessionId)}`,
    { method: 'DELETE', accessToken },
    SessionRevokedResponseSchema,
  );
}

export function revokeMySessions(
  apiBaseUrl: string,
  accessToken: string,
): Promise<{ status: 'revoked'; revokedCount: number }> {
  return request(
    apiBaseUrl,
    '/identity/sessions',
    { method: 'DELETE', accessToken },
    SessionsRevokedResponseSchema,
  );
}

export function getMyProfile(
  apiBaseUrl: string,
  accessToken: string,
): Promise<ProfileResponse> {
  return request(
    apiBaseUrl,
    '/identity/profile',
    { method: 'GET', accessToken },
    ProfileResponseSchema,
  );
}

export function updateMyProfile(
  apiBaseUrl: string,
  accessToken: string,
  input: ProfileUpdateRequest,
): Promise<ProfileResponse> {
  return request(
    apiBaseUrl,
    '/identity/profile',
    {
      method: 'PATCH',
      accessToken,
      body: ProfileUpdateRequestSchema.parse(input),
    },
    ProfileResponseSchema,
  );
}

export function reviewIdentityVerification(
  apiBaseUrl: string,
  accessToken: string,
  role: 'driver' | 'transport_provider',
  profileId: string,
  status: VerificationStatus,
): Promise<{ previousStatus: VerificationStatus; status: VerificationStatus }> {
  return request(
    apiBaseUrl,
    `/identity/verification/${role}/${encodeURIComponent(profileId)}`,
    {
      method: 'PATCH',
      accessToken,
      body: VerificationReviewRequestSchema.parse({ status }),
    },
    VerificationReviewResponseSchema,
  );
}
