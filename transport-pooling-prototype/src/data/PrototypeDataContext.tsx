import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type {
  Booking,
  Farmer,
  Journey,
  LoadRequest,
  TrackingUpdate,
  User,
  Vehicle,
} from "../models";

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
}

interface PrototypeDataContextValue extends BootstrapData {
  createLoad: (load: NewLoad) => Promise<void>;
  createBooking: (journey: Journey) => Promise<void>;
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

  return (
    <PrototypeDataContext.Provider
      value={{
        ...bootstrap,
        createLoad: async (load) => {
          await post<LoadRequest>("/load-requests", load);
        },
        createBooking: async (journey) => {
          await post<Booking>("/bookings", { journeyId: journey.id });
        },
        publishJourney: async (journey) => {
          await post<Journey>("/journeys", journey);
        },
        addVehicle: async (vehicle) => {
          await post<Vehicle>("/vehicles", vehicle);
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
