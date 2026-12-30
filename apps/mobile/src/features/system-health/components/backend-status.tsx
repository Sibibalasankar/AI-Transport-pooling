import { useState } from 'react';
import { Button, StyleSheet, Text, View } from 'react-native';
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
      const baseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
      if (!baseUrl) {
        throw new Error('EXPO_PUBLIC_API_BASE_URL is not configured.');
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
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.heading}>
        Farmer Transport Pooling
      </Text>
      <Text>Project foundation</Text>
      <Button
        title={state === 'checking' ? 'Checking…' : 'Check backend'}
        onPress={() => void checkBackend()}
        disabled={state === 'checking'}
      />
      <Text accessibilityLiveRegion="polite">{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    gap: 16,
    padding: 24,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
  },
});
