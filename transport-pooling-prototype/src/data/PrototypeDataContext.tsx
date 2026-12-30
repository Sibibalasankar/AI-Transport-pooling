import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  Booking,
  BookingStatus,
  DashboardAnalytics,
  Farmer,
  Journey,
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
  dashboard: DashboardAnalytics;
}

interface PrototypeDataContextValue extends BootstrapData {
  activeRole: WorkspaceRole;
  setActiveRole: (role: WorkspaceRole) => void;
  activeDriver: User | undefined;
  updateProfile: (
    profile: Pick<Farmer, "name" | "farmName" | "phone" | "homeRegion">,
  ) => Promise<void>;
  createLoad: (load: NewLoad) => Promise<void>;
  updateLoadStatus: (loadId: string, status: LoadStatus) => Promise<void>;
  createBooking: (journey: Journey) => Promise<void>;
  updateBookingStatus: (bookingId: string, status: BookingStatus) => Promise<void>;
  publishJourney: (journey: NewJourney) => Promise<void>;
  addVehicle: (vehicle: NewVehicle) => Promise<void>;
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
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [loadError, setLoadError] = useState("");
  const [activeRole, setActiveRoleState] = useState<WorkspaceRole>(() => {
    const saved = localStorage.getItem("fieldfare-active-role");
    return saved === "driver" ? "driver" : "farmer";
  });

  function setActiveRole(role: WorkspaceRole) {
    setActiveRoleState(role);
    localStorage.setItem("fieldfare-active-role", role);
  }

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

  const activeDriver = bootstrap.users.find((user) => user.role === "driver");

  return (
    <PrototypeDataContext.Provider
      value={{
        ...bootstrap,
        activeRole,
        setActiveRole,
        activeDriver,
        updateProfile: async (profile) => {
          await request<Farmer>("/profile", {
            method: "PATCH",
            body: JSON.stringify(profile),
          });
          await reload();
        },
        createLoad: async (load) => {
          await post<LoadRequest>("/load-requests", load);
        },
        updateLoadStatus: async (loadId, status) => {
          await request<LoadRequest>(`/load-requests/${encodeURIComponent(loadId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        createBooking: async (journey) => {
          await post<Booking>("/bookings", { journeyId: journey.id });
        },
        updateBookingStatus: async (bookingId, status) => {
          await request<Booking>(`/bookings/${encodeURIComponent(bookingId)}`, {
            method: "PATCH",
            body: JSON.stringify({ status }),
          });
          await reload();
        },
        publishJourney: async (journey) => {
          await post<Journey>("/journeys", journey);
        },
        addVehicle: async (vehicle) => {
          const ownerId =
            activeRole === "driver" && activeDriver
              ? activeDriver.id
              : bootstrap.currentFarmer.id;
          await post<Vehicle>("/vehicles", { ...vehicle, ownerId });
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
