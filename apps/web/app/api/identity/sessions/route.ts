import { getMySessions, revokeMySessions } from '@farmer-pooling/api-client';
import {
  apiErrorResponse,
  clearSessionCookies,
  getApiBaseUrl,
  getWebSessionAccessToken,
  jsonResponse,
} from '@/features/identity/server/session';

export const runtime = 'nodejs';

export async function GET(): Promise<Response> {
  const session = await getWebSessionAccessToken();
  if ('response' in session) return session.response;

  try {
    return jsonResponse(
      await getMySessions(getApiBaseUrl(), session.accessToken),
    );
  } catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 401) {
      await clearSessionCookies();
    }
    return apiErrorResponse(error);
  }
}

export async function DELETE(): Promise<Response> {
  const session = await getWebSessionAccessToken();
  if ('response' in session) return session.response;

  try {
    const result = await revokeMySessions(getApiBaseUrl(), session.accessToken);
    await clearSessionCookies();
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof Error && 'status' in error && error.status === 401) {
      await clearSessionCookies();
    }
    return apiErrorResponse(error);
  }
}
