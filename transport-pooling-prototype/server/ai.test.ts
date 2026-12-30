import test from "node:test";
import assert from "node:assert/strict";
import type { Db } from "mongodb";
import {
  checkDelayRisks,
  matchJourneysForLoad,
  suggestPoolingPlan,
  suggestTransportPrice,
} from "./ai.js";

function createMockDb(collections: Record<string, unknown[]>): Db {
  return {
    collection(name: string) {
      const items = collections[name] ?? [];
      return {
        find(filter: Record<string, unknown> = {}) {
          const filtered = items.filter((doc) => {
            const record = doc as Record<string, unknown>;
            return Object.entries(filter).every(([k, v]) => record[k] === v);
          });
          return {
            toArray: async () => filtered,
          };
        },
      };
    },
  } as unknown as Db;
}

test("matchJourneysForLoad ranks compatible routes and scales price proportionally", async () => {
  const db = createMockDb({
    journeys: [
      {
        id: "j1",
        driverId: "d1",
        vehicleId: "v1",
        route: ["Thanjavur", "Kumbakonam", "Chennai"],
        departureAt: "2026-12-31T06:00:00.000Z",
        arrivalAt: "2026-12-31T12:00:00.000Z",
        capacityKg: 1000,
        remainingCapacityKg: 600,
        cargoCategories: ["vegetables"],
        priceEstimate: 2000,
        status: "open",
        rating: 4.8,
        completedTrips: 10,
      },
      {
        id: "j2",
        driverId: "d2",
        vehicleId: "v2",
        route: ["Madurai", "Coimbatore"],
        departureAt: "2026-12-31T06:00:00.000Z",
        arrivalAt: "2026-12-31T12:00:00.000Z",
        capacityKg: 1000,
        remainingCapacityKg: 100, // too small for 250 kg
        cargoCategories: ["grains"],
        priceEstimate: 1500,
        status: "open",
        rating: 4.2,
        completedTrips: 2,
      },
    ],
    vehicles: [
      {
        id: "v1",
        ownerId: "d1",
        registration: "TN49AA1234",
        vehicleType: "Refrigerated van",
        payloadKg: 1000,
        cargoCategories: ["vegetables"],
        features: ["Temperature controlled", "Covered cargo"],
        verified: true,
        status: "active",
      },
    ],
  });

  const matches = await matchJourneysForLoad(db, {
    pickup: "Thanjavur",
    destination: "Chennai",
    cargoCategory: "vegetables",
    weightKg: 250,
  });

  assert.equal(matches.length, 1);
  assert.equal(matches[0].journeyId, "j1");
  assert.equal(matches[0].proportionalPrice, 500);
  assert.ok(matches[0].score >= 80);
});

test("suggestTransportPrice estimates positive min <= recommended <= max", async () => {
  const db = createMockDb({ journeys: [] });
  const est = await suggestTransportPrice(db, {
    pickup: "Thanjavur",
    destination: "Chennai",
    cargoCategory: "vegetables",
    weightKg: 300,
  });

  assert.ok(est.estimatedDistanceKm > 200);
  assert.ok(est.minPrice <= est.recommendedPrice);
  assert.ok(est.recommendedPrice <= est.maxPrice);
});

test("suggestPoolingPlan packs open loads along shared corridor", async () => {
  const db = createMockDb({
    loadRequests: [
      {
        id: "l1",
        farmerId: "f1",
        pickup: "Thanjavur",
        destination: "Chennai",
        cargoCategory: "vegetables",
        cargoLabel: "Tomatoes",
        weightKg: 300,
        requestedDate: "2026-12-31",
        status: "open",
        budget: 900,
      },
      {
        id: "l2",
        farmerId: "f2",
        pickup: "Kumbakonam",
        destination: "Chennai",
        cargoCategory: "fruit",
        cargoLabel: "Bananas",
        weightKg: 400,
        requestedDate: "2026-12-31",
        status: "open",
        budget: 1100,
      },
    ],
    journeys: [
      {
        id: "j1",
        driverId: "d1",
        vehicleId: "v1",
        route: ["Thanjavur", "Chennai"],
        departureAt: "2026-12-31T06:00:00.000Z",
        arrivalAt: "2026-12-31T12:00:00.000Z",
        capacityKg: 1000,
        remainingCapacityKg: 1000,
        cargoCategories: ["vegetables", "fruit"],
        priceEstimate: 2500,
        status: "open",
        rating: 4.9,
        completedTrips: 5,
      },
    ],
  });

  const { plans } = await suggestPoolingPlan(db, "d1");
  assert.equal(plans.length, 1);
  assert.equal(plans[0].totalWeightKg, 700);
  assert.equal(plans[0].estimatedEarnings, 2000);
  assert.equal(plans[0].fillPercent, 70);
});

test("checkDelayRisks flags overdue in-transit bookings as high risk", async () => {
  const pastIso = new Date(Date.now() - 3_600_000).toISOString();
  const db = createMockDb({
    bookings: [
      {
        id: "b1",
        journeyId: "j1",
        loadRequestId: "l1",
        farmerId: "f1",
        weightKg: 200,
        priceEstimate: 800,
        status: "in_transit",
        requestedAt: pastIso,
      },
    ],
    journeys: [
      {
        id: "j1",
        driverId: "d1",
        vehicleId: "v1",
        route: ["Madurai", "Chennai"],
        departureAt: pastIso,
        arrivalAt: pastIso,
        capacityKg: 1000,
        remainingCapacityKg: 800,
        cargoCategories: ["fruit"],
        priceEstimate: 2000,
        status: "in_transit",
        rating: 4.5,
        completedTrips: 3,
      },
    ],
    loadRequests: [
      {
        id: "l1",
        farmerId: "f1",
        pickup: "Madurai",
        destination: "Chennai",
        cargoCategory: "fruit",
        cargoLabel: "Mangoes",
        weightKg: 200,
        requestedDate: pastIso,
        status: "in_transit",
        budget: 800,
      },
    ],
    trackingUpdates: [
      {
        bookingId: "b1",
        routeCoordinates: [],
        routeLabels: ["Madurai", "Chennai"],
        currentLocation: { latitude: 10.7, longitude: 78.7 },
        currentArea: "Trichy",
        eta: "Delayed",
        progressPercent: 45,
        lastUpdatedAt: pastIso,
      },
    ],
  });

  const { alerts } = await checkDelayRisks(db);
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].riskLevel, "high");
});
