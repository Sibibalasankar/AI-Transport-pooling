import { afterEach, describe, expect, it, vi } from 'vitest';
import { getHealth } from './get-health.js';

describe('getHealth', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests the versioned health endpoint and validates its response', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(getHealth('http://127.0.0.1:3001')).resolves.toEqual({
      status: 'ok',
    });
    expect(fetchMock).toHaveBeenCalledWith(
      new URL('http://127.0.0.1:3001/api/v1/health'),
      expect.objectContaining({
        headers: { Accept: 'application/json' },
      }),
    );
  });

  it('rejects invalid API base URL protocols', async () => {
    await expect(getHealth('file:///tmp/api')).rejects.toThrow(
      'API base URL must use HTTP or HTTPS',
    );
  });

  it('rejects credentials embedded in the API base URL', async () => {
    await expect(
      getHealth('https://user:password@example.com'),
    ).rejects.toThrow('API base URL must not contain credentials');
  });

  it('rejects an invalid health response shape', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ status: 'unknown' }), {
          headers: { 'Content-Type': 'application/json' },
        }),
      ),
    );

    await expect(getHealth('http://127.0.0.1:3001')).rejects.toThrow();
  });
});
