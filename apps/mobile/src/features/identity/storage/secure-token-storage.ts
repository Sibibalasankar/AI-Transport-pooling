import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { TokenPairSchema, type TokenPair } from '@farmer-pooling/contracts';

const TOKEN_STORAGE_KEY = 'farmer-pooling.identity.tokens';

export function assertNativeSecureStorage(): void {
  if (Platform.OS === 'web') {
    throw new Error('Secure sign-in is available in the iOS and Android apps.');
  }
}

export async function readStoredTokens(): Promise<TokenPair | null> {
  assertNativeSecureStorage();
  const stored = await SecureStore.getItemAsync(TOKEN_STORAGE_KEY);
  if (stored === null) return null;

  let value: unknown;
  try {
    value = JSON.parse(stored);
  } catch {
    throw new Error('Stored sign-in data is unreadable. Sign in again.');
  }

  const result = TokenPairSchema.safeParse(value);
  if (!result.success) {
    throw new Error('Stored sign-in data is invalid. Sign in again.');
  }
  return result.data;
}

export async function storeTokens(tokens: TokenPair): Promise<void> {
  assertNativeSecureStorage();
  await SecureStore.setItemAsync(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export async function clearStoredTokens(): Promise<void> {
  assertNativeSecureStorage();
  await SecureStore.deleteItemAsync(TOKEN_STORAGE_KEY);
}
