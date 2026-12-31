export type UserRole = "farmer" | "driver" | "provider";

export type CargoCategory = "vegetables" | "grains" | "fruit" | "mixed";

export type LoadStatus =
  | "open"
  | "matched"
  | "in_transit"
  | "delivered"
  | "cancelled";

export type JourneyStatus =
  | "open"
  | "full"
  | "in_transit"
  | "completed"
  | "cancelled";

export type BookingStatus =
  | "requested"
  | "accepted"
  | "in_transit"
  | "completed"
  | "cancelled";

export interface User {
  id: string;
  name: string;
  role: UserRole;
  phone: string;
  homeRegion: string;
  verified: boolean;
  photoUrl?: string;
}

export interface Farmer extends User {
  role: "farmer";
  farmName: string;
}

export interface LoadRequest {
  id: string;
  farmerId: string;
  pickup: string;
  destination: string;
  cargoCategory: CargoCategory;
  cargoLabel: string;
  weightKg: number;
  requestedDate: string;
  status: LoadStatus;
  budget: number;
}

export interface Journey {
  id: string;
  driverId: string;
  vehicleId: string;
  route: string[];
  departureAt: string;
  arrivalAt: string;
  capacityKg: number;
  remainingCapacityKg: number;
  cargoCategories: CargoCategory[];
  priceEstimate: number;
  status: JourneyStatus;
  rating: number;
  completedTrips: number;
  recurringDays?: string[];
}

export interface Booking {
  id: string;
  journeyId: string;
  loadRequestId: string | null;
  farmerId: string;
  weightKg: number;
  priceEstimate: number;
  status: BookingStatus;
  requestedAt: string;
  paymentStatus?: "pending" | "paid";
  paymentMethod?: "upi" | "cash";
  paidAt?: string;
  deliveryOtp?: string;
  rating?: number;
  review?: string;
}

export interface Coordinate {
  latitude: number;
  longitude: number;
}

export interface TrackingUpdate {
  bookingId: string;
  routeCoordinates: Coordinate[];
  routeLabels: string[];
  currentLocation: Coordinate;
  currentArea: string;
  eta: string;
  progressPercent: number;
  lastUpdatedAt: string;
}

export interface Vehicle {
  id: string;
  ownerId: string;
  registration: string;
  vehicleType: string;
  payloadKg: number;
  cargoCategories: CargoCategory[];
  features: string[];
  verified: boolean;
  rcNumber?: string;
  status: "active" | "maintenance" | "inactive";
  photoUrl?: string;
}

export interface CargoVolumeStat {
  category: CargoCategory;
  weightKg: number;
}

export interface BookingStatusStat {
  status: BookingStatus;
  count: number;
}

export interface DashboardAnalytics {
  openLoadsCount: number;
  activeTripsCount: number;
  availableCapacityKg: number;
  totalBookingsCount: number;
  cargoVolumes: CargoVolumeStat[];
  bookingStatusCounts: BookingStatusStat[];
}

export type NotificationCategory =
  | "load"
  | "booking"
  | "journey"
  | "vehicle"
  | "tracking"
  | "message";

export interface AppNotification {
  id: string;
  recipientId: string;
  title: string;
  message: string;
  category: NotificationCategory;
  linkPath: string;
  read: boolean;
  createdAt: string;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
}

export interface AiDraftAction {
  type: "create_load" | "create_booking";
  label: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface AiChatMessage {
  id: string;
  userId: string;
  conversationId: string;
  role: "user" | "assistant";
  text: string;
  action?: { label: string; path: string };
  draftAction?: AiDraftAction;
  createdAt: string;
}

export interface MarketPriceRecord {
  id: string;
  state: string;
  district: string;
  market: string;
  commodity: string;
  normalizedCommodity: string;
  variety: string;
  grade: string;
  arrivalDate: string; // YYYY-MM-DD or DD/MM/YYYY from API
  reportedDateIso: string; // YYYY-MM-DD for sorting/comparison
  originalUnit: string;
  minPricePerQuintal: number | null;
  maxPricePerQuintal: number | null;
  modalPricePerQuintal: number | null;
  minPricePerKg: number | null;
  maxPricePerKg: number | null;
  modalPricePerKg: number | null;
  source: string;
  syncedAt: string;
}

export interface MarketPriceChange {
  amountPerKg: number;
  percent: number;
  previousDate: string;
  previousModalPricePerKg: number;
  direction: "up" | "down" | "flat";
}

export type MarketTransportAvailabilityStatus =
  | "available"
  | "fully_booked"
  | "no_transport"
  | "insufficient_capacity";

export interface MarketTransportAvailability {
  market: string;
  district: string;
  eligibleCount: number;
  availableCount: number;
  fullyBookedCount: number;
  maxRemainingCapacityKg: number;
  totalRemainingCapacityKg: number;
  status: MarketTransportAvailabilityStatus;
}

export interface FarmerProductMarketPrice {
  productName: string;
  matchedCommodity: string | null;
  cargoCategory: CargoCategory;
  productImageUrl?: string;
  farmerBudget?: number;
  productWeightKg?: number;
  loadRequestId?: string;
  available: boolean;
  record: MarketPriceRecord | null;
  priceChange: MarketPriceChange | null;
  alternateMarketsCount: number;
  transportAvailability?: MarketTransportAvailability | null;
}

export interface MyProductsMarketPricesResponse {
  items: FarmerProductMarketPrice[];
  districts: string[];
  markets: string[];
  selectedDistrict: string;
  selectedMarket: string;
  defaultDistrict: string;
  lastSyncedAt: string | null;
  isStale: boolean;
  syncError: string | null;
  hasProducts: boolean;
  districtHasRecords: boolean;
}

export interface MarketPriceHistoryResponse {
  commodity: string;
  district: string;
  market: string;
  records: MarketPriceRecord[];
}
