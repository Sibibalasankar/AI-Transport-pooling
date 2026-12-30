import {
  HealthResponseSchema,
  type HealthResponse,
} from '@farmer-pooling/contracts';

export async function getHealth(apiBaseUrl: string): Promise<HealthResponse> {
  const baseUrl = new URL(apiBaseUrl);
  if (baseUrl.protocol !== 'http:' && baseUrl.protocol !== 'https:') {
    throw new Error('API base URL must use HTTP or HTTPS');
  }
  if (baseUrl.username || baseUrl.password) {
    throw new Error('API base URL must not contain credentials');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5_000);

  try {
    const response = await fetch(new URL('/api/v1/health', baseUrl), {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`API health check failed with HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    return HealthResponseSchema.parse(payload);
  } finally {
    clearTimeout(timeout);
  }
}
