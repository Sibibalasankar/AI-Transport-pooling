import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "../auth/AuthContext";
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
} from "../models";

export type WorkspaceRole = "farmer" | "driver";

type NewLoad = Omit<LoadRequest, "id" | "farmerId" | "status">;

type NewVehicle = Omit<Vehicle, "id" | "ownerId" | "verified">;

type NewJourney = Pick<
  Journey,
  | "vehicleId"
  | "route"
  | "departureAt"
  | "arrivalAt"
  | "capacityKg"
  | "cargoCategories"
  | "priceEstimate"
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
  aiChats: AiChatMessage[];
  dashboard: DashboardAnalytics;
}

interface PrototypeDataContextValue extends BootstrapData {
  activeRole: WorkspaceRole;
  activeDriver: User | undefined;
  activeUserId: string;
  unreadNotificationsCount: number;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  sendMessage: (recipientId: string, text: string) => Promise<void>;
  deleteAiConversation: (conversationId: string) => Promise<void>;
  reloadData: () => Promise<void>;
  updateProfile: (
    profile: Pick<Farmer, "name" | "farmName" | "phone" | "homeRegion"> & {
      photoUrl?: string;
    },
  ) => Promise<void>;
  updateDriverProfile: (
    driverId: string,
    profile: Pick<User, "name" | "phone" | "homeRegion"> & {
      photoUrl?: string;
    },
  ) => Promise<void>;
  createLoad: (load: NewLoad) => Promise<void>;
  updateLoad: (loadId: string, load: Partial<NewLoad>) => Promise<void>;
  updateLoadStatus: (loadId: string, status: LoadStatus) => Promise<void>;
  deleteLoad: (loadId: string) => Promise<void>;
  createBooking: (
    journey: Journey,
    options?: { weightKg?: number; loadRequestId?: string },
  ) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
  payBooking: (bookingId: string, method: "upi" | "cash") => Promise<void>;
  rateBooking: (bookingId: string, rating: number, review?: string) => Promise<void>;
  deleteBooking: (bookingId: string) => Promise<void>;
  updateTracking: (
    bookingId: string,
    update: { progressPercent: number; currentArea?: string; eta?: string },
  ) => Promise<void>;
  publishJourney: (journey: NewJourney) => Promise<void>;
  updateJourney: (journeyId: string, journey: Partial<NewJourney>) => Promise<void>;
  updateJourneyStatus: (journeyId: string, status: JourneyStatus) => Promise<void>;
  deleteJourney: (journeyId: string) => Promise<void>;
  addVehicle: (vehicle: NewVehicle) => Promise<void>;
  updateVehicle: (vehicleId: string, vehicle: Partial<NewVehicle>) => Promise<void>;
  updateVehicleStatus: (
    vehicleId: string,
    status: Vehicle["status"],
  ) => Promise<void>;
  updateVehiclePhoto: (vehicleId: string, photoUrl: string) => Promise<void>;
  deleteVehicle: (vehicleId: string) => Promise<void>;
}

const PrototypeDataContext =
  createContext<PrototypeDataContextValue | null>(null);

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "/api").replace(
  /\/$/,
  "",
);

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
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

