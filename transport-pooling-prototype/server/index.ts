import cors from "cors";
import express, {
  type ErrorRequestHandler,
  type Request,
} from "express";
import { randomUUID } from "node:crypto";
import type { Document } from "mongodb";
import { connectToDatabase, closeDatabase } from "./db.js";
import type {
  Booking,
  CargoCategory,
  Farmer,
  Journey,
  LoadRequest,
  User,
  Vehicle,
} from "../src/models.js";

const app = express();
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3001);
const categories: CargoCategory[] = ["vegetables", "grains", "fruit", "mixed"];
type StoredDocument = Document & { _id: string };

app.use(
  cors({
    origin: (process.env.CORS_ORIGINS ?? "http://localhost:5173")
      .split(",")
      .map((origin) => origin.trim()),
  }),
);
app.use(express.json({ limit: "32kb" }));
app.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(
  body: Record<string, unknown>,
  key: string,
  maximumLength = 200,
): string {
  const value = body[key];
  if (typeof value !== "string" || !value.trim() || value.length > maximumLength) {
    throw Object.assign(new Error(`${key} is required and must be valid.`), {
      status: 400,
    });
  }
  return value.trim();
}

function requiredNumber(
  body: Record<string, unknown>,
  key: string,
  minimum = 0,
): number {
  const value = body[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < minimum) {
    throw Object.assign(new Error(`${key} must be a number of at least ${minimum}.`), {
      status: 400,
    });
  }
  return value;
}

function requiredCategory(value: unknown): CargoCategory {
  if (typeof value !== "string" || !categories.includes(value as CargoCategory)) {
    throw Object.assign(new Error("A valid cargo category is required."), {
      status: 400,
    });
  }
  return value as CargoCategory;
}

function objectBody(req: Request): Record<string, unknown> {
  if (!isRecord(req.body)) {
    throw Object.assign(new Error("A JSON object body is required."), {
      status: 400,
    });
  }
  return req.body;
}

async function getDocuments<T>(collectionName: string): Promise<T[]> {
  const db = await connectToDatabase();
  return db
    .collection<StoredDocument>(collectionName)
    .find({}, { projection: { _id: 0 } })
    .toArray() as Promise<T[]>;
}

async function getDocument<T>(
  collectionName: string,
  id: string,
): Promise<T | null> {
  const db = await connectToDatabase();
  return db
    .collection<StoredDocument>(collectionName)
    .findOne({ _id: id }, { projection: { _id: 0 } }) as Promise<T | null>;
}

app.get("/api/health", async (_req, res) => {
  const db = await connectToDatabase();
  await db.command({ ping: 1 });
  res.json({ status: "ok" });
});

app.get("/api/bootstrap", async (_req, res) => {
  const [currentFarmer, users, loadRequests, journeys, bookings, vehicles, trackingUpdates] =
    await Promise.all([
      getDocument<Farmer>("farmers", "farmer-kavitha"),
      getDocuments<User>("users"),
      getDocuments<LoadRequest>("loadRequests"),
      getDocuments<Journey>("journeys"),
      getDocuments<Booking>("bookings"),
      getDocuments<Vehicle>("vehicles"),
      getDocuments("trackingUpdates"),
    ]);

  if (!currentFarmer) {
    throw Object.assign(
      new Error("Starter data is missing. Run `npm run seed:db` once."),
      { status: 503 },
    );
  }

  res.json({
    currentFarmer,
    users,
    loadRequests,
    journeys,
    bookings,
    vehicles,
    trackingUpdates,
  });
});

