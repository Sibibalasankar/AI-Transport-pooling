import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  Booking,
  Farmer,
  Journey,
  LoadRequest,
  TrackingUpdate,
  User,
  Vehicle,
} from '../../../src/models';
import { colors } from '@/src/theme';

interface BootstrapData {
  currentFarmer: Farmer;
  users: User[];
  loadRequests: LoadRequest[];
  journeys: Journey[];
  bookings: Booking[];
  vehicles: Vehicle[];
  trackingUpdates: TrackingUpdate[];
}

interface FieldfareDataContextValue {
  data: BootstrapData;
  updateProfile: (
    profile: Pick<Farmer, 'name' | 'farmName' | 'phone' | 'homeRegion'>,
  ) => Promise<void>;
  createBooking: (journeyId: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const FieldfareDataContext = createContext<FieldfareDataContextValue | null>(null);
const apiBaseUrl = (process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001/api').replace(
  /\/$/,
  '',
);

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...options?.headers,
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as
      | { error?: string }
      | null;
    throw new Error(body?.error ?? `Request failed (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export function FieldfareDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BootstrapData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  async function refresh(): Promise<void> {
    setLoading(true);
    setError('');
    try {
      setData(await request<BootstrapData>('/bootstrap'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load Fieldfare data.');
      throw reason;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void refresh().catch(() => undefined);
  }, []);

  async function createBooking(journeyId: string): Promise<void> {
    await request<Booking>('/bookings', {
      method: 'POST',
      body: JSON.stringify({ journeyId }),
    });
    await refresh();
  }

  async function updateProfile(
    profile: Pick<Farmer, 'name' | 'farmName' | 'phone' | 'homeRegion'>,
  ): Promise<void> {
    await request<Farmer>('/profile', {
      method: 'PATCH',
      body: JSON.stringify(profile),
    });
    await refresh();
  }

  if (!data) {
    return (
      <View style={styles.state}>
        {loading ? <ActivityIndicator color={colors.green} size="large" /> : null}
        <Text style={styles.title}>
          {loading ? 'Connecting to Fieldfare' : 'Could not connect'}
        </Text>
        <Text style={styles.message}>
          {loading ? 'Loading saved transport and account data.' : error}
        </Text>
        {!loading ? (
          <Pressable onPress={() => void refresh()} style={styles.retry}>
            <Text style={styles.retryText}>Try again</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <FieldfareDataContext.Provider
      value={{ data, updateProfile, createBooking, refresh }}
    >
      {children}
    </FieldfareDataContext.Provider>
  );
}

export function useFieldfareData(): FieldfareDataContextValue {
  const value = useContext(FieldfareDataContext);
  if (!value) {
    throw new Error('useFieldfareData must be used inside FieldfareDataProvider.');
  }
  return value;
}

const styles = StyleSheet.create({
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    backgroundColor: colors.background,
  },
  title: {
    marginTop: 16,
    color: colors.ink,
    fontSize: 20,
    fontWeight: '800',
  },
  message: {
    marginTop: 8,
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retry: {
    marginTop: 18,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: colors.pale,
    borderRadius: 10,
  },
  retryText: {
    color: colors.green,
    fontWeight: '700',
  },
});
