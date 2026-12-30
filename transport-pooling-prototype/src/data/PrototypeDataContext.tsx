import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";
import {
  bookings as initialBookings,
  currentFarmer,
  journeys as initialJourneys,
  loadRequests as initialLoads,
  trackingUpdates as initialTrackingUpdates,
  users,
  vehicles as initialVehicles,
} from "./mock-data";
import type {
  Booking,
  Journey,
  LoadRequest,
  TrackingUpdate,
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
  | "remainingCapacityKg"
  | "cargoCategories"
  | "priceEstimate"
>;

interface PrototypeDataContextValue {
  currentFarmer: typeof currentFarmer;
  users: typeof users;
  loadRequests: LoadRequest[];
  journeys: Journey[];
  bookings: Booking[];
  vehicles: Vehicle[];
  trackingUpdates: TrackingUpdate[];
  createLoad: (load: NewLoad) => void;
  createBooking: (journey: Journey) => void;
  publishJourney: (journey: NewJourney) => void;
  addVehicle: (vehicle: NewVehicle) => void;
}

const PrototypeDataContext =
  createContext<PrototypeDataContextValue | null>(null);

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function PrototypeDataProvider({ children }: { children: ReactNode }) {
  const [loadRequests, setLoadRequests] = useState(initialLoads);
  const [journeys, setJourneys] = useState(initialJourneys);
  const [bookings, setBookings] = useState(initialBookings);
  const [vehicles, setVehicles] = useState(initialVehicles);

  function createLoad(load: NewLoad) {
    setLoadRequests((current) => [
      {
        ...load,
        id: createId("load"),
        farmerId: currentFarmer.id,
        status: "open",
      },
      ...current,
    ]);
  }

  function createBooking(journey: Journey) {
    setBookings((current) => [
      {
        id: createId("booking"),
        journeyId: journey.id,
        loadRequestId: null,
        farmerId: currentFarmer.id,
        weightKg: Math.min(200, journey.remainingCapacityKg),
        priceEstimate: journey.priceEstimate,
        status: "requested",
        requestedAt: new Date().toISOString(),
      },
      ...current,
    ]);
  }

  function publishJourney(journey: NewJourney) {
    const vehicle = vehicles.find((item) => item.id === journey.vehicleId);
    if (!vehicle) {
      throw new Error("Cannot publish a journey without a registered vehicle.");
    }

    setJourneys((current) => [
      {
        ...journey,
        id: createId("journey"),
        driverId: vehicle.ownerId,
        status: "open",
        rating: 0,
        completedTrips: 0,
      },
      ...current,
    ]);
  }

  function addVehicle(vehicle: NewVehicle) {
    setVehicles((current) => [
      {
        ...vehicle,
        id: createId("vehicle"),
        ownerId: currentFarmer.id,
        verified: false,
      },
      ...current,
    ]);
  }

  return (
    <PrototypeDataContext.Provider
      value={{
        currentFarmer,
        users,
        loadRequests,
        journeys,
        bookings,
        vehicles,
        trackingUpdates: initialTrackingUpdates,
        createLoad,
        createBooking,
        publishJourney,
        addVehicle,
      }}
    >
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
