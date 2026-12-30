'use client';

import { useState } from 'react';
import { getHealth } from '@farmer-pooling/api-client';

type CheckState = 'idle' | 'checking' | 'available' | 'unavailable';

export function BackendStatus() {
  const [state, setState] = useState<CheckState>('idle');
  const [message, setMessage] = useState(
    'Backend status has not been checked.',
  );

  async function checkBackend(): Promise<void> {
    setState('checking');
    setMessage('Checking backend…');

    try {
      const baseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
      if (!baseUrl) {
        throw new Error('NEXT_PUBLIC_API_BASE_URL is not configured.');
      }

      await getHealth(baseUrl);
      setState('available');
      setMessage('Backend is available.');
    } catch (error) {
      setState('unavailable');
      setMessage(
        error instanceof Error ? error.message : 'Backend health check failed.',
      );
    }
  }

  return (
    <section className="backend-section" aria-labelledby="backend-heading">
      <h2 id="backend-heading">Backend connection</h2>
      <button
        type="button"
        onClick={() => void checkBackend()}
        disabled={state === 'checking'}
      >
        {state === 'checking' ? 'Checking…' : 'Check backend'}
      </button>
      <p role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
