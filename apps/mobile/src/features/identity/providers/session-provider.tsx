import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiRequestError,
  getMyProfile,
  loginIdentity,
  getMySessions,
  logoutIdentity,
  revokeMySession,
  revokeMySessions,
  refreshIdentity,
} from '@farmer-pooling/api-client';
import {
  LoginRequestSchema,
  type IdentitySessionSummary,
  type LoginRequest,
  type ProfileResponse,
  type TokenPair,
} from '@farmer-pooling/contracts';
import {
  assertNativeSecureStorage,
  clearStoredTokens,
  readStoredTokens,
  storeTokens,
} from '../storage/secure-token-storage';

type SessionState =
  | { status: 'loading'; message: string }
  | { status: 'signed-out'; message: string }
  | {
      status: 'signed-in';
      profile: ProfileResponse;
      sessions: IdentitySessionSummary[];
      sessionsMessage: string;
    }
  | { status: 'error'; message: string };

interface SessionContextValue {
  state: SessionState;
  signIn(input: LoginRequest): Promise<void>;
  signOut(): Promise<void>;
  restore(): Promise<void>;
  refreshSessions(): Promise<void>;
  revokeSession(sessionId: string): Promise<void>;
  revokeAllSessions(): Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

function getApiBaseUrl(): string {
  const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (!apiBaseUrl) {
    throw new Error('EXPO_PUBLIC_API_BASE_URL is not configured.');
  }
  return apiBaseUrl;
}

function isUnauthorized(error: unknown): error is ApiRequestError {
  return error instanceof ApiRequestError && error.status === 401;
}

function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.status === 401) {
    return 'Phone number or password was not accepted.';
  }
  if (error instanceof ApiRequestError && error.status === 429) {
    return 'Too many attempts. Try again later.';
  }
  return error instanceof Error
    ? error.message
    : 'The request could not be completed.';
}

async function loadProfileWithRefresh(
  apiBaseUrl: string,
  tokens: TokenPair,
): Promise<{ profile: ProfileResponse; tokens: TokenPair }> {
  try {
    const profile = await getMyProfile(apiBaseUrl, tokens.accessToken);
    return { profile, tokens };
  } catch (error) {
    if (!isUnauthorized(error)) throw error;
  }

  const refreshedTokens = await refreshIdentity(
    apiBaseUrl,
    tokens.refreshToken,
  );
  await storeTokens(refreshedTokens);
  const profile = await getMyProfile(apiBaseUrl, refreshedTokens.accessToken);
  return { profile, tokens: refreshedTokens };
}

