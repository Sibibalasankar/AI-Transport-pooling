import Constants from 'expo-constants';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  AiChatMessage,
  AppNotification,
  Booking,
  BookingStatus,
  DashboardAnalytics,
  DirectMessage,
  Farmer,
  Journey,
  JourneyStatus,
  LoadRequest,
  LoadStatus,
  TrackingUpdate,
  User,
  Vehicle,
} from '../../../src/models';
import { colors } from '@/src/theme';

export type WorkspaceRole = 'farmer' | 'driver';
type NewLoad = Omit<LoadRequest, 'id' | 'farmerId' | 'status'>;
type NewVehicle = Omit<Vehicle, 'id' | 'ownerId' | 'verified'>;
type NewJourney = Pick<
  Journey,
  | 'vehicleId'
  | 'route'
  | 'departureAt'
  | 'arrivalAt'
  | 'capacityKg'
  | 'cargoCategories'
  | 'priceEstimate'
  | 'recurringDays'
>;

interface BootstrapData {
  currentFarmer: Farmer;
  users: User[];
  loadRequests: LoadRequest[];
  journeys: Journey[];
  bookings: Booking[];
  vehicles: Vehicle[];
  trackingUpdates: TrackingUpdate[];
  notifications: AppNotification[];
  messages: DirectMessage[];
  aiChats?: AiChatMessage[];
  dashboard?: DashboardAnalytics;
}

interface ToastState {
  message: string;
  type: 'success' | 'error';
}

interface FieldfareDataContextValue {
  data: BootstrapData;
  activeUserId: string;
  authToken: string | null;
  apiBaseUrl: string;
  activeRole: WorkspaceRole;
  activeDriver: User | undefined;
  notifications: AppNotification[];
  unreadNotificationsCount: number;
  setLoggedInUserId: (id: string | null) => void;
  loginWithPhone: (phone: string) => Promise<User>;
  logout: () => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
  updateProfile: (
    profile: Pick<Farmer, 'name' | 'farmName' | 'phone' | 'homeRegion'> & {
      photoUrl?: string;
    },
  ) => Promise<void>;
  updateDriverProfile: (
    driverId: string,
    profile: Pick<User, 'name' | 'phone' | 'homeRegion'> & { photoUrl?: string },
  ) => Promise<void>;
  createLoad: (load: NewLoad) => Promise<void>;
  updateLoad: (loadId: string, load: Partial<NewLoad>) => Promise<void>;
  updateLoadStatus: (loadId: string, status: LoadStatus) => Promise<void>;
  deleteLoad: (loadId: string) => Promise<void>;
  createBooking: (
    journeyId: string,
    options?: { weightKg?: number; loadRequestId?: string },
  ) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
  payBooking: (bookingId: string, method: 'upi' | 'cash') => Promise<void>;
  rateBooking: (bookingId: string, rating: number, review?: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  publishJourney: (journey: NewJourney) => Promise<void>;
  updateJourney: (journeyId: string, journey: Partial<NewJourney>) => Promise<void>;
  updateJourneyStatus: (journeyId: string, status: JourneyStatus) => Promise<void>;
  deleteJourney: (journeyId: string) => Promise<void>;
  addVehicle: (vehicle: NewVehicle) => Promise<void>;
  updateVehicle: (vehicleId: string, vehicle: Partial<NewVehicle>) => Promise<void>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
  updateTracking: (
    bookingId: string,
    update: { progressPercent: number; currentArea?: string; eta?: string },
  ) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  sendMessage: (recipientId: string, text: string) => Promise<void>;
  aiChat: (
    question: string,
    lang: 'en' | 'ta',
    conversationId?: string,
  ) => Promise<{
    text: string;
    conversationId?: string;
    action?: { label: string; path: string };
  }>;
  deleteAiConversation: (conversationId: string) => Promise<void>;
  aiSuggestPrice: (input: {
    pickup: string;
    destination: string;
    cargoCategory: string;
    weightKg: number;
  }) => Promise<{ recommendedPrice: number; reasoning: string }>;
  aiMatch: (input: {
    pickup: string;
    destination: string;
    cargoCategory: string;
    weightKg: number;
  }) => Promise<Array<{ journeyId: string; score: number; reasons: string[] }>>;
  aiInsights: (
    role: WorkspaceRole,
    lang: 'en' | 'ta',
  ) => Promise<{
    headline: string;
    bullets: string[];
    recommendedPath: string;
    recommendedLabel: string;
  }>;
  aiDelayAlerts: () => Promise<
    Array<{
      bookingId: string;
      route: string;
      cargoLabel: string;
      riskLevel: 'low' | 'medium' | 'high';
      reason: string;
    }>
  >;
  aiPoolingPlan: (driverId?: string) => Promise<
    Array<{
      id: string;
      title: string;
      totalWeightKg: number;
      capacityKg: number;
      fillPercent: number;
      estimatedEarnings: number;
      cargoLabels: string[];
    }>
  >;
  refresh: () => Promise<void>;
}

function resolveApiBaseUrl(): string {
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL.replace(/\/$/, '');
  }
  const hostUri =
    Constants.expoConfig?.hostUri ??
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;
  const host = hostUri?.split(':')[0];
  return host ? `http://${host}:3001/api` : 'http://localhost:3001/api';
}

