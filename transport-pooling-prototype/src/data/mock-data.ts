import type {
  Booking,
  CargoCategory,
  Farmer,
  Journey,
  LoadRequest,
  TrackingUpdate,
  User,
  Vehicle,
} from "../models";

function dateAt(dayOffset: number, hour: number, minute = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

export const users: User[] = [
  {
    id: "farmer-kavitha",
    name: "Hariharan S",
    role: "farmer",
    phone: "+91 98765 43210",
    homeRegion: "Thanjavur",
    verified: true,
  },
  {
    id: "driver-ravi",
    name: "M. Ravi",
    role: "driver",
    phone: "+91 98765 10384",
    homeRegion: "Thanjavur",
    verified: true,
  },
  {
    id: "driver-kumar",
    name: "S. Kumar",
    role: "driver",
    phone: "+91 98432 61820",
    homeRegion: "Kumbakonam",
    verified: true,
  },
  {
    id: "driver-prakash",
    name: "A. Prakash",
    role: "driver",
    phone: "+91 98943 28851",
    homeRegion: "Madurai",
    verified: true,
  },
];

export const currentFarmer: Farmer = {
  ...users[0],
  role: "farmer",
  farmName: "Green Valley Farm",
};

export const vehicles: Vehicle[] = [
  {
    id: "vehicle-ravi",
    ownerId: "driver-ravi",
    registration: "TN 49 AB 2741",
    vehicleType: "Covered mini truck",
    payloadKg: 1_200,
    cargoCategories: ["vegetables", "fruit"],
    features: ["Covered cargo", "Easy loading"],
    verified: true,
    status: "active",
  },
  {
    id: "vehicle-kumar",
    ownerId: "driver-kumar",
    registration: "TN 68 C 9930",
    vehicleType: "Open goods vehicle",
    payloadKg: 2_000,
    cargoCategories: ["grains", "mixed"],
    features: ["Sack-friendly", "Wide loading bed"],
    verified: true,
    status: "active",
  },
  {
    id: "vehicle-prakash",
    ownerId: "driver-prakash",
    registration: "TN 58 D 1442",
    vehicleType: "Refrigerated van",
    payloadKg: 900,
    cargoCategories: ["fruit", "vegetables"],
    features: ["Temperature controlled", "Covered cargo"],
    verified: true,
    status: "active",
  },
];

export const journeys: Journey[] = [
  {
    id: "journey-thanjavur-chennai",
    driverId: "driver-ravi",
    vehicleId: "vehicle-ravi",
    route: ["Thanjavur", "Kumbakonam", "Viluppuram", "Chennai Koyambedu"],
    departureAt: dateAt(1, 6, 30),
    arrivalAt: dateAt(1, 13),
    capacityKg: 1_200,
    remainingCapacityKg: 450,
    cargoCategories: ["vegetables", "fruit"],
    priceEstimate: 1_200,
    status: "open",
    rating: 4.9,
    completedTrips: 38,
  },
  {
    id: "journey-kumbakonam-trichy",
    driverId: "driver-kumar",
    vehicleId: "vehicle-kumar",
    route: ["Kumbakonam", "Thanjavur", "Tiruchirappalli"],
    departureAt: dateAt(1, 8),
    arrivalAt: dateAt(1, 10, 30),
    capacityKg: 2_000,
    remainingCapacityKg: 700,
    cargoCategories: ["grains", "mixed"],
    priceEstimate: 650,
    status: "open",
    rating: 4.8,
    completedTrips: 24,
  },
  {
    id: "journey-madurai-chennai",
    driverId: "driver-prakash",
    vehicleId: "vehicle-prakash",
    route: ["Madurai", "Dindigul", "Viluppuram", "Chennai Koyambedu"],
    departureAt: dateAt(0, 5),
    arrivalAt: dateAt(0, 18),
    capacityKg: 900,
    remainingCapacityKg: 300,
    cargoCategories: ["fruit", "vegetables"],
    priceEstimate: 1_450,
    status: "open",
    rating: 5,
    completedTrips: 17,
  },
];

export const loadRequests: LoadRequest[] = [
  {
    id: "load-tomatoes",
    farmerId: currentFarmer.id,
    pickup: "Thanjavur",
    destination: "Chennai",
    cargoCategory: "vegetables",
    cargoLabel: "Tomatoes",
    weightKg: 350,
    requestedDate: dateAt(1, 6, 30),
    status: "matched",
    budget: 1_300,
  },
  {
    id: "load-rice",
    farmerId: currentFarmer.id,
    pickup: "Kumbakonam",
    destination: "Tiruchirappalli",
    cargoCategory: "grains",
    cargoLabel: "Paddy sacks",
    weightKg: 600,
    requestedDate: dateAt(1, 8),
    status: "open",
    budget: 800,
  },
  {
    id: "load-bananas",
    farmerId: currentFarmer.id,
    pickup: "Madurai",
    destination: "Chennai",
    cargoCategory: "fruit",
    cargoLabel: "Bananas",
    weightKg: 250,
    requestedDate: dateAt(2, 5),
    status: "in_transit",
    budget: 1_500,
  },
];

export const bookings: Booking[] = [
  {
    id: "booking-tomatoes",
    journeyId: journeys[0].id,
    loadRequestId: loadRequests[0].id,
    farmerId: currentFarmer.id,
    weightKg: 350,
    priceEstimate: 1_200,
    status: "accepted",
    requestedAt: dateAt(0, 9),
  },
  {
    id: "booking-bananas",
    journeyId: journeys[2].id,
    loadRequestId: loadRequests[2].id,
    farmerId: currentFarmer.id,
    weightKg: 250,
    priceEstimate: 1_450,
    status: "in_transit",
    requestedAt: dateAt(-1, 14),
  },
];

export const trackingUpdates: TrackingUpdate[] = [
  {
    bookingId: "booking-bananas",
    routeCoordinates: [
      { latitude: 9.9252, longitude: 78.1198 },
      { latitude: 10.3673, longitude: 77.9803 },
      { latitude: 10.7905, longitude: 78.7047 },
      { latitude: 11.9401, longitude: 79.4861 },
      { latitude: 13.0827, longitude: 80.2707 },
    ],
    routeLabels: [
      "Madurai pickup",
      "Dindigul",
      "Tiruchirappalli",
      "Villupuram",
      "Chennai delivery",
    ],
    currentLocation: { latitude: 11.72, longitude: 79.39 },
    currentArea: "Near Villupuram",
    eta: "About 1 hr 45 min",
    progressPercent: 76,
    lastUpdatedAt: new Date(Date.now() - 3 * 60 * 1000).toISOString(),
  },
];

export function cargoLabel(category: CargoCategory): string {
  const labels: Record<CargoCategory, string> = {
    vegetables: "Vegetables",
    grains: "Grains",
    fruit: "Fruit",
    mixed: "Mixed produce",
  };
  return labels[category];
}
