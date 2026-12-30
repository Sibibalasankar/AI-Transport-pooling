import { cookies } from 'next/headers';
import {
  ApiRequestError,
  getMyProfile,
  loginIdentity,
  logoutIdentity,
  refreshIdentity,
} from '@farmer-pooling/api-client';
import { LoginRequestSchema, type TokenPair } from '@farmer-pooling/contracts';

const isProduction = process.env.NODE_ENV === 'production';
const accessCookieName = isProduction
  ? '__Host-farmer-pooling-access'
  : 'farmer-pooling-access';
const refreshCookieName = isProduction
  ? '__Host-farmer-pooling-refresh'
  : 'farmer-pooling-refresh';

const cookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  path: '/',
  priority: 'high' as const,
};

export function getApiBaseUrl(): string {
  const apiBaseUrl = process.env.API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error('API_BASE_URL is required for web identity sessions.');
  }
  return apiBaseUrl;
}

export function jsonResponse(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export function apiErrorResponse(
  error: unknown,
  unauthorizedMessage = 'Sign-in required.',
): Response {
  if (error instanceof ApiRequestError && error.status === 401) {
    return jsonResponse({ message: unauthorizedMessage }, 401);
  }
  if (error instanceof ApiRequestError && error.status === 429) {
    return jsonResponse(
      { message: 'Too many attempts. Try again later.' },
      429,
    );
  }
  if (error instanceof ApiRequestError && error.status === 404) {
    return jsonResponse(
      { message: 'The requested session was not found.' },
      404,
    );
  }
  return jsonResponse(
    { message: 'The identity service is temporarily unavailable.' },
    502,
  );
}

async function setSessionCookies(tokens: TokenPair): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(accessCookieName, tokens.accessToken, {
    ...cookieOptions,
    maxAge: tokens.accessTokenExpiresIn,
  });
  cookieStore.set(refreshCookieName, tokens.refreshToken, {
    ...cookieOptions,
    maxAge: tokens.refreshTokenExpiresIn,
  });
}

export async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(accessCookieName, '', { ...cookieOptions, maxAge: 0 });
  cookieStore.set(refreshCookieName, '', { ...cookieOptions, maxAge: 0 });
}

export async function getWebSessionAccessToken(): Promise<
  { accessToken: string } | { response: Response }
> {
  const sessionResponse = await readSession();
  if (!sessionResponse.ok) {
    return { response: sessionResponse };
  }

  const accessToken = (await cookies()).get(accessCookieName)?.value;
  if (!accessToken) {
    await clearSessionCookies();
    return { response: jsonResponse({ message: 'Sign-in required.' }, 401) };
  }
  return { accessToken };
}

export async function signIn(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ message: 'Invalid sign-in request.' }, 400);
  }

  const input = LoginRequestSchema.safeParse(body);
  if (!input.success) {
    return jsonResponse(
      { message: 'Enter a valid phone number and password.' },
      400,
    );
  }

  let tokens: TokenPair;
  try {
    tokens = await loginIdentity(getApiBaseUrl(), input.data);
  } catch (error) {
    return apiErrorResponse(
      error,
      'Phone number or password was not accepted.',
    );
  }

  try {
    const profile = await getMyProfile(getApiBaseUrl(), tokens.accessToken);
    await setSessionCookies(tokens);
    return jsonResponse(profile);
  } catch (error) {
    try {
      await logoutIdentity(getApiBaseUrl(), tokens.accessToken);
    } catch (revokeError) {
      return apiErrorResponse(revokeError);
    }
    return apiErrorResponse(error);
  }
}

export async function readSession(): Promise<Response> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(accessCookieName)?.value;
  const refreshToken = cookieStore.get(refreshCookieName)?.value;
  if (!accessToken && !refreshToken) {
    return jsonResponse({ message: 'Sign-in required.' }, 401);
  }

  if (accessToken) {
    try {
      return jsonResponse(await getMyProfile(getApiBaseUrl(), accessToken));
    } catch (error) {
      if (!(error instanceof ApiRequestError) || error.status !== 401) {
        return apiErrorResponse(error);
      }
    }
  }

  if (!refreshToken) {
    await clearSessionCookies();
    return jsonResponse({ message: 'Sign-in required.' }, 401);
  }

  let tokens: TokenPair;
  try {
    tokens = await refreshIdentity(getApiBaseUrl(), refreshToken);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      await clearSessionCookies();
      return jsonResponse({ message: 'Sign-in required.' }, 401);
    }
    return apiErrorResponse(error);
  }

  try {
    const profile = await getMyProfile(getApiBaseUrl(), tokens.accessToken);
    await setSessionCookies(tokens);
    return jsonResponse(profile);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      await clearSessionCookies();
      return jsonResponse({ message: 'Sign-in required.' }, 401);
    }
    return apiErrorResponse(error);
  }
}

export async function signOut(): Promise<Response> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(accessCookieName)?.value;
  const refreshToken = cookieStore.get(refreshCookieName)?.value;

  try {
    let tokenToRevoke = accessToken;
    if (refreshToken) {
      try {
        tokenToRevoke = (await refreshIdentity(getApiBaseUrl(), refreshToken))
          .accessToken;
      } catch (error) {
        if (!(error instanceof ApiRequestError) || error.status !== 401) {
          await clearSessionCookies();
          return apiErrorResponse(error);
        }
      }
    }

    if (tokenToRevoke) {
      try {
        await logoutIdentity(getApiBaseUrl(), tokenToRevoke);
      } catch (error) {
        if (!(error instanceof ApiRequestError) || error.status !== 401) {
          await clearSessionCookies();
          return apiErrorResponse(error);
        }
      }
    }
  } finally {
    await clearSessionCookies();
  }

  return jsonResponse({ status: 'ok' });
}
