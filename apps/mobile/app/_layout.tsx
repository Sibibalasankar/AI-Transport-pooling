import { Stack } from 'expo-router';
import { IdentitySessionProvider } from '../src/features/identity/providers/session-provider';

export default function RootLayout() {
  return (
    <IdentitySessionProvider>
      <Stack screenOptions={{ title: 'Farmer Transport Pooling' }} />
    </IdentitySessionProvider>
  );
}
