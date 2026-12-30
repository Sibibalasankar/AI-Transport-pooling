import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getMySessions,
  loginIdentity,
  registerIdentity,
  revokeMySession,
  revokeMySessions,
} from './identity-api.js';

describe('identity API client', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('sends registration through the versioned API without account details in the response', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ status: 'accepted' }), { status: 202 }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      registerIdentity('http://127.0.0.1:3001', {
        role: 'farmer',
        phoneNumber: '+919876543210',
        password: 'a secure passphrase 123',
        displayName: 'Kumar',
      }),
    ).resolves.toEqual({ status: 'accepted' });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('http://127.0.0.1:3001/api/v1/identity/auth/register'),
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('validates the token response before returning it to the caller', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          accessToken: 'A'.repeat(43),
          refreshToken: 'B'.repeat(43),
          tokenType: 'Bearer',
          accessTokenExpiresIn: 900,
          refreshTokenExpiresIn: 2_592_000,
          identity: {
            id: '39b21952-347c-4c12-8812-42990cdcf405',
            role: 'farmer',
            accountStatus: 'active',
            phoneNumber: '+919876543210',
            phoneVerified: false,
          },
        }),
        { headers: { 'Content-Type': 'application/json' } },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await loginIdentity('http://127.0.0.1:3001', {
      phoneNumber: '+919876543210',
      password: 'a secure passphrase 123',
    });

    expect(result.tokenType).toBe('Bearer');
    expect(result.identity.phoneVerified).toBe(false);
  });

  it('rejects malformed token responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ accessToken: 'not-a-token' }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(
      loginIdentity('http://127.0.0.1:3001', {
        phoneNumber: '+919876543210',
        password: 'a secure passphrase 123',
      }),
    ).rejects.toThrow();
  });

  it('preserves the HTTP status for authentication and retry handling', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response(null, { status: 401 })),
    );

    await expect(
      loginIdentity('http://127.0.0.1:3001', {
        phoneNumber: '+919876543210',
        password: 'a secure passphrase 123',
      }),
    ).rejects.toMatchObject({ status: 401, name: 'ApiRequestError' });
  });

  it('uses the authenticated session endpoints and validates their responses', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            sessions: [
              {
                id: '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
                createdAt: '2026-12-29T10:00:00.000Z',
                expiresAt: '2027-01-28T10:00:00.000Z',
                isCurrent: true,
              },
            ],
          }),
          { headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'revoked' }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ status: 'revoked', revokedCount: 2 }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    vi.stubGlobal('fetch', fetchMock);

    await expect(
      getMySessions('http://127.0.0.1:3001', 'A'.repeat(43)),
    ).resolves.toMatchObject({ sessions: [{ isCurrent: true }] });
    await expect(
      revokeMySession(
        'http://127.0.0.1:3001',
        'A'.repeat(43),
        '4a59bd7a-74f9-41b6-915a-2dde2754f24c',
      ),
    ).resolves.toEqual({ status: 'revoked' });
    await expect(
      revokeMySessions('http://127.0.0.1:3001', 'A'.repeat(43)),
    ).resolves.toEqual({ status: 'revoked', revokedCount: 2 });
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      new URL(
        'http://127.0.0.1:3001/api/v1/identity/sessions/4a59bd7a-74f9-41b6-915a-2dde2754f24c',
      ),
      expect.objectContaining({
        method: 'DELETE',
        headers: expect.objectContaining({
          Authorization: `Bearer ${'A'.repeat(43)}`,
        }),
      }),
    );
  });
});
