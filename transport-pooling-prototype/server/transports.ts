import type { Db } from "mongodb";
import type {
  Journey,
  MarketTransportAvailability,
  MarketTransportAvailabilityStatus,
  Vehicle,
} from "../src/models.js";
import { matchMarketToJourneyDestination } from "../src/utils/marketDestination.js";
import { resolveOfficialDistrict } from "./marketPrices.js";

function isJourneyEligible(
  journey: Journey,
  vehicleMap: Map<string, Vehicle>,
): boolean {
  if (journey.status !== "open" && journey.status !== "full") {
    return false;
  }
  const vehicle = vehicleMap.get(journey.vehicleId);
  if (vehicle && vehicle.status !== "active") {
    return false;
  }
  return true;
}

function computeRemainingKg(journey: Journey): number {
  if (!Number.isFinite(journey.remainingCapacityKg) || !Number.isFinite(journey.capacityKg)) {
    return 0;
  }
  return Math.max(0, Math.min(journey.capacityKg, journey.remainingCapacityKg));
}

function evaluateAvailability(
  market: string,
  district: string,
  journeys: Journey[],
  vehicleMap: Map<string, Vehicle>,
  requiredWeightKg?: number,
  pickupLocation?: string,
): MarketTransportAvailability {
  const matching = journeys.filter(
    (journey) =>
      isJourneyEligible(journey, vehicleMap) &&
      matchMarketToJourneyDestination(market, district, journey, pickupLocation),
  );

  let availableCount = 0;
  let fullyBookedCount = 0;
  let maxRemainingCapacityKg = 0;
  let totalRemainingCapacityKg = 0;

  for (const journey of matching) {
    const remaining = computeRemainingKg(journey);
    if (journey.status === "open" && remaining > 0) {
      availableCount += 1;
      totalRemainingCapacityKg += remaining;
      if (remaining > maxRemainingCapacityKg) {
        maxRemainingCapacityKg = remaining;
      }
    } else {
      fullyBookedCount += 1;
    }
  }

  let status: MarketTransportAvailabilityStatus;
  if (matching.length === 0) {
    status = "no_transport";
  } else if (availableCount === 0) {
    status = "fully_booked";
  } else if (
    requiredWeightKg !== undefined &&
    Number.isFinite(requiredWeightKg) &&
    requiredWeightKg > 0 &&
    requiredWeightKg > maxRemainingCapacityKg
  ) {
    status = "insufficient_capacity";
  } else {
    status = "available";
  }

  return {
    market,
    district,
    eligibleCount: matching.length,
    availableCount,
    fullyBookedCount,
    maxRemainingCapacityKg,
    totalRemainingCapacityKg,
    status,
  };
}

export async function getMarketTransportAvailability(
  db: Db,
  params: {
    district: string;
    market: string;
    requiredWeightKg?: number;
    pickupLocation?: string;
  },
): Promise<MarketTransportAvailability> {
  const officialDistrict =
    resolveOfficialDistrict(params.district) ?? params.district.trim();
  const market = params.market.trim();

  if (!officialDistrict || !market) {
    throw Object.assign(new Error("Both district and market are required."), {
      status: 400,
    });
  }

  const [journeys, vehicles] = await Promise.all([
    db
      .collection<Journey>("journeys")
      .find(
        { status: { $in: ["open", "full"] } },
        { projection: { _id: 0 } },
      )
      .toArray(),
    db
      .collection<Vehicle>("vehicles")
      .find({}, { projection: { _id: 0 } })
      .toArray(),
  ]);

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  return evaluateAvailability(
    market,
    officialDistrict,
    journeys,
    vehicleMap,
    params.requiredWeightKg,
    params.pickupLocation,
  );
}

export async function getBatchMarketTransportAvailability(
  db: Db,
  targets: Array<{
    district: string;
    market: string;
    requiredWeightKg?: number;
  }>,
  pickupLocation?: string,
): Promise<Record<string, MarketTransportAvailability>> {
  if (targets.length === 0) return {};

  const [journeys, vehicles] = await Promise.all([
    db
      .collection<Journey>("journeys")
      .find(
        { status: { $in: ["open", "full"] } },
        { projection: { _id: 0 } },
      )
      .toArray(),
    db
      .collection<Vehicle>("vehicles")
      .find({}, { projection: { _id: 0 } })
      .toArray(),
  ]);

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const results: Record<string, MarketTransportAvailability> = {};

  for (const target of targets) {
    const officialDistrict =
      resolveOfficialDistrict(target.district) ?? target.district.trim();
    const market = target.market.trim();
    if (!officialDistrict || !market) continue;
    const key = `${officialDistrict}|${market}`;
    results[key] = evaluateAvailability(
      market,
      officialDistrict,
      journeys,
      vehicleMap,
      target.requiredWeightKg,
      pickupLocation,
    );
  }

  return results;
}
