'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  IdentitySessionsResponseSchema,
  ProfileResponseSchema,
  type IdentitySessionSummary,
  type ProfileResponse,
} from '@farmer-pooling/contracts';

type SessionState =
  | { status: 'loading' }
  | { status: 'signed-out'; message: string }
  | {
      status: 'signed-in';
      profile: ProfileResponse;
      sessions: IdentitySessionSummary[];
      sessionsMessage: string;
    };

async function requestSession(
  method: 'GET' | 'POST' | 'DELETE',
  body?: unknown,
): Promise<ProfileResponse | null> {
  const response = await fetch('/api/identity/session', {
    method,
    ...(body === undefined
      ? {}
      : {
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }),
    cache: 'no-store',
  });

  if (response.status === 401 && method === 'GET') {
    return null;
  }
  if (!response.ok) {
    const payload: unknown = await response.json();
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'message' in payload &&
      typeof payload.message === 'string'
        ? payload.message
        : 'The request could not be completed.';
    throw new Error(message);
  }

  if (method === 'DELETE') {
    return null;
  }
  return ProfileResponseSchema.parse(await response.json());
}

async function requestSessions(
  method: 'GET' | 'DELETE',
  sessionId?: string,
): Promise<IdentitySessionSummary[] | null> {
  const url = sessionId
    ? `/api/identity/sessions/${encodeURIComponent(sessionId)}`
    : '/api/identity/sessions';
  const response = await fetch(url, { method, cache: 'no-store' });
  if (!response.ok) {
    const payload: unknown = await response.json();
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'message' in payload &&
      typeof payload.message === 'string'
        ? payload.message
        : 'Session management could not be completed.';
    throw new Error(message);
  }
  if (method === 'DELETE') return null;
  return IdentitySessionsResponseSchema.parse(await response.json()).sessions;
}