const FieldfareDataContext = createContext<FieldfareDataContextValue | null>(null);
const apiBaseUrl = resolveApiBaseUrl();

let persistedMobileUserId: string | null = null;
let persistedMobileSessionToken: string | null = null;
let persistedMobileAuthToken: string | null = null;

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

export async function requestMobileOtp(
  phone: string,
): Promise<{ sent: boolean; devOtp?: string }> {
  return request<{ sent: boolean; devOtp?: string }>('/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
}

export async function verifyMobileOtp(phone: string, otp: string): Promise<User> {
  const res = await request<{ user: User; sessionToken?: string }>('/auth/verify-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, otp }),
  });
  persistedMobileUserId = res.user.id;
  persistedMobileSessionToken = res.sessionToken ?? null;
  return res.user;
}

export async function authenticateMobileUser(phone: string): Promise<User> {
  const res = await request<{ user: User; token?: string }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ phone }),
  });
  persistedMobileUserId = res.user.id;
  persistedMobileAuthToken = res.token ?? null;
  return res.user;
}

export async function registerMobileUser(payload: {
  name: string;
  phone: string;
  role: 'farmer' | 'driver';
  homeRegion: string;
  farmName?: string;
}): Promise<User> {
  const res = await request<{ user: User; token?: string }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  persistedMobileUserId = res.user.id;
  persistedMobileAuthToken = res.token ?? null;
  return res.user;
}

