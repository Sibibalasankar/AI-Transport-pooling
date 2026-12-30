import {
  ApiRequestError,
  getMySessions,
  revokeMySession,
} from '@farmer-pooling/api-client';
import {
  apiErrorResponse,
  clearSessionCookies,
  getApiBaseUrl,
  getWebSessionAccessToken,
  jsonResponse,
} from '@/features/identity/server/session';
import { IdentitySessionSummarySchema } from '@farmer-pooling/contracts';

export const runtime = 'nodejs';

export async function DELETE(
  _request: Request,
  context: RouteContext<'/api/identity/sessions/[sessionId]'>,
): Promise<Response> {
  const { sessionId } = await context.params;
  const validatedId =
    IdentitySessionSummarySchema.shape.id.safeParse(sessionId);
  if (!validatedId.success) {
    return jsonResponse({ message: 'Invalid session identifier.' }, 400);
  }

  const session = await getWebSessionAccessToken();
  if ('response' in session) return session.response;

  try {
    const apiBaseUrl = getApiBaseUrl();
    const { sessions } = await getMySessions(apiBaseUrl, session.accessToken);
    const revokesCurrentSession = sessions.some(
      (item) => item.id === validatedId.data && item.isCurrent,
    );
    const result = await revokeMySession(
      apiBaseUrl,
      session.accessToken,
      validatedId.data,
    );
    if (revokesCurrentSession) {
      await clearSessionCookies();
    }
    return jsonResponse(result);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      await clearSessionCookies();
    }
    return apiErrorResponse(error);
  }
}