app.post("/api/load-requests", async (req, res) => {
  const body = objectBody(req);
  const load: LoadRequest = {
    id: randomUUID(),
    farmerId: "farmer-kavitha",
    pickup: requiredString(body, "pickup"),
    destination: requiredString(body, "destination"),
    cargoCategory: requiredCategory(body.cargoCategory),
    cargoLabel: requiredString(body, "cargoLabel"),
    weightKg: requiredNumber(body, "weightKg", 1),
    requestedDate: requiredString(body, "requestedDate"),
    status: "open",
    budget: requiredNumber(body, "budget"),
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("loadRequests").insertOne({ _id: load.id, ...load });
  res.status(201).json(load);
});

app.post("/api/bookings", async (req, res) => {
  const body = objectBody(req);
  const journeyId = requiredString(body, "journeyId");
  const journey = await getDocument<Journey>("journeys", journeyId);
  if (!journey || journey.status !== "open") {
    throw Object.assign(new Error("This journey is no longer available."), {
      status: 404,
    });
  }

  const weightKg = Math.min(200, journey.remainingCapacityKg);
  if (weightKg <= 0) {
    throw Object.assign(new Error("This journey has no remaining capacity."), {
      status: 409,
    });
  }

  const booking: Booking = {
    id: randomUUID(),
    journeyId: journey.id,
    loadRequestId: null,
    farmerId: "farmer-kavitha",
    weightKg,
    priceEstimate: journey.priceEstimate,
    status: "requested",
    requestedAt: new Date().toISOString(),
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("bookings").insertOne({ _id: booking.id, ...booking });
  res.status(201).json(booking);
});

app.post("/api/journeys", async (req, res) => {
  const body = objectBody(req);
  const vehicleId = requiredString(body, "vehicleId");
  const vehicle = await getDocument<Vehicle>("vehicles", vehicleId);
  if (!vehicle) {
    throw Object.assign(new Error("Select a registered vehicle."), {
      status: 400,
    });
  }

  const routeValue = body.route;
  if (
    !Array.isArray(routeValue) ||
    routeValue.length < 2 ||
    routeValue.length > 20 ||
    routeValue.some((item) => typeof item !== "string" || !item.trim())
  ) {
    throw Object.assign(new Error("A journey needs at least two route stops."), {
      status: 400,
    });
  }

  const departureAt = requiredString(body, "departureAt");
  const arrivalAt = requiredString(body, "arrivalAt");
  if (
    Number.isNaN(Date.parse(departureAt)) ||
    Number.isNaN(Date.parse(arrivalAt)) ||
    Date.parse(arrivalAt) <= Date.parse(departureAt)
  ) {
    throw Object.assign(new Error("Journey arrival must follow departure."), {
      status: 400,
    });
  }

  const category = requiredCategory(
    Array.isArray(body.cargoCategories) ? body.cargoCategories[0] : undefined,
  );
  const capacityKg = requiredNumber(body, "capacityKg", 1);
  if (capacityKg > vehicle.payloadKg) {
    throw Object.assign(new Error("Journey capacity exceeds the vehicle payload."), {
      status: 400,
    });
  }

  const journey: Journey = {
    id: randomUUID(),
    driverId: vehicle.ownerId,
    vehicleId,
    route: routeValue.map((stop) => (stop as string).trim()),
    departureAt: new Date(departureAt).toISOString(),
    arrivalAt: new Date(arrivalAt).toISOString(),
    capacityKg,
    remainingCapacityKg: capacityKg,
    cargoCategories: [category],
    priceEstimate: requiredNumber(body, "priceEstimate"),
    status: "open",
    rating: 0,
    completedTrips: 0,
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("journeys").insertOne({ _id: journey.id, ...journey });
  res.status(201).json(journey);
});

app.post("/api/vehicles", async (req, res) => {
  const body = objectBody(req);
  const cargoValue = body.cargoCategories;
  if (
    !Array.isArray(cargoValue) ||
    cargoValue.length === 0 ||
    cargoValue.some((category) => !categories.includes(category as CargoCategory))
  ) {
    throw Object.assign(new Error("Select at least one valid cargo category."), {
      status: 400,
    });
  }

  const featuresValue = body.features ?? [];
  if (
    !Array.isArray(featuresValue) ||
    featuresValue.length > 20 ||
    featuresValue.some((feature) => typeof feature !== "string")
  ) {
    throw Object.assign(new Error("Vehicle features must be a list of text values."), {
      status: 400,
    });
  }

  const vehicle: Vehicle = {
    id: randomUUID(),
    ownerId: "farmer-kavitha",
    registration: requiredString(body, "registration", 30),
    vehicleType: requiredString(body, "vehicleType"),
    payloadKg: requiredNumber(body, "payloadKg", 1),
    cargoCategories: cargoValue as CargoCategory[],
    features: (featuresValue as string[]).map((feature) => feature.trim()).filter(Boolean),
    verified: false,
    status: "active",
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("vehicles").insertOne({ _id: vehicle.id, ...vehicle });
  res.status(201).json(vehicle);
});

const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  const status =
    isRecord(error) && typeof error.status === "number" ? error.status : 500;
  if (status >= 500) {
    console.error(
      "API request failed:",
      error instanceof Error ? error.message : "Unknown server error.",
    );
  }
  res.status(status).json({
    error: status >= 500 ? "The server could not complete the request." : (error as Error).message,
  });
};

app.use(errorHandler);

const server = app.listen(port, "0.0.0.0", () => {
  console.info(`Fieldfare API listening on port ${port}.`);
});

async function shutdown(): Promise<void> {
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

void connectToDatabase().catch((error: unknown) => {
  console.error(
    "Failed to connect to MongoDB:",
    error instanceof Error ? error.message : "Unknown connection error.",
  );
  process.exitCode = 1;
  server.close(() => void closeDatabase());
});