export function IdentitySessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({
    status: 'loading',
    message: 'Restoring your sign-in…',
  });

  const refreshSessions = useCallback(async () => {
    try {
      const savedTokens = await readStoredTokens();
      if (!savedTokens) {
        setState({
          status: 'signed-out',
          message: 'Sign in to manage sessions.',
        });
        return;
      }
      const apiBaseUrl = getApiBaseUrl();
      const { tokens } = await loadProfileWithRefresh(apiBaseUrl, savedTokens);
      const { sessions } = await getMySessions(apiBaseUrl, tokens.accessToken);
      setState((current) =>
        current.status === 'signed-in'
          ? { ...current, sessions, sessionsMessage: '' }
          : current,
      );
    } catch (error) {
      if (isUnauthorized(error)) {
        try {
          await clearStoredTokens();
        } catch (storageError) {
          setState({ status: 'error', message: errorMessage(storageError) });
          return;
        }
        setState({
          status: 'signed-out',
          message: 'Your session expired. Sign in again.',
        });
        return;
      }
      setState((current) =>
        current.status === 'signed-in'
          ? { ...current, sessionsMessage: errorMessage(error) }
          : current,
      );
    }
  }, []);

  const restore = useCallback(async () => {
    setState({ status: 'loading', message: 'Restoring your sign-in…' });
    try {
      const tokens = await readStoredTokens();
      if (!tokens) {
        setState({ status: 'signed-out', message: '' });
        return;
      }

      const { profile } = await loadProfileWithRefresh(getApiBaseUrl(), tokens);
      setState({
        status: 'signed-in',
        profile,
        sessions: [],
        sessionsMessage: '',
      });
      await refreshSessions();
    } catch (error) {
      if (isUnauthorized(error)) {
        try {
          await clearStoredTokens();
        } catch (storageError) {
          setState({ status: 'error', message: errorMessage(storageError) });
          return;
        }
        setState({
          status: 'signed-out',
          message: 'Your session expired. Sign in again.',
        });
        return;
      }
      setState({ status: 'error', message: errorMessage(error) });
    }
  }, [refreshSessions]);

  useEffect(() => {
    void restore();
  }, [restore]);

  const signIn = useCallback(
    async (input: LoginRequest) => {
      setState({ status: 'loading', message: 'Signing in…' });
      let tokens: TokenPair | undefined;
      try {
        const credentials = LoginRequestSchema.parse(input);
        assertNativeSecureStorage();
        const apiBaseUrl = getApiBaseUrl();
        tokens = await loginIdentity(apiBaseUrl, credentials);
        try {
          await storeTokens(tokens);
        } catch (storageError) {
          try {
            await logoutIdentity(apiBaseUrl, tokens.accessToken);
          } catch {
            throw new Error(
              'Secure credential storage failed and server revocation could not be confirmed.',
            );
          }
          throw storageError;
        }
        const profile = await getMyProfile(apiBaseUrl, tokens.accessToken);
        setState({
          status: 'signed-in',
          profile,
          sessions: [],
          sessionsMessage: '',
        });
        await refreshSessions();
      } catch (error) {
        if (tokens && isUnauthorized(error)) {
          await clearStoredTokens();
        }
        setState({
          status: tokens && !isUnauthorized(error) ? 'error' : 'signed-out',
          message: errorMessage(error),
        });
      }
    },
    [refreshSessions],
  );

  const revokeSession = useCallback(
    async (sessionId: string) => {
      try {
        const savedTokens = await readStoredTokens();
        if (!savedTokens) {
          throw new Error('Sign in to manage sessions.');
        }
        const apiBaseUrl = getApiBaseUrl();
        const { tokens } = await loadProfileWithRefresh(
          apiBaseUrl,
          savedTokens,
        );
        await revokeMySession(apiBaseUrl, tokens.accessToken, sessionId);

        const revokesCurrentSession =
          state.status === 'signed-in' &&
          state.sessions.some(
            (session) => session.id === sessionId && session.isCurrent,
          );
        if (revokesCurrentSession) {
          await clearStoredTokens();
          setState({
            status: 'signed-out',
            message: 'This session was revoked. Sign in again to continue.',
          });
          return;
        }
        await refreshSessions();
      } catch (error) {
        setState((current) =>
          current.status === 'signed-in'
            ? { ...current, sessionsMessage: errorMessage(error) }
            : { status: 'error', message: errorMessage(error) },
        );
      }
    },
    [refreshSessions, state],
  );

  const revokeAllSessions = useCallback(async () => {
    try {
      const savedTokens = await readStoredTokens();
      if (!savedTokens) {
        throw new Error('Sign in to manage sessions.');
      }
      const apiBaseUrl = getApiBaseUrl();
      const { tokens } = await loadProfileWithRefresh(apiBaseUrl, savedTokens);
      await revokeMySessions(apiBaseUrl, tokens.accessToken);
      await clearStoredTokens();
      setState({
        status: 'signed-out',
        message: 'All sessions were revoked. Sign in again to continue.',
      });
    } catch (error) {
      setState((current) =>
        current.status === 'signed-in'
          ? { ...current, sessionsMessage: errorMessage(error) }
          : { status: 'error', message: errorMessage(error) },
      );
    }
  }, []);

  const signOut = useCallback(async () => {
    setState({ status: 'loading', message: 'Signing out…' });
    let signOutError: string | undefined;
    try {
      const tokens = await readStoredTokens();
      if (tokens) {
        const apiBaseUrl = getApiBaseUrl();
        try {
          await logoutIdentity(apiBaseUrl, tokens.accessToken);
        } catch (error) {
          if (!isUnauthorized(error)) throw error;

          let refreshedTokens: TokenPair | undefined;
          try {
            refreshedTokens = await refreshIdentity(
              apiBaseUrl,
              tokens.refreshToken,
            );
          } catch (refreshError) {
            if (!isUnauthorized(refreshError)) throw refreshError;
          }

          if (refreshedTokens) {
            await storeTokens(refreshedTokens);
            try {
              await logoutIdentity(apiBaseUrl, refreshedTokens.accessToken);
            } catch (revokeError) {
              if (!isUnauthorized(revokeError)) throw revokeError;
            }
          }
        }
      }
    } catch (error) {
      signOutError = errorMessage(error);
    }

    try {
      await clearStoredTokens();
    } catch (error) {
      setState({ status: 'error', message: errorMessage(error) });
      return;
    }

    setState({
      status: 'signed-out',
      message: signOutError
        ? `Signed out on this device, but server revocation could not be confirmed: ${signOutError}`
        : '',
    });
  }, []);

  const value = useMemo(
    () => ({
      state,
      signIn,
      signOut,
      restore,
      refreshSessions,
      revokeSession,
      revokeAllSessions,
    }),
    [
      refreshSessions,
      restore,
      revokeAllSessions,
      revokeSession,
      signIn,
      signOut,
      state,
    ],
  );
  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useIdentitySession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error(
      'useIdentitySession must be used within IdentitySessionProvider.',
    );
  }
  return context;
}