export function IdentitySessionPanel() {
  const [session, setSession] = useState<SessionState>({ status: 'loading' });
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const profile = await requestSession('GET');
        if (!active) return;
        if (!profile) {
          setSession({ status: 'signed-out', message: '' });
          return;
        }
        setSession({
          status: 'signed-in',
          profile,
          sessions: [],
          sessionsMessage: '',
        });
        try {
          const sessions = (await requestSessions('GET')) ?? [];
          if (active) {
            setSession((current) =>
              current.status === 'signed-in'
                ? { ...current, sessions, sessionsMessage: '' }
                : current,
            );
          }
        } catch (error) {
          if (active) {
            setSession((current) =>
              current.status === 'signed-in'
                ? {
                    ...current,
                    sessionsMessage:
                      error instanceof Error
                        ? error.message
                        : 'Unable to load sessions.',
                  }
                : current,
            );
          }
        }
      } catch (error) {
        if (!active) return;
        setSession({
          status: 'signed-out',
          message:
            error instanceof Error
              ? error.message
              : 'Unable to restore the current session.',
        });
      }
    }

    void restoreSession();

    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setSession({ status: 'signed-out', message: '' });
    try {
      const profile = await requestSession('POST', { phoneNumber, password });
      if (!profile) {
        throw new Error('Sign-in did not return an account profile.');
      }
      setPassword('');
      setSession({
        status: 'signed-in',
        profile,
        sessions: [],
        sessionsMessage: '',
      });
      try {
        const sessions = (await requestSessions('GET')) ?? [];
        setSession((current) =>
          current.status === 'signed-in'
            ? { ...current, sessions, sessionsMessage: '' }
            : current,
        );
      } catch (error) {
        setSession((current) =>
          current.status === 'signed-in'
            ? {
                ...current,
                sessionsMessage:
                  error instanceof Error
                    ? error.message
                    : 'Unable to load sessions.',
              }
            : current,
        );
      }
    } catch (error) {
      setPassword('');
      setSession({
        status: 'signed-out',
        message:
          error instanceof Error
            ? error.message
            : 'Sign-in could not be completed.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut() {
    setBusy(true);
    try {
      await requestSession('DELETE');
      setSession({ status: 'signed-out', message: '' });
    } catch (error) {
      setSession({
        status: 'signed-out',
        message:
          error instanceof Error
            ? error.message
            : 'Sign-out could not be completed.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRefreshSessions() {
    setBusy(true);
    try {
      const sessions = (await requestSessions('GET')) ?? [];
      setSession((current) =>
        current.status === 'signed-in'
          ? { ...current, sessions, sessionsMessage: '' }
          : current,
      );
    } catch (error) {
      setSession((current) =>
        current.status === 'signed-in'
          ? {
              ...current,
              sessionsMessage:
                error instanceof Error
                  ? error.message
                  : 'Unable to load sessions.',
            }
          : current,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    if (session.status !== 'signed-in') return;
    const isCurrentSession = session.sessions.some(
      (item) => item.id === sessionId && item.isCurrent,
    );
    setBusy(true);
    try {
      await requestSessions('DELETE', sessionId);
      if (isCurrentSession) {
        setSession({
          status: 'signed-out',
          message: 'This session was revoked. Sign in again to continue.',
        });
      } else {
        const sessions = (await requestSessions('GET')) ?? [];
        setSession({
          ...session,
          sessions,
          sessionsMessage: '',
        });
      }
    } catch (error) {
      setSession({
        ...session,
        sessionsMessage:
          error instanceof Error
            ? error.message
            : 'Session revocation could not be completed.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRevokeAllSessions() {
    if (session.status !== 'signed-in') return;
    setBusy(true);
    try {
      await requestSessions('DELETE');
      setSession({
        status: 'signed-out',
        message: 'All sessions were revoked. Sign in again to continue.',
      });
    } catch (error) {
      setSession({
        ...session,
        sessionsMessage:
          error instanceof Error
            ? error.message
            : 'Session revocation could not be completed.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="account-card" aria-labelledby="identity-heading">
      <div className="account-heading">
        <p className="eyebrow">Account access</p>
        <h2 id="identity-heading">
          {session.status === 'signed-in' ? 'Welcome back' : 'Sign in'}
        </h2>
        <p>
          {session.status === 'signed-in'
            ? 'Review your account and active sessions.'
            : 'Use your registered phone number and password.'}
        </p>
      </div>
      {session.status === 'loading' ? (
        <div className="loading-state" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>Checking your account…</span>
        </div>
      ) : session.status === 'signed-in' ? (
        <div className="account-content">
          <div className="account-profile">
            <span className="profile-avatar" aria-hidden="true">
              {session.profile.role === 'transport_provider'
                ? 'P'
                : session.profile.role === 'super_admin'
                  ? 'S'
                  : session.profile.role.charAt(0).toUpperCase()}
            </span>
            <div className="profile-details">
              <strong>{session.profile.phoneNumber}</strong>
              <span>Signed in to your account</span>
            </div>
            <span className="role-pill">
              {session.profile.role.replaceAll('_', ' ')}
            </span>
          </div>
          <button
            className="secondary-button"
            type="button"
            onClick={() => void handleSignOut()}
            disabled={busy}
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
          <section
            className="session-section"
            aria-labelledby="sessions-heading"
          >
            <div className="section-title-row">
              <h3 id="sessions-heading">Active sessions</h3>
              <button
                className="quiet-button"
                type="button"
                onClick={() => void handleRefreshSessions()}
                disabled={busy}
              >
                Refresh
              </button>
            </div>
            {session.sessions.length === 0 ? (
              <p className="empty-sessions">
                No active sessions were returned.
              </p>
            ) : (
              <div className="session-list">
                {session.sessions.map((item) => (
                  <div className="session-item" key={item.id}>
                    <div className="session-item-main">
                      <p className="session-item-title">
                        {item.isCurrent ? (
                          <span className="session-current">This browser</span>
                        ) : (
                          'Other session'
                        )}
                      </p>
                      <p className="session-item-meta">
                        Signed in{' '}
                        <time dateTime={item.createdAt}>
                          {new Date(item.createdAt).toLocaleString()}
                        </time>
                        <br />
                        Expires{' '}
                        <time dateTime={item.expiresAt}>
                          {new Date(item.expiresAt).toLocaleString()}
                        </time>
                      </p>
                    </div>
                    <button
                      className="quiet-button"
                      type="button"
                      onClick={() => void handleRevokeSession(item.id)}
                      disabled={busy}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
            {session.sessionsMessage ? (
              <p className="alert-message" role="alert">
                {session.sessionsMessage}
              </p>
            ) : null}
            <div className="session-actions">
              <button
                className="quiet-button"
                type="button"
                onClick={() => void handleRevokeAllSessions()}
                disabled={busy}
              >
                Revoke all sessions
              </button>
            </div>
          </section>
        </div>
      ) : (
        <form
          className="signin-form"
          onSubmit={(event) => void handleSignIn(event)}
        >
          <label className="form-label" htmlFor="phone-number">
            Phone number
          </label>
          <input
            className="form-field"
            id="phone-number"
            name="phoneNumber"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            pattern="\+[1-9][0-9]{7,14}"
            required
            value={phoneNumber}
            onChange={(event) => setPhoneNumber(event.currentTarget.value)}
            placeholder="+919876543210"
          />
          <span className="field-hint">
            Include your country code, e.g. +91.
          </span>
          <label className="form-label" htmlFor="password">
            Password
          </label>
          <input
            className="form-field"
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            minLength={12}
            maxLength={128}
            required
            value={password}
            onChange={(event) => setPassword(event.currentTarget.value)}
          />
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </button>
          {session.message ? (
            <p className="alert-message" role="alert">
              {session.message}
            </p>
          ) : null}
        </form>
      )}
    </section>
  );
}
