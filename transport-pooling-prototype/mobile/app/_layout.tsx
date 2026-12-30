import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { MobileLanguageProvider } from '@/src/i18n/LanguageContext';

export { ErrorBoundary } from 'expo-router';

export default function RootLayout() {
  return (
    <MobileLanguageProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: '#f7f8f2' },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="login" />
        <Stack.Screen name="(tabs)" />
      </Stack>
    </MobileLanguageProvider>
  );
}