export function PrototypeDataProvider({ children }: { children: ReactNode }) {
  const { authenticatedUserId } = useAuth();
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [loadError, setLoadError] = useState("");

  async function reload(): Promise<void> {
    setLoadError("");
    try {
      setBootstrap(await request<BootstrapData>("/bootstrap"));
    } catch (error) {
      setLoadError(
        error instanceof Error ? error.message : "Could not load Fieldfare data.",
      );
      throw error;
    }
  }

  useEffect(() => {
    void reload().catch(() => undefined);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void reload().catch(() => undefined);
      }
    }, 15_000);
    return () => window.clearInterval(interval);
  }, []);

  async function post<T>(path: string, body: unknown): Promise<T> {
    const result = await request<T>(path, {
      method: "POST",
      body: JSON.stringify(body),
    });
    await reload();
    return result;
  }

  if (!bootstrap) {
    return (
      <main className="data-connection-state" role={loadError ? "alert" : "status"}>
        <h1>{loadError ? "Could not connect to Fieldfare" : "Connecting to Fieldfare…"}</h1>
        {loadError ? (
          <>
            <p>{loadError}</p>
            <button
              className="button"
              type="button"
              onClick={() => void reload().catch(() => undefined)}
            >
              Try again
            </button>
          </>
        ) : (
          <p>Loading saved transport and account data.</p>
        )}
      </main>
    );
  }

  const authenticatedUser =
    bootstrap.users.find((user) => user.id === authenticatedUserId) ??
    bootstrap.currentFarmer;
  const activeRole: WorkspaceRole =
    authenticatedUser.role === "driver" ? "driver" : "farmer";
  const activeDriver =
    authenticatedUser.role === "driver" ? authenticatedUser : undefined;
  const activeFarmer: Farmer =
    authenticatedUser.role === "farmer"
      ? {
          ...bootstrap.currentFarmer,
          ...authenticatedUser,
          role: "farmer",
          farmName:
            (authenticatedUser as Farmer).farmName ??
            bootstrap.currentFarmer.farmName,
        }
      : bootstrap.currentFarmer;
  const activeUserId = authenticatedUser.id;
  const userNotifications = bootstrap.notifications.filter(
    (item) => item.recipientId === activeUserId,
  );
  const userAiChats = (bootstrap.aiChats ?? []).filter(
    (item) => item.userId === activeUserId,
  );
  const unreadNotificationsCount = userNotifications.filter(
    (item) => !item.read,
  ).length;

  return (
    <PrototypeDataContext.Provider
      value={{
        ...bootstrap,
        currentFarmer: activeFarmer,
        notifications: userNotifications,
        aiChats: userAiChats,
        activeRole,
        activeDriver,
        activeUserId,
        unreadNotificationsCount,
        reloadData: reload,
        deleteAiConversation: async (conversationId) => {
          await request(`/ai/chats/${encodeURIComponent(conversationId)}`, {
            method: "DELETE",
          });
          await reload();
        },
        markNotificationRead: async (notificationId) => {
          await request(`/notifications/${encodeURIComponent(notificationId)}/read`, {
            method: "PATCH",
          });
          await reload();
        },
        markAllNotificationsRead: async () => {
          await request("/notifications/read-all", {
            method: "PATCH",
            body: JSON.stringify({ recipientId: activeUserId }),
          });
          await reload();
        },
        deleteNotification: async (notificationId) => {
          await request(`/notifications/${encodeURIComponent(notificationId)}`, {
            method: "DELETE",
          });
          await reload();
        },
        sendMessage: async (recipientId, text) => {
          await post<DirectMessage>("/messages", {
            senderId: activeUserId,
            recipientId,
            text,
          });
        },
        updateProfile: async (profile) => {
          await request<Farmer>("/profile", {
            method: "PATCH",
            body: JSON.stringify({ ...profile, farmerId: activeFarmer.id }),
          });
          await reload();
        },
        updateDriverProfile: async (driverId, profile) => {
          await request<User>(`/users/${encodeURIComponent(driverId)}`, {
            method: "PATCH",
            body: JSON.stringify(profile),
          });
          await reload();
        },
        createLoad: async (load) => {
          await post<LoadRequest>("/load-requests", {
            ...load,
            farmerId: bootstrap.currentFarmer.id,
          });
        },
        updateLoad: async (loadId, load) => {
          await request<LoadRequest>(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: "PATCH",
            body: JSON.stringify(load),
          });
          await reload();
        },
        updateLoadStatus: async (loadId, status) => {
          await request<LoadRequest>(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        deleteLoad: async (loadId) => {
          await request(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: "DELETE",
          });
          await reload();
        },
        createBooking: async (journey, options) => {
          await post<Booking>("/bookings", {
            journeyId: journey.id,
            farmerId: bootstrap.currentFarmer.id,
            ...options,
          });
        },
        updateBookingStatus: async (bookingId, status) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        payBooking: async (bookingId, method) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}/pay`, {
            method: "POST",
            body: JSON.stringify({ method }),
          });
          await reload();
        },
        rateBooking: async (bookingId, rating, review) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}/rate`, {
            method: "POST",
            body: JSON.stringify({ rating, review }),
          });
          await reload();
        },
        deleteBooking: async (bookingId) => {
          await request(`/bookings/${encodeURIComponent(bookingId)}`, {
            method: "DELETE",
          });
          await reload();
        },
        updateTracking: async (bookingId, update) => {
          await request<TrackingUpdate>(
            `/tracking/${encodeURIComponent(bookingId)}`,
            {
              method: "PATCH",
              body: JSON.stringify(update),
            },
          );
          await reload();
        },
        publishJourney: async (journey) => {
          await post<Journey>("/journeys", journey);
        },
        updateJourney: async (journeyId, journey) => {
          await request<Journey>(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: "PATCH",
            body: JSON.stringify(journey),
          });
          await reload();
        },
        updateJourneyStatus: async (journeyId, status) => {
          await request<Journey>(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        deleteJourney: async (journeyId) => {
          await request(`/journeys/${encodeURIComponent(journeyId)}`, {
            method: "DELETE",
          });
          await reload();
        },
        addVehicle: async (vehicle) => {
          const ownerId =
            activeRole === "driver" && activeDriver
              ? activeDriver.id
              : bootstrap.currentFarmer.id;
          await post<Vehicle>("/vehicles", { ...vehicle, ownerId });
        },
        updateVehicle: async (vehicleId, vehicle) => {
          await request<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: "PATCH",
            body: JSON.stringify(vehicle),
          });
          await reload();
        },
        updateVehicleStatus: async (vehicleId, status) => {
          await request<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        updateVehiclePhoto: async (vehicleId, photoUrl) => {
          await request<Vehicle>(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: "PATCH",
            body: JSON.stringify({ photoUrl }),
          });
          await reload();
        },
        deleteVehicle: async (vehicleId) => {
          await request(`/vehicles/${encodeURIComponent(vehicleId)}`, {
            method: "DELETE",
          });
          await reload();
        },
      }}
    >
      {loadError ? (
        <div className="data-connection-banner" role="alert">
          <span>{loadError}</span>
          <button
            className="text-button"
            type="button"
            onClick={() => void reload().catch(() => undefined)}
          >
            Retry data refresh
          </button>
        </div>
      ) : null}
      {children}
    </PrototypeDataContext.Provider>
  );
}

export function usePrototypeData(): PrototypeDataContextValue {
  const context = useContext(PrototypeDataContext);
  if (!context) {
    throw new Error(
      "usePrototypeData must be used inside PrototypeDataProvider",
    );
  }
  return context;
}