export function FieldfareDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<BootstrapData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [loggedInUserId, setLoggedInUserIdState] = useState<string | null>(
    () => persistedMobileUserId,
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' = 'success') => {
      setToast({ message, type });
      setTimeout(() => {
        setToast((current) => (current?.message === message ? null : current));
      }, 3800);
    },
    [],
  );

  function setLoggedInUserId(id: string | null) {
    persistedMobileUserId = id;
    setLoggedInUserIdState(id);
  }

  const refresh = useCallback(async (): Promise<void> => {
    setError('');
    try {
      setData(await request<BootstrapData>('/bootstrap'));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not load Fieldfare data.');
      throw reason;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh().catch(() => undefined);
    const interval = setInterval(() => {
      void refresh().catch(() => undefined);
    }, 15_000);
    return () => clearInterval(interval);
  }, [refresh]);

  async function loginWithPhone(phone: string): Promise<User> {
    const user = await authenticateMobileUser(phone);
    setLoggedInUserId(user.id);
    await refresh();
    return user;
  }

  function logout() {
    persistedMobileAuthToken = null;
    setLoggedInUserId(null);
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

  const activeUser =
    data.users.find((u) => u.id === loggedInUserId) ?? data.currentFarmer;
  const activeUserId = activeUser.id;
  const activeRole: WorkspaceRole =
    activeUser.role === 'driver' ? 'driver' : 'farmer';
  const activeDriver = activeRole === 'driver' ? activeUser : undefined;
  const activeFarmer: Farmer =
    activeRole === 'farmer'
      ? {
          ...data.currentFarmer,
          ...activeUser,
          role: 'farmer',
          farmName:
            (activeUser as Farmer).farmName ?? data.currentFarmer.farmName,
        }
      : data.currentFarmer;
  const normalizedData = { ...data, currentFarmer: activeFarmer };
  const notifications = (data.notifications ?? []).filter(
    (item) => item.recipientId === activeUserId,
  );
  const unreadNotificationsCount = notifications.filter((item) => !item.read).length;

  return (
    <FieldfareDataContext.Provider
      value={{
        data: normalizedData,
        activeUserId,
        authToken: persistedMobileAuthToken,
        apiBaseUrl,
        activeRole,
        activeDriver,
        notifications,
        unreadNotificationsCount,
        setLoggedInUserId,
        loginWithPhone,
        logout,
        showToast,
        refresh,
        updateProfile: async (profile) => {
          await request<Farmer>('/profile', {
            method: 'PATCH',
            body: JSON.stringify({ ...profile, farmerId: activeFarmer.id }),
          });
          await refresh();
        },
        updateDriverProfile: async (driverId, profile) => {
          await request<User>(`/users/${encodeURIComponent(driverId)}`, {
            method: 'PATCH',
            body: JSON.stringify(profile),
          });
          await refresh();
        },
        createLoad: async (load) => {
          await request<LoadRequest>('/load-requests', {
            method: 'POST',
            body: JSON.stringify({ ...load, farmerId: data.currentFarmer.id }),
          });
          await refresh();
        },
        updateLoad: async (loadId, load) => {
          await request<LoadRequest>(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: 'PATCH',
            body: JSON.stringify(load),
          });
          await refresh();
        },
        updateLoadStatus: async (loadId, status) => {
          await request<LoadRequest>(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          });
          await refresh();
        },
        deleteLoad: async (loadId) => {
          await request(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        createBooking: async (journeyId, options) => {
          await request<Booking>('/bookings', {
            method: 'POST',
            body: JSON.stringify({
              journeyId,
              farmerId: data.currentFarmer.id,
              ...options,
            }),
          });
          await refresh();
        },
        updateBookingStatus: async (bookingId, status) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          });
          await refresh();
        },
        payBooking: async (bookingId, method) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}/pay`, {
            method: 'POST',
            body: JSON.stringify({ method }),
          });
          await refresh();
        },
        rateBooking: async (bookingId, rating, review) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}/rate`, {
            method: 'POST',
            body: JSON.stringify({ rating, review }),
          });
          await refresh();
        },
        deleteBooking: async (bookingId) => {
          await request(`/bookings/${encodeURIComponent(bookingId)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        publishJourney: async (journey) => {
          await request<Journey>('/journeys', {
            method: 'POST',
            body: JSON.stringify(journey),
          });
          await refresh();
        },
        updateJourney: async (journeyId, journey) => {
          await request<Journey>(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: 'PATCH',
            body: JSON.stringify(journey),
          });
          await refresh();
        },
        updateJourneyStatus: async (journeyId, status) => {
          await request<Journey>(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: 'PATCH',
            body: JSON.stringify({ status }),
          });
          await refresh();
        },
        deleteJourney: async (journeyId) => {
          await request(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        addVehicle: async (vehicle) => {
          await request<Vehicle>('/vehicles', {
            method: 'POST',
            body: JSON.stringify({ ...vehicle, ownerId: activeUserId }),
          });
          await refresh();
        },
        updateVehicle: async (vehicleId, vehicle) => {
          await request<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: 'PATCH',
            body: JSON.stringify(vehicle),
          });
          await refresh();
        },
        deleteVehicle: async (vehicleId) => {
          await request(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        updateTracking: async (bookingId, update) => {
          await request<TrackingUpdate>(
            `/tracking/${encodeURIComponent(bookingId)}`,
            {
              method: 'PATCH',
              body: JSON.stringify(update),
            },
          );
          await refresh();
        },
        markNotificationRead: async (id) => {
          await request(`/notifications/${encodeURIComponent(id)}/read`, {
            method: 'PATCH',
          });
          await refresh();
        },
        markAllNotificationsRead: async () => {
          await request('/notifications/read-all', {
            method: 'PATCH',
            body: JSON.stringify({ recipientId: activeUserId }),
          });
          await refresh();
        },
        deleteNotification: async (id) => {
          await request(`/notifications/${encodeURIComponent(id)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        sendMessage: async (recipientId, text) => {
          await request<DirectMessage>('/messages', {
            method: 'POST',
            body: JSON.stringify({
              senderId: activeUserId,
              recipientId,
              text,
            }),
          });
          await refresh();
        },
        aiChat: async (question, lang, conversationId) => {
          const reply = await request<{
            text: string;
            conversationId?: string;
            action?: { label: string; path: string };
          }>('/ai/chat', {
            method: 'POST',
            body: JSON.stringify({
              question,
              userId: activeUserId,
              lang,
              conversationId,
            }),
          });
          await refresh();
          return reply;
        },
        deleteAiConversation: async (conversationId) => {
          await request(`/ai/chats/${encodeURIComponent(conversationId)}`, {
            method: 'DELETE',
          });
          await refresh();
        },
        aiSuggestPrice: async (input) => {
          return request('/ai/suggest-price', {
            method: 'POST',
            body: JSON.stringify(input),
          });
        },
        aiMatch: async (input) => {
          const res = await request<{
            matches: Array<{ journeyId: string; score: number; reasons: string[] }>;
          }>('/ai/match', {
            method: 'POST',
            body: JSON.stringify(input),
          });
          return res.matches;
        },
        aiInsights: async (role, lang) => {
          return request(
            `/ai/insights?role=${role}&userId=${encodeURIComponent(activeUserId)}&lang=${lang}`,
          );
        },
        aiDelayAlerts: async () => {
          const res = await request<{
            alerts: Array<{
              bookingId: string;
              route: string;
              cargoLabel: string;
              riskLevel: 'low' | 'medium' | 'high';
              reason: string;
            }>;
          }>('/ai/delay-alerts');
          return res.alerts ?? [];
        },
        aiPoolingPlan: async (driverId) => {
          const res = await request<{
            plans: Array<{
              id: string;
              title: string;
              totalWeightKg: number;
              capacityKg: number;
              fillPercent: number;
              estimatedEarnings: number;
              cargoLabels: string[];
            }>;
          }>('/ai/pooling-plan', {
            method: 'POST',
            body: JSON.stringify({ driverId }),
          });
          return res.plans ?? [];
        },
      }}
    >
      {children}
      {toast ? (
        <View
          style={[
            styles.toast,
            toast.type === 'error' ? styles.toastError : styles.toastSuccess,
          ]}
        >
          <Text style={styles.toastText}>{toast.message}</Text>
          <Pressable onPress={() => setToast(null)}>
            <Text style={styles.toastClose}>×</Text>
          </Pressable>
        </View>
      ) : null}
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
  toast: {
    position: 'absolute',
    top: 52,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderLeftWidth: 4,
    shadowColor: '#18221b',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
  },
  toastSuccess: {
    borderLeftColor: colors.green,
  },
  toastError: {
    borderLeftColor: '#ba6c5a',
  },
  toastText: {
    flex: 1,
    color: colors.ink,
    fontSize: 13,
    fontWeight: '700',
  },
  toastClose: {
    marginLeft: 10,
    color: colors.muted,
    fontSize: 18,
    fontWeight: '700',
  },
});
