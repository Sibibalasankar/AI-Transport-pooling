import cors from "cors";
import express, {
  type ErrorRequestHandler,
  type Request,
} from "express";
import { createHmac, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import type { Document } from "mongodb";
import { connectToDatabase, closeDatabase } from "./db.js";
import {
  getRedisClient,
  redisDel,
  redisGetJson,
  redisSetJson,
} from "./redis.js";
import {
  answerWithRag,
  checkDelayRisks,
  getAiDashboardInsights,
  inspectPhotoWithAi,
  matchJourneysForLoad,
  suggestPoolingPlan,
  suggestTransportPrice,
  transcribeAudioWithAi,
} from "./ai.js";
import {
  canTriggerManualRefresh,
  getAvailableDistricts,
  getAvailableMarkets,
  getCommodityHistory,
  getFarmerProductMarketPrices,
  markManualRefreshTriggered,
  startDailyMarketPriceScheduler,
  stopDailyMarketPriceScheduler,
  syncTamilNaduMarketPrices,
} from "./marketPrices.js";
import {
  getBatchMarketTransportAvailability,
  getMarketTransportAvailability,
} from "./transports.js";
import type {
  AiChatMessage,
  AppNotification,
  Booking,
  BookingStatus,
  BookingStatusStat,
  CargoCategory,
  CargoVolumeStat,
  Coordinate,
  DashboardAnalytics,
  DirectMessage,
  Farmer,
  Journey,
  JourneyStatus,
  LoadRequest,
  LoadStatus,
  NotificationCategory,
  TrackingUpdate,
  User,
  Vehicle,
} from "../src/models.js";

const app = express();
const port = Number(process.env.API_PORT ?? process.env.PORT ?? 3001);
const categories: CargoCategory[] = ["vegetables", "grains", "fruit", "mixed"];
const bookingStatuses: BookingStatus[] = [
  "requested",
  "accepted",
  "in_transit",
  "completed",
  "cancelled",
];
const loadStatuses: LoadStatus[] = [
  "open",
  "matched",
  "in_transit",
  "delivered",
  "cancelled",
];
const journeyStatuses: JourneyStatus[] = [
  "open",
  "full",
  "in_transit",
  "completed",
  "cancelled",
];
const vehicleStatuses: Vehicle["status"][] = [
  "active",
  "maintenance",
  "inactive",
];

const cityCoordinates: Record<string, Coordinate> = {
  thanjavur: { latitude: 10.787, longitude: 79.1378 },
  kumbakonam: { latitude: 10.9617, longitude: 79.3881 },
  viluppuram: { latitude: 11.9401, longitude: 79.4861 },
  chennai: { latitude: 13.0827, longitude: 80.2707 },
  "chennai koyambedu": { latitude: 13.0694, longitude: 80.1948 },
  madurai: { latitude: 9.9252, longitude: 78.1198 },
  trichy: { latitude: 10.7905, longitude: 78.7047 },
  tiruchirappalli: { latitude: 10.7905, longitude: 78.7047 },
  coimbatore: { latitude: 11.0168, longitude: 76.9558 },
  thudiyalur: { latitude: 11.0802, longitude: 76.9415 },
  salem: { latitude: 11.6643, longitude: 78.146 },
  erode: { latitude: 11.341, longitude: 77.7172 },
  dindigul: { latitude: 10.3624, longitude: 77.9695 },
  tirunelveli: { latitude: 8.7139, longitude: 77.7567 },
  vellore: { latitude: 12.9165, longitude: 79.1325 },
  nagapattinam: { latitude: 10.7672, longitude: 79.8449 },
  karur: { latitude: 10.9601, longitude: 78.0766 },
};

function resolveCityCoordinate(label: string, index: number): Coordinate {
  const normalized = label.trim().toLowerCase();
  for (const [key, coords] of Object.entries(cityCoordinates)) {
    if (normalized.includes(key)) return coords;
  }
  return {
    latitude: 10.8 + index * 0.45,
    longitude: 78.8 + index * 0.35,
  };
}

function interpolateCoordinate(
  points: Coordinate[],
  progressPercent: number,
): Coordinate {
  if (points.length === 0) return { latitude: 11.0, longitude: 79.0 };
  if (points.length === 1 || progressPercent <= 0) return points[0];
  if (progressPercent >= 100) return points[points.length - 1];

  const scaled = (progressPercent / 100) * (points.length - 1);
  const idx = Math.min(points.length - 2, Math.floor(scaled));
  const t = scaled - idx;
  return {
    latitude: Number(
      (points[idx].latitude + (points[idx + 1].latitude - points[idx].latitude) * t).toFixed(4),
    ),
    longitude: Number(
      (points[idx].longitude + (points[idx + 1].longitude - points[idx].longitude) * t).toFixed(4),
    ),
  };
}
type StoredDocument = Document & { _id: string };

app.use(
  cors({
    origin: (
      process.env.CORS_ORIGINS ??
      "http://localhost:5173,http://localhost:8081"
    )
      .split(",")
      .map((origin) => origin.trim()),
  }),
);
app.use(express.json({ limit: "2mb" }));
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

function optionalPhotoUrl(body: Record<string, unknown>): string | undefined {
  if (!("photoUrl" in body)) return undefined;
  const value = body.photoUrl;
  if (value === null || value === "") return "";
  if (
    typeof value !== "string" ||
    value.length > 1_500_000 ||
    !/^(data:image\/|https?:\/\/|\/)/.test(value)
  ) {
    throw Object.assign(new Error("Invalid photo format."), { status: 400 });
  }
  return value;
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

async function createNotifications(
  recipientIds: string[],
  payload: {
    title: string;
    message: string;
    category: NotificationCategory;
    linkPath: string;
  },
): Promise<void> {
  const uniqueRecipients = [...new Set(recipientIds.filter(Boolean))];
  if (uniqueRecipients.length === 0) return;

  const db = await connectToDatabase();
  const createdAt = new Date().toISOString();
  const docs = uniqueRecipients.map((recipientId) => {
    const id = randomUUID();
    const notification: AppNotification = {
      id,
      recipientId,
      title: payload.title,
      message: payload.message,
      category: payload.category,
      linkPath: payload.linkPath,
      read: false,
      createdAt,
    };
    return { _id: id, ...notification };
  });

  await db.collection<StoredDocument>("notifications").insertMany(docs);
}

async function broadcastNotification(
  payload: {
    title: string;
    message: string;
    category: NotificationCategory;
    linkPath: string;
  },
  roleFilter?: User["role"],
  excludeUserId?: string,
): Promise<void> {
  const users = await getDocuments<User>("users");
  const recipients = users
    .filter(
      (user) =>
        (!roleFilter || user.role === roleFilter) && user.id !== excludeUserId,
    )
    .map((user) => user.id);
  await createNotifications(recipients, payload);
}

async function getDashboardAnalytics(): Promise<DashboardAnalytics> {
  const db = await connectToDatabase();

  const [
    openLoadsCount,
    activeTripsCount,
    totalBookingsCount,
    capacityAgg,
    cargoAgg,
    bookingStatusAgg,
  ] = await Promise.all([
    db.collection<StoredDocument>("loadRequests").countDocuments({ status: "open" }),
    db
      .collection<StoredDocument>("bookings")
      .countDocuments({ status: { $in: ["accepted", "in_transit"] } }),
    db.collection<StoredDocument>("bookings").countDocuments({}),
    db
      .collection<StoredDocument>("journeys")
      .aggregate<{ totalCapacity: number }>([
        { $match: { status: "open" } },
        { $group: { _id: null, totalCapacity: { $sum: "$remainingCapacityKg" } } },
      ])
      .toArray(),
    db
      .collection<StoredDocument>("loadRequests")
      .aggregate<{ _id: CargoCategory; weightKg: number }>([
        { $group: { _id: "$cargoCategory", weightKg: { $sum: "$weightKg" } } },
      ])
      .toArray(),
    db
      .collection<StoredDocument>("bookings")
      .aggregate<{ _id: BookingStatus; count: number }>([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ])
      .toArray(),
  ]);

  const cargoMap = new Map(cargoAgg.map((entry) => [entry._id, entry.weightKg]));
  const statusMap = new Map(bookingStatusAgg.map((entry) => [entry._id, entry.count]));

  const cargoVolumes: CargoVolumeStat[] = categories.map((category) => ({
    category,
    weightKg: cargoMap.get(category) ?? 0,
  }));

  const bookingStatusCounts: BookingStatusStat[] = bookingStatuses.map((status) => ({
    status,
    count: statusMap.get(status) ?? 0,
  }));

  return {
    openLoadsCount,
    activeTripsCount,
    availableCapacityKg: capacityAgg[0]?.totalCapacity ?? 0,
    totalBookingsCount,
    cargoVolumes,
    bookingStatusCounts,
  };
}

function normalizePhone(phone: string): string {
  return phone.replace(/\D/g, "").slice(-10);
}

const TOKEN_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const AUTH_SECRET =
  process.env.AUTH_TOKEN_SECRET?.trim() || "fieldfare-dev-session-secret";

interface AuthTokenPayload {
  userId: string;
  role: User["role"];
  exp: number;
}

function issueAuthToken(user: Pick<User, "id" | "role">): string {
  const payload: AuthTokenPayload = {
    userId: user.id,
    role: user.role,
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = createHmac("sha256", AUTH_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, providedSig] = parts;
  const expectedSig = createHmac("sha256", AUTH_SECRET)
    .update(encoded)
    .digest("base64url");

  const providedBuf = Buffer.from(providedSig);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as AuthTokenPayload;
    if (!parsed?.userId || !parsed?.role || typeof parsed.exp !== "number") {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

function requireAuthenticatedFarmer(req: Request): AuthTokenPayload {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw Object.assign(new Error("Authentication token is required."), {
      status: 401,
    });
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const payload = verifyAuthToken(token);
  if (!payload) {
    throw Object.assign(new Error("Invalid or expired authentication token."), {
      status: 401,
    });
  }
  if (payload.role !== "farmer") {
    throw Object.assign(new Error("Only farmer accounts can access My Products market prices."), {
      status: 403,
    });
  }
  return payload;
}

app.get("/api/health", async (_req, res) => {
  const db = await connectToDatabase();
  await db.command({ ping: 1 });
  res.json({ status: "ok" });
});

app.post("/api/auth/register", async (req, res) => {
  const body = objectBody(req);
  const role = body.role;
  if (role !== "farmer" && role !== "driver") {
    throw Object.assign(new Error("Role must be farmer or driver."), {
      status: 400,
    });
  }

  const name = requiredString(body, "name", 100);
  const homeRegion = requiredString(body, "homeRegion", 100);
  const phoneDigits = normalizePhone(requiredString(body, "phone", 30));
  if (phoneDigits.length !== 10) {
    throw Object.assign(new Error("Enter a valid 10-digit mobile number."), {
      status: 400,
    });
  }

  const existingUsers = await getDocuments<User>("users");
  if (existingUsers.some((u) => normalizePhone(u.phone) === phoneDigits)) {
    throw Object.assign(
      new Error(`An account with +91 ${phoneDigits} already exists.`),
      { status: 409 },
    );
  }

  const formattedPhone = `+91 ${phoneDigits.slice(0, 5)} ${phoneDigits.slice(5)}`;
  const id = `${role}-${randomUUID().slice(0, 8)}`;
  const user: User = {
    id,
    name,
    role,
    phone: formattedPhone,
    homeRegion,
    verified: false,
  };

  const db = await connectToDatabase();
  await db.collection<StoredDocument>("users").insertOne({ _id: id, ...user });

  if (role === "farmer") {
    const farmName = requiredString(body, "farmName", 100);
    const farmer: Farmer = {
      ...user,
      role: "farmer",
      farmName,
    };
    await db
      .collection<StoredDocument>("farmers")
      .insertOne({ _id: id, ...farmer });
    res.status(201).json({ user: farmer, token: issueAuthToken(farmer) });
    return;
  }

  res.status(201).json({ user, token: issueAuthToken(user) });
});

app.post("/api/auth/login", async (req, res) => {
  const body = objectBody(req);
  const phone = normalizePhone(requiredString(body, "phone", 30));
  if (phone.length !== 10) {
    throw Object.assign(new Error("Enter a valid 10-digit mobile number."), {
      status: 400,
    });
  }

  const users = await getDocuments<User>("users");
  const matchedUser = users.find(
    (user) => normalizePhone(user.phone) === phone,
  );
  if (!matchedUser) {
    throw Object.assign(
      new Error(`No registered account found for +91 ${phone}.`),
      { status: 404 },
    );
  }

  res.json({ user: matchedUser, token: issueAuthToken(matchedUser) });
});

app.post("/api/auth/request-otp", async (req, res) => {
  const body = objectBody(req);
  const phone = normalizePhone(requiredString(body, "phone", 30));
  if (phone.length !== 10) {
    throw Object.assign(new Error("Enter a valid 10-digit mobile number."), {
      status: 400,
    });
  }

  const users = await getDocuments<User>("users");
  const matchedUser = users.find(
    (user) => normalizePhone(user.phone) === phone,
  );
  if (!matchedUser) {
    throw Object.assign(
      new Error(`No registered account found for +91 ${phone}.`),
      { status: 404 },
    );
  }

  const code = String(randomInt(100_000, 1_000_000));
  await redisSetJson(
    `otp:${phone}`,
    { code, attempts: 0, userId: matchedUser.id },
    300,
  );

  let smsDelivered = false;
  const fast2SmsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2SmsKey) {
    try {
      const smsRes = await fetch("https://www.fast2sms.com/dev/bulkV2", {
        method: "POST",
        headers: {
          authorization: fast2SmsKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          route: "otp",
          variables_values: code,
          numbers: phone,
        }),
      });
      smsDelivered = smsRes.ok;
    } catch {
      smsDelivered = false;
    }
  }

  console.info(`[Fieldfare Auth] OTP for +91 ${phone}: ${code} (Redis TTL 300s)`);
  res.json({
    sent: true,
    expiresInSeconds: 300,
    smsDelivered,
    ...(smsDelivered ? {} : { devOtp: code }),
  });
});

app.post("/api/auth/verify-otp", async (req, res) => {
  const body = objectBody(req);
  const phone = normalizePhone(requiredString(body, "phone", 30));
  const otp = requiredString(body, "otp", 10).trim();
  if (phone.length !== 10 || !/^\d{6}$/.test(otp)) {
    throw Object.assign(new Error("Enter a valid 10-digit phone and 6-digit OTP."), {
      status: 400,
    });
  }

  const record = await redisGetJson<{
    code: string;
    attempts: number;
    userId: string;
  }>(`otp:${phone}`);
  if (!record) {
    throw Object.assign(new Error("OTP expired or not requested. Request a new OTP."), {
      status: 401,
    });
  }

  if (record.attempts >= 5) {
    await redisDel(`otp:${phone}`);
    throw Object.assign(new Error("Too many invalid attempts. Request a new OTP."), {
      status: 429,
    });
  }

  if (record.code !== otp) {
    await redisSetJson(
      `otp:${phone}`,
      { ...record, attempts: record.attempts + 1 },
      300,
    );
    throw Object.assign(new Error("Incorrect OTP. Please try again."), {
      status: 401,
    });
  }

  await redisDel(`otp:${phone}`);
  const user = await getDocument<User>("users", record.userId);
  if (!user) {
    throw Object.assign(new Error("Account not found."), { status: 404 });
  }

  const sessionToken = randomUUID();
  await redisSetJson(
    `session:${sessionToken}`,
    { userId: user.id, role: user.role, phone },
    604_800,
  );
  res.json({ user, sessionToken });
});

app.post("/api/auth/logout", async (req, res) => {
  const body = isRecord(req.body) ? req.body : {};
  const token =
    typeof body.sessionToken === "string"
      ? body.sessionToken.trim()
      : req.headers.authorization?.replace(/^Bearer\s+/i, "").trim();
  if (token) {
    await redisDel(`session:${token}`);
  }
  res.json({ loggedOut: true });
});

app.get("/api/dashboard", async (_req, res) => {
  res.json(await getDashboardAnalytics());
});

app.post("/api/ai/match", async (req, res) => {
  const body = objectBody(req);
  const db = await connectToDatabase();
  const matches = await matchJourneysForLoad(db, {
    pickup: typeof body.pickup === "string" ? body.pickup : "",
    destination: typeof body.destination === "string" ? body.destination : "",
    cargoCategory: requiredCategory(body.cargoCategory ?? "vegetables"),
    weightKg: typeof body.weightKg === "number" && body.weightKg > 0 ? body.weightKg : 100,
  });
  res.json({ matches });
});

app.post("/api/ai/suggest-price", async (req, res) => {
  const body = objectBody(req);
  const db = await connectToDatabase();
  const suggestion = await suggestTransportPrice(db, {
    pickup: requiredString(body, "pickup"),
    destination: requiredString(body, "destination"),
    cargoCategory: requiredCategory(body.cargoCategory ?? "vegetables"),
    weightKg: requiredNumber(body, "weightKg", 1),
  });
  res.json(suggestion);
});

app.post("/api/ai/chat", async (req, res) => {
  const body = objectBody(req);
  const question = requiredString(body, "question", 500);
  const userId =
    typeof body.userId === "string" && body.userId.trim()
      ? body.userId.trim()
      : "farmer-kavitha";
  const conversationId =
    typeof body.conversationId === "string" && body.conversationId.trim()
      ? body.conversationId.trim()
      : randomUUID();
  const db = await connectToDatabase();

  const history = (await db
    .collection<StoredDocument>("aiChats")
    .find({ userId, conversationId }, { projection: { _id: 0 } })
    .sort({ createdAt: 1 })
    .limit(16)
    .toArray()) as unknown as AiChatMessage[];

  const reply = await answerWithRag(db, {
    question,
    userId,
    lang: body.lang === "ta" ? "ta" : "en",
    history: history.map((m) => ({ role: m.role, text: m.text })),
  });

  const now = Date.now();
  const userMsg: AiChatMessage = {
    id: randomUUID(),
    userId,
    conversationId,
    role: "user",
    text: question,
    createdAt: new Date(now).toISOString(),
  };
  const assistantMsg: AiChatMessage = {
    id: randomUUID(),
    userId,
    conversationId,
    role: "assistant",
    text: reply.text,
    ...(reply.action ? { action: reply.action } : {}),
    ...(reply.draftAction ? { draftAction: reply.draftAction } : {}),
    createdAt: new Date(now + 1).toISOString(),
  };

  await db.collection<StoredDocument>("aiChats").insertMany([
    { _id: userMsg.id, ...userMsg },
    { _id: assistantMsg.id, ...assistantMsg },
  ]);

  res.json({
    ...reply,
    conversationId,
    userMessage: userMsg,
    assistantMessage: assistantMsg,
  });
});

app.delete("/api/ai/chats/:conversationId", async (req, res) => {
  const conversationId = String(req.params.conversationId);
  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("aiChats")
    .deleteMany({ conversationId });
  res.json({ deleted: true, conversationId });
});

app.post("/api/ai/inspect-photo", async (req, res) => {
  const body = objectBody(req);
  const imageDataUrl = requiredString(body, "imageDataUrl", 1_500_000);
  const kind = body.kind === "produce" ? "produce" : "vehicle";
  res.json(await inspectPhotoWithAi({ imageDataUrl, kind }));
});

app.post("/api/ai/pooling-plan", async (req, res) => {
  const body = objectBody(req);
  const driverId =
    typeof body.driverId === "string" && body.driverId.trim()
      ? body.driverId.trim()
      : undefined;
  const db = await connectToDatabase();
  res.json(await suggestPoolingPlan(db, driverId));
});

app.get("/api/ai/insights", async (req, res) => {
  const role = req.query.role === "driver" ? "driver" : "farmer";
  const userId =
    typeof req.query.userId === "string" ? req.query.userId : undefined;
  const lang = req.query.lang === "ta" ? "ta" : "en";
  const cacheKey = `ai:insights:${role}:${lang}`;
  const cached = await redisGetJson<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  const db = await connectToDatabase();
  const result = await getAiDashboardInsights(db, { role, userId, lang });
  await redisSetJson(cacheKey, result, 60);
  res.json(result);
});

app.get("/api/ai/delay-alerts", async (_req, res) => {
  const cacheKey = "ai:delay-alerts";
  const cached = await redisGetJson<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  const db = await connectToDatabase();
  const result = await checkDelayRisks(db);
  await redisSetJson(cacheKey, result, 30);
  res.json(result);
});

app.post("/api/ai/transcribe", async (req, res) => {
  const body = objectBody(req);
  const audioDataUrl = requiredString(body, "audioDataUrl", 6_000_000);
  const lang = body.lang === "ta" ? "ta" : "en";
  res.json(await transcribeAudioWithAi({ audioDataUrl, lang }));
});

app.get("/api/bootstrap", async (_req, res) => {
  const db = await connectToDatabase();
  const [
    currentFarmer,
    farmers,
    users,
    loadRequests,
    journeys,
    bookings,
    vehicles,
    trackingUpdates,
    notifications,
    messages,
    aiChats,
    dashboard,
  ] = await Promise.all([
    getDocument<Farmer>("farmers", "farmer-kavitha"),
    getDocuments<Farmer>("farmers"),
    getDocuments<User>("users"),
    getDocuments<LoadRequest>("loadRequests"),
    getDocuments<Journey>("journeys"),
    getDocuments<Booking>("bookings"),
    getDocuments<Vehicle>("vehicles"),
    getDocuments("trackingUpdates"),
    db
      .collection<StoredDocument>("notifications")
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray() as unknown as Promise<AppNotification[]>,
    db
      .collection<StoredDocument>("messages")
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: 1 })
      .limit(500)
      .toArray() as unknown as Promise<DirectMessage[]>,
    db
      .collection<StoredDocument>("aiChats")
      .find({}, { projection: { _id: 0 } })
      .sort({ createdAt: 1 })
      .limit(500)
      .toArray() as unknown as Promise<AiChatMessage[]>,
    getDashboardAnalytics(),
  ]);

  if (!currentFarmer) {
    throw Object.assign(
      new Error("Starter data is missing. Run `npm run seed:db` once."),
      { status: 503 },
    );
  }

  const farmerMap = new Map(farmers.map((f) => [f.id, f]));
  res.json({
    currentFarmer,
    users: users.map((user) => {
      const f = farmerMap.get(user.id);
      return f ? { ...user, ...f } : user;
    }),
    loadRequests,
    journeys,
    bookings,
    vehicles,
    trackingUpdates,
    notifications,
    messages,
    aiChats,
    dashboard,
  });
});

app.post("/api/messages", async (req, res) => {
  const body = objectBody(req);
  const senderId = requiredString(body, "senderId", 100);
  const recipientId = requiredString(body, "recipientId", 100);
  const text = requiredString(body, "text", 1000);

  if (senderId === recipientId) {
    throw Object.assign(new Error("Cannot send a message to yourself."), {
      status: 400,
    });
  }

  const [sender, recipient] = await Promise.all([
    getDocument<User>("users", senderId),
    getDocument<User>("users", recipientId),
  ]);
  if (!sender || !recipient) {
    throw Object.assign(new Error("Sender or recipient was not found."), {
      status: 404,
    });
  }

  const message: DirectMessage = {
    id: randomUUID(),
    senderId,
    recipientId,
    text,
    createdAt: new Date().toISOString(),
  };

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("messages")
    .insertOne({ _id: message.id, ...message });

  await createNotifications([recipientId], {
    title: `New message from ${sender.name}`,
    message: text.length > 80 ? `${text.slice(0, 77)}...` : text,
    category: "message",
    linkPath: `/contacts?user=${encodeURIComponent(senderId)}`,
  });

  res.status(201).json(message);
});

app.patch("/api/notifications/read-all", async (req, res) => {
  const body = objectBody(req);
  const recipientId = requiredString(body, "recipientId", 100);
  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("notifications")
    .updateMany({ recipientId, read: false }, { $set: { read: true } });
  res.json({ updated: true });
});

app.patch("/api/notifications/:id/read", async (req, res) => {
  const notificationId = String(req.params.id);
  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("notifications")
    .updateOne({ _id: notificationId }, { $set: { read: true } });
  res.json(await getDocument<AppNotification>("notifications", notificationId));
});

app.delete("/api/notifications/:id", async (req, res) => {
  const notificationId = String(req.params.id);
  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("notifications")
    .deleteOne({ _id: notificationId });
  res.json({ deleted: true, id: notificationId });
});

app.patch("/api/profile", async (req, res) => {
  const body = objectBody(req);
  const farmerId =
    typeof body.farmerId === "string" && body.farmerId.trim()
      ? body.farmerId.trim()
      : "farmer-kavitha";
  const photoUrl = optionalPhotoUrl(body);
  const profile: Record<string, unknown> = {
    name: requiredString(body, "name", 100),
    farmName: requiredString(body, "farmName", 100),
    phone: requiredString(body, "phone", 40),
    homeRegion: requiredString(body, "homeRegion", 100),
  };
  if (photoUrl !== undefined) {
    profile.photoUrl = photoUrl;
  }
  const db = await connectToDatabase();
  const result = await db
    .collection<StoredDocument>("farmers")
    .updateOne({ _id: farmerId }, { $set: profile });
  await db
    .collection<StoredDocument>("users")
    .updateOne({ _id: farmerId }, { $set: profile });

  if (!result.matchedCount) {
    throw Object.assign(new Error("Farmer profile was not found."), {
      status: 404,
    });
  }

  res.json(await getDocument<Farmer>("farmers", farmerId));
});

app.post("/api/load-requests", async (req, res) => {
  const body = objectBody(req);
  const farmerId =
    typeof body.farmerId === "string" && body.farmerId.trim()
      ? body.farmerId.trim()
      : "farmer-kavitha";
  const load: LoadRequest = {
    id: randomUUID(),
    farmerId,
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
  await broadcastNotification(
    {
      title: "New produce load posted",
      message: `${load.cargoLabel} (${load.weightKg} kg) · ${load.pickup} → ${load.destination}`,
      category: "load",
      linkPath: "/loads",
    },
    undefined,
    farmerId,
  );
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

  const farmerId =
    typeof body.farmerId === "string" && body.farmerId.trim()
      ? body.farmerId.trim()
      : "farmer-kavitha";

  const db = await connectToDatabase();
  const duplicate = await db
    .collection<StoredDocument>("bookings")
    .findOne({
      journeyId: journey.id,
      farmerId,
      status: { $in: ["requested", "accepted", "in_transit"] },
    });
  if (duplicate) {
    throw Object.assign(
      new Error("You already have an active booking request for this journey."),
      { status: 409 },
    );
  }

  let loadRequestId: string | null = null;
  let defaultWeight = Math.min(200, journey.remainingCapacityKg);

  if (typeof body.loadRequestId === "string" && body.loadRequestId.trim()) {
    const load = await getDocument<LoadRequest>(
      "loadRequests",
      body.loadRequestId.trim(),
    );
    if (!load) {
      throw Object.assign(new Error("Selected load request was not found."), {
        status: 404,
      });
    }
    loadRequestId = load.id;
    defaultWeight = load.weightKg;
  }

  const weightKg =
    typeof body.weightKg === "number"
      ? requiredNumber(body, "weightKg", 1)
      : defaultWeight;

  if (!Number.isFinite(weightKg) || weightKg <= 0) {
    throw Object.assign(new Error("A positive load weight in kg is required."), {
      status: 400,
    });
  }

  // Atomically reserve capacity to prevent concurrent overbooking
  const reservedJourney = await db
    .collection<StoredDocument>("journeys")
    .findOneAndUpdate(
      {
        _id: journey.id,
        status: "open",
        remainingCapacityKg: { $gte: weightKg },
      },
      {
        $inc: { remainingCapacityKg: -weightKg },
      },
      { returnDocument: "after" },
    );

  if (!reservedJourney) {
    throw Object.assign(
      new Error(
        `Requested weight (${weightKg} kg) exceeds available journey space or the journey is now full.`,
      ),
      { status: 409 },
    );
  }

  const nextRemaining = Math.max(0, Number(reservedJourney.remainingCapacityKg ?? 0));
  if (nextRemaining === 0) {
    await db
      .collection<StoredDocument>("journeys")
      .updateOne({ _id: journey.id }, { $set: { status: "full", remainingCapacityKg: 0 } });
  }

  const scaledPrice =
    journey.capacityKg > 0
      ? Math.max(
          1,
          Math.round((journey.priceEstimate * weightKg) / journey.capacityKg),
        )
      : journey.priceEstimate;

  const booking: Booking = {
    id: randomUUID(),
    journeyId: journey.id,
    loadRequestId,
    farmerId,
    weightKg,
    priceEstimate: scaledPrice,
    status: "requested",
    requestedAt: new Date().toISOString(),
    paymentStatus: "pending",
    deliveryOtp: String(Math.floor(1000 + Math.random() * 9000)),
  };

  try {
    await db.collection<StoredDocument>("bookings").insertOne({ _id: booking.id, ...booking });
  } catch (insertError) {
    // Roll back atomic capacity reservation if booking persistence fails
    await db.collection<StoredDocument>("journeys").updateOne(
      { _id: journey.id },
      {
        $inc: { remainingCapacityKg: weightKg },
        $set: { status: "open" },
      },
    );
    throw insertError;
  }
  await createNotifications([journey.driverId], {
    title: "New pickup request",
    message: `${weightKg} kg requested on ${journey.route[0]} → ${journey.route[journey.route.length - 1]}`,
    category: "booking",
    linkPath: "/bookings",
  });
  res.status(201).json(booking);
});

app.post("/api/bookings/:id/pay", async (req, res) => {
  const bookingId = String(req.params.id);
  const body = objectBody(req);
  const method = body.method === "cash" ? "cash" : "upi";
  const booking = await getDocument<Booking>("bookings", bookingId);
  if (!booking) {
    throw Object.assign(new Error("Booking was not found."), { status: 404 });
  }
  const paidAt = new Date().toISOString();
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("bookings").updateOne(
    { _id: bookingId },
    { $set: { paymentStatus: "paid", paymentMethod: method, paidAt } },
  );
  const journey = await getDocument<Journey>("journeys", booking.journeyId);
  if (journey) {
    await createNotifications([journey.driverId], {
      title: "Payment received",
      message: `₹${booking.priceEstimate} marked paid (${method.toUpperCase()}) for ${journey.route[0]} → ${journey.route[journey.route.length - 1]}`,
      category: "booking",
      linkPath: "/bookings",
    });
  }
  res.json(await getDocument<Booking>("bookings", bookingId));
});

app.post("/api/bookings/:id/rate", async (req, res) => {
  const bookingId = String(req.params.id);
  const body = objectBody(req);
  const rating = Math.min(5, Math.max(1, requiredNumber(body, "rating", 1)));
  const review = typeof body.review === "string" ? body.review.trim().slice(0, 300) : "";
  const booking = await getDocument<Booking>("bookings", bookingId);
  if (!booking) {
    throw Object.assign(new Error("Booking was not found."), { status: 404 });
  }
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("bookings").updateOne(
    { _id: bookingId },
    { $set: { rating, ...(review ? { review } : {}) } },
  );
  // Update journey average rating
  const journeyBookings = (await db
    .collection<StoredDocument>("bookings")
    .find({ journeyId: booking.journeyId, rating: { $gte: 1 } })
    .toArray()) as unknown as Booking[];
  if (journeyBookings.length > 0) {
    const avg =
      Math.round(
        (journeyBookings.reduce((s, b) => s + (b.rating ?? 0), 0) /
          journeyBookings.length) *
          10,
      ) / 10;
    await db
      .collection<StoredDocument>("journeys")
      .updateOne({ _id: booking.journeyId }, { $set: { rating: avg } });
  }
  res.json(await getDocument<Booking>("bookings", bookingId));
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

  const recurringDays = Array.isArray(body.recurringDays)
    ? body.recurringDays.filter((d): d is string => typeof d === "string" && d.trim().length > 0)
    : undefined;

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
    ...(recurringDays && recurringDays.length > 0 ? { recurringDays } : {}),
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("journeys").insertOne({ _id: journey.id, ...journey });
  await broadcastNotification(
    {
      title: "New transport route published",
      message: `${journey.route[0]} → ${journey.route[journey.route.length - 1]} (${journey.capacityKg} kg available)`,
      category: "journey",
      linkPath: "/find-transport",
    },
    undefined,
    journey.driverId,
  );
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

  const ownerId =
    typeof body.ownerId === "string" && body.ownerId.trim()
      ? body.ownerId.trim()
      : "farmer-kavitha";

  const photoUrl = optionalPhotoUrl(body);
  const rcNumber =
    typeof body.rcNumber === "string" && body.rcNumber.trim()
      ? body.rcNumber.trim().toUpperCase()
      : undefined;

  const vehicle: Vehicle = {
    id: randomUUID(),
    ownerId,
    registration: requiredString(body, "registration", 30),
    vehicleType: requiredString(body, "vehicleType"),
    payloadKg: requiredNumber(body, "payloadKg", 1),
    cargoCategories: cargoValue as CargoCategory[],
    features: (featuresValue as string[]).map((feature) => feature.trim()).filter(Boolean),
    verified: Boolean(rcNumber),
    ...(rcNumber ? { rcNumber } : {}),
    status: "active",
    ...(photoUrl ? { photoUrl } : {}),
  };
  const db = await connectToDatabase();
  await db.collection<StoredDocument>("vehicles").insertOne({ _id: vehicle.id, ...vehicle });
  await broadcastNotification(
    {
      title: "New vehicle added",
      message: `${vehicle.vehicleType} (${vehicle.registration}) · ${vehicle.payloadKg} kg capacity`,
      category: "vehicle",
      linkPath: "/vehicles",
    },
    undefined,
    ownerId,
  );
  res.status(201).json(vehicle);
});

app.patch("/api/bookings/:id", async (req, res) => {
  const body = objectBody(req);
  const status = body.status;
  if (typeof status !== "string" || !bookingStatuses.includes(status as BookingStatus)) {
    throw Object.assign(new Error("A valid booking status is required."), {
      status: 400,
    });
  }

  const bookingId = String(req.params.id);
  const existing = await getDocument<Booking>("bookings", bookingId);
  if (!existing) {
    throw Object.assign(new Error("Booking was not found."), { status: 404 });
  }

  const allowedTransitions: Record<BookingStatus, BookingStatus[]> = {
    requested: ["accepted", "cancelled"],
    accepted: ["in_transit", "cancelled"],
    in_transit: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
  };

  const nextStatus = status as BookingStatus;
  if (existing.status === nextStatus) {
    res.json(existing);
    return;
  }
  if (!allowedTransitions[existing.status].includes(nextStatus)) {
    throw Object.assign(
      new Error(`Cannot change booking from ${existing.status} to ${nextStatus}.`),
      { status: 409 },
    );
  }

  const db = await connectToDatabase();
  const journey = await getDocument<Journey>("journeys", existing.journeyId);

  if (
    (existing.status === "requested" ||
      existing.status === "accepted" ||
      existing.status === "in_transit") &&
    nextStatus === "cancelled" &&
    journey
  ) {
    const restored = Math.min(
      journey.capacityKg,
      journey.remainingCapacityKg + existing.weightKg,
    );
    await db.collection<StoredDocument>("journeys").updateOne(
      { _id: journey.id },
      {
        $set: {
          remainingCapacityKg: restored,
          status: journey.status === "full" && restored > 0 ? "open" : journey.status,
        },
      },
    );
  }

  await db
    .collection<StoredDocument>("bookings")
    .updateOne({ _id: bookingId }, { $set: { status: nextStatus } });

  if (existing.loadRequestId) {
    const linkedLoadStatus: Partial<Record<BookingStatus, LoadStatus>> = {
      accepted: "matched",
      in_transit: "in_transit",
      completed: "delivered",
      cancelled: "open",
    };
    const nextLoadStatus = linkedLoadStatus[nextStatus];
    if (nextLoadStatus) {
      await db
        .collection<StoredDocument>("loadRequests")
        .updateOne({ _id: existing.loadRequestId }, { $set: { status: nextLoadStatus } });
    }
  }

  if (nextStatus === "in_transit" && journey) {
    const existingTracking = await db
      .collection<StoredDocument>("trackingUpdates")
      .findOne({ _id: bookingId });
    if (!existingTracking) {
      const routeLabels = journey.route;
      const routeCoordinates = routeLabels.map(resolveCityCoordinate);
      const progressPercent = 25;
      const tracking: TrackingUpdate = {
        bookingId,
        routeCoordinates,
        routeLabels,
        currentLocation: interpolateCoordinate(routeCoordinates, progressPercent),
        currentArea: `Near ${routeLabels[0]}`,
        eta: "Approx. 3 hrs 30 mins",
        progressPercent,
        lastUpdatedAt: new Date().toISOString(),
      };
      await db
        .collection<StoredDocument>("trackingUpdates")
        .insertOne({ _id: bookingId, ...tracking });
    }
  }

  const routeLabel = journey
    ? `${journey.route[0]} → ${journey.route[journey.route.length - 1]}`
    : "your trip";
  const bookingStatusTitles: Record<BookingStatus, string> = {
    requested: "Booking requested",
    accepted: "Booking accepted",
    in_transit: "Trip is now in transit",
    completed: "Trip completed",
    cancelled: "Booking cancelled",
  };
  const notifyRecipients =
    nextStatus === "cancelled" && journey
      ? [existing.farmerId, journey.driverId]
      : [existing.farmerId];
  await createNotifications(notifyRecipients, {
    title: bookingStatusTitles[nextStatus],
    message: `${existing.weightKg} kg on ${routeLabel}`,
    category: "booking",
    linkPath: nextStatus === "in_transit" ? `/tracking/${bookingId}` : "/bookings",
  });

  res.json(await getDocument<Booking>("bookings", bookingId));
});

app.patch("/api/tracking/:bookingId", async (req, res) => {
  const body = objectBody(req);
  const bookingId = String(req.params.bookingId);
  const existing = await getDocument<TrackingUpdate>("trackingUpdates", bookingId);
  if (!existing) {
    throw Object.assign(new Error("Tracking record was not found."), {
      status: 404,
    });
  }

  const progressPercent = Math.min(
    100,
    Math.max(0, requiredNumber(body, "progressPercent", 0)),
  );
  const currentArea =
    typeof body.currentArea === "string" && body.currentArea.trim()
      ? body.currentArea.trim()
      : existing.currentArea;
  const eta =
    typeof body.eta === "string" && body.eta.trim()
      ? body.eta.trim()
      : progressPercent >= 100
        ? "Arrived at destination"
        : existing.eta;

  const updatedFields = {
    progressPercent,
    currentArea,
    eta,
    currentLocation: interpolateCoordinate(
      existing.routeCoordinates,
      progressPercent,
    ),
    lastUpdatedAt: new Date().toISOString(),
  };

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("trackingUpdates")
    .updateOne({ _id: bookingId }, { $set: updatedFields });

  const booking = await getDocument<Booking>("bookings", bookingId);
  const load = !booking ? await getDocument<LoadRequest>("loadRequests", bookingId) : null;
  const recipientId = booking?.farmerId ?? load?.farmerId;
  if (recipientId) {
    await createNotifications([recipientId], {
      title: `Tracking update (${progressPercent}%)`,
      message: `${currentArea} · ${eta}`,
      category: "tracking",
      linkPath: `/tracking/${bookingId}`,
    });
  }

  res.json(await getDocument<TrackingUpdate>("trackingUpdates", bookingId));
});

app.patch("/api/load-requests/:id", async (req, res) => {
  const body = objectBody(req);
  const loadId = String(req.params.id);
  const existing = await getDocument<LoadRequest>("loadRequests", loadId);
  if (!existing) {
    throw Object.assign(new Error("Load request was not found."), { status: 404 });
  }
  if (existing.status === "delivered") {
    throw Object.assign(new Error("Delivered loads cannot be modified."), {
      status: 409,
    });
  }

  const updates: Record<string, unknown> = {};
  if ("status" in body) {
    const status = body.status;
    if (typeof status !== "string" || !loadStatuses.includes(status as LoadStatus)) {
      throw Object.assign(new Error("A valid load status is required."), {
        status: 400,
      });
    }
    updates.status = status as LoadStatus;
  }
  const hasFieldEdits =
    "pickup" in body ||
    "destination" in body ||
    "cargoCategory" in body ||
    "cargoLabel" in body ||
    "weightKg" in body ||
    "requestedDate" in body ||
    "budget" in body;
  if (hasFieldEdits && existing.status !== "open") {
    throw Object.assign(new Error("Only open loads can be edited."), {
      status: 409,
    });
  }
  if ("pickup" in body) updates.pickup = requiredString(body, "pickup");
  if ("destination" in body) updates.destination = requiredString(body, "destination");
  if ("cargoCategory" in body) updates.cargoCategory = requiredCategory(body.cargoCategory);
  if ("cargoLabel" in body) updates.cargoLabel = requiredString(body, "cargoLabel");
  if ("weightKg" in body) updates.weightKg = requiredNumber(body, "weightKg", 1);
  if ("requestedDate" in body) updates.requestedDate = requiredString(body, "requestedDate");
  if ("budget" in body) updates.budget = requiredNumber(body, "budget", 0);

  if (Object.keys(updates).length === 0) {
    throw Object.assign(new Error("No valid load updates provided."), { status: 400 });
  }

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("loadRequests")
    .updateOne({ _id: loadId }, { $set: updates });

  if ("status" in updates) {
    const loadStatusTitles: Record<LoadStatus, string> = {
      open: "Load request reopened",
      matched: "Driver picked up your load",
      in_transit: "Your produce is in transit",
      delivered: "Produce delivered",
      cancelled: "Load request cancelled",
    };
    const nextLoadStatus = updates.status as LoadStatus;
    if (nextLoadStatus === "in_transit") {
      const existingTracking = await db
        .collection<StoredDocument>("trackingUpdates")
        .findOne({ _id: loadId });
      if (!existingTracking) {
        const routeLabels = [existing.pickup, existing.destination];
        const routeCoordinates = routeLabels.map(resolveCityCoordinate);
        const progressPercent = 25;
        const tracking: TrackingUpdate = {
          bookingId: loadId,
          routeCoordinates,
          routeLabels,
          currentLocation: interpolateCoordinate(routeCoordinates, progressPercent),
          currentArea: `Near ${existing.pickup}`,
          eta: "Approx. 3 hrs 30 mins",
          progressPercent,
          lastUpdatedAt: new Date().toISOString(),
        };
        await db
          .collection<StoredDocument>("trackingUpdates")
          .insertOne({ _id: loadId, ...tracking });
      }
    }
    await createNotifications([existing.farmerId], {
      title: loadStatusTitles[nextLoadStatus],
      message: `${existing.cargoLabel} (${existing.weightKg} kg) · ${existing.pickup} → ${existing.destination}`,
      category: "load",
      linkPath: nextLoadStatus === "in_transit" ? `/tracking/${loadId}` : "/loads",
    });
  }

  res.json(await getDocument<LoadRequest>("loadRequests", loadId));
});

app.delete("/api/load-requests/:id", async (req, res) => {
  const loadId = String(req.params.id);
  const existing = await getDocument<LoadRequest>("loadRequests", loadId);
  if (!existing) {
    throw Object.assign(new Error("Load request was not found."), { status: 404 });
  }
  if (existing.status === "delivered") {
    throw Object.assign(new Error("Delivered loads cannot be deleted."), {
      status: 409,
    });
  }

  const db = await connectToDatabase();
  const activeBooking = await db.collection<StoredDocument>("bookings").findOne({
    loadRequestId: loadId,
    status: { $in: ["accepted", "in_transit"] },
  });
  if (activeBooking) {
    throw Object.assign(
      new Error("Cannot delete a load with an active or in-transit booking."),
      { status: 409 },
    );
  }

  await db.collection<StoredDocument>("loadRequests").deleteOne({ _id: loadId });
  res.json({ deleted: true, id: loadId });
});

app.delete("/api/bookings/:id", async (req, res) => {
  const bookingId = String(req.params.id);
  const existing = await getDocument<Booking>("bookings", bookingId);
  if (!existing) {
    throw Object.assign(new Error("Booking was not found."), { status: 404 });
  }
  if (existing.status === "completed") {
    throw Object.assign(new Error("Completed bookings cannot be deleted."), {
      status: 409,
    });
  }
  if (existing.status === "accepted" || existing.status === "in_transit") {
    throw Object.assign(
      new Error("Cancel this booking before deleting it."),
      { status: 409 },
    );
  }

  const db = await connectToDatabase();
  await db.collection<StoredDocument>("bookings").deleteOne({ _id: bookingId });
  res.json({ deleted: true, id: bookingId });
});

app.patch("/api/journeys/:id", async (req, res) => {
  const body = objectBody(req);
  const journeyId = String(req.params.id);
  const existing = await getDocument<Journey>("journeys", journeyId);
  if (!existing) {
    throw Object.assign(new Error("Journey was not found."), { status: 404 });
  }
  if (existing.status === "completed") {
    throw Object.assign(new Error("Completed journeys cannot be modified."), {
      status: 409,
    });
  }

  const updates: Record<string, unknown> = {};
  if ("status" in body) {
    const status = body.status;
    if (
      typeof status !== "string" ||
      !journeyStatuses.includes(status as JourneyStatus)
    ) {
      throw Object.assign(new Error("A valid journey status is required."), {
        status: 400,
      });
    }
    updates.status = status as JourneyStatus;
  }

  if ("vehicleId" in body) {
    const vehicleId = requiredString(body, "vehicleId");
    const vehicle = await getDocument<Vehicle>("vehicles", vehicleId);
    if (!vehicle) {
      throw Object.assign(new Error("Select a registered vehicle."), { status: 400 });
    }
    updates.vehicleId = vehicleId;
  }

  if ("route" in body) {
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
    updates.route = routeValue.map((stop) => (stop as string).trim());
  }

  if ("departureAt" in body) {
    updates.departureAt = new Date(requiredString(body, "departureAt")).toISOString();
  }
  if ("arrivalAt" in body) {
    updates.arrivalAt = new Date(requiredString(body, "arrivalAt")).toISOString();
  }
  if ("capacityKg" in body) {
    const capacityKg = requiredNumber(body, "capacityKg", 1);
    const bookedKg = Math.max(0, existing.capacityKg - existing.remainingCapacityKg);
    updates.capacityKg = capacityKg;
    updates.remainingCapacityKg = Math.max(0, capacityKg - bookedKg);
  }
  if ("cargoCategories" in body && Array.isArray(body.cargoCategories)) {
    updates.cargoCategories = [requiredCategory(body.cargoCategories[0])];
  }
  if ("priceEstimate" in body) {
    updates.priceEstimate = requiredNumber(body, "priceEstimate", 0);
  }
  if ("recurringDays" in body && Array.isArray(body.recurringDays)) {
    updates.recurringDays = body.recurringDays.filter(
      (d): d is string => typeof d === "string" && d.trim().length > 0,
    );
  }

  if (Object.keys(updates).length === 0) {
    throw Object.assign(new Error("No valid journey updates provided."), {
      status: 400,
    });
  }

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("journeys")
    .updateOne({ _id: journeyId }, { $set: updates });

  if (updates.status === "cancelled") {
    const affectedBookings = await db
      .collection<StoredDocument>("bookings")
      .find({
        journeyId,
        status: { $in: ["requested", "accepted"] },
      })
      .toArray();
    const linkedLoadIds = affectedBookings
      .map((b) => b.loadRequestId as string | null)
      .filter((id): id is string => Boolean(id));

    await db.collection<StoredDocument>("bookings").updateMany(
      { journeyId, status: { $in: ["requested", "accepted"] } },
      { $set: { status: "cancelled" } },
    );

    if (linkedLoadIds.length > 0) {
      await db.collection<StoredDocument>("loadRequests").updateMany(
        { id: { $in: linkedLoadIds }, status: "matched" },
        { $set: { status: "open" } },
      );
    }
  }

  if ("status" in updates) {
    const journeyBookings = await db
      .collection<StoredDocument>("bookings")
      .find({ journeyId })
      .toArray();
    const farmerIds = journeyBookings.map((b) => b.farmerId as string);
    const nextJourneyStatus = updates.status as JourneyStatus;
    await createNotifications([existing.driverId, ...farmerIds], {
      title: `Journey ${nextJourneyStatus.replace("_", " ")}`,
      message: `${existing.route[0]} → ${existing.route[existing.route.length - 1]}`,
      category: "journey",
      linkPath: "/bookings",
    });
    if (nextJourneyStatus === "completed") {
      const origin = existing.route[0]?.toLowerCase() ?? "";
      const dest = existing.route[existing.route.length - 1]?.toLowerCase() ?? "";
      const openLoads = (await db
        .collection<StoredDocument>("loadRequests")
        .find({ status: "open" })
        .toArray()) as unknown as LoadRequest[];
      const returnLoads = openLoads.filter(
        (l) =>
          l.pickup.toLowerCase().includes(dest) ||
          l.destination.toLowerCase().includes(origin),
      );
      if (returnLoads.length > 0) {
        await createNotifications([existing.driverId], {
          title: "Return-trip loads available",
          message: `${returnLoads.length} open load(s) near ${existing.route[existing.route.length - 1]} heading back toward ${existing.route[0]}.`,
          category: "load",
          linkPath: "/loads",
        });
      }
    }
  }

  res.json(await getDocument<Journey>("journeys", journeyId));
});

app.delete("/api/journeys/:id", async (req, res) => {
  const journeyId = String(req.params.id);
  const existing = await getDocument<Journey>("journeys", journeyId);
  if (!existing) {
    throw Object.assign(new Error("Journey was not found."), { status: 404 });
  }
  if (existing.status === "completed" || existing.status === "in_transit") {
    throw Object.assign(
      new Error("Completed or in-transit journeys cannot be deleted."),
      { status: 409 },
    );
  }

  const db = await connectToDatabase();
  await db.collection<StoredDocument>("journeys").deleteOne({ _id: journeyId });
  res.json({ deleted: true, id: journeyId });
});

app.patch("/api/vehicles/:id", async (req, res) => {
  const vehicleId = String(req.params.id);
  const dbCheck = await connectToDatabase();
  const inTransitJourney = await dbCheck
    .collection<StoredDocument>("journeys")
    .findOne({ vehicleId, status: "in_transit" });
  if (inTransitJourney) {
    throw Object.assign(
      new Error("Cannot edit a vehicle while it is in transit."),
      { status: 409 },
    );
  }
  const body = objectBody(req);
  const updates: Record<string, unknown> = {};

  if ("status" in body) {
    const status = body.status;
    if (
      typeof status !== "string" ||
      !vehicleStatuses.includes(status as Vehicle["status"])
    ) {
      throw Object.assign(new Error("A valid vehicle status is required."), {
        status: 400,
      });
    }
    updates.status = status as Vehicle["status"];
  }

  if ("registration" in body) {
    updates.registration = requiredString(body, "registration", 30);
  }
  if ("vehicleType" in body) {
    updates.vehicleType = requiredString(body, "vehicleType");
  }
  if ("payloadKg" in body) {
    updates.payloadKg = requiredNumber(body, "payloadKg", 1);
  }
  if ("cargoCategories" in body) {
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
    updates.cargoCategories = cargoValue as CargoCategory[];
  }
  if ("features" in body) {
    const featuresValue = body.features;
    if (
      !Array.isArray(featuresValue) ||
      featuresValue.length > 20 ||
      featuresValue.some((feature) => typeof feature !== "string")
    ) {
      throw Object.assign(new Error("Vehicle features must be a list of text values."), {
        status: 400,
      });
    }
    updates.features = (featuresValue as string[])
      .map((feature) => feature.trim())
      .filter(Boolean);
  }

  const photoUrl = optionalPhotoUrl(body);
  if (photoUrl !== undefined) {
    updates.photoUrl = photoUrl;
  }
  if ("rcNumber" in body && typeof body.rcNumber === "string") {
    const rc = body.rcNumber.trim().toUpperCase();
    updates.rcNumber = rc;
    updates.verified = rc.length >= 6;
  }

  if (Object.keys(updates).length === 0) {
    throw Object.assign(new Error("No valid vehicle updates provided."), {
      status: 400,
    });
  }

  const existing = await getDocument<Vehicle>("vehicles", vehicleId);
  if (!existing) {
    throw Object.assign(new Error("Vehicle was not found."), { status: 404 });
  }

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("vehicles")
    .updateOne({ _id: vehicleId }, { $set: updates });

  if ("status" in updates) {
    await createNotifications([existing.ownerId], {
      title: "Vehicle status updated",
      message: `${existing.vehicleType} (${existing.registration}) is now ${String(updates.status)}`,
      category: "vehicle",
      linkPath: "/vehicles",
    });
  }

  res.json(await getDocument<Vehicle>("vehicles", vehicleId));
});

app.delete("/api/vehicles/:id", async (req, res) => {
  const vehicleId = String(req.params.id);
  const existing = await getDocument<Vehicle>("vehicles", vehicleId);
  if (!existing) {
    throw Object.assign(new Error("Vehicle was not found."), { status: 404 });
  }

  const db = await connectToDatabase();
  const activeJourney = await db.collection<StoredDocument>("journeys").findOne({
    vehicleId,
    status: { $in: ["open", "full", "in_transit"] },
  });
  if (activeJourney) {
    throw Object.assign(
      new Error("Cannot delete a vehicle assigned to an active journey."),
      { status: 409 },
    );
  }

  await db.collection<StoredDocument>("vehicles").deleteOne({ _id: vehicleId });
  res.json({ deleted: true, id: vehicleId });
});

app.patch("/api/users/:id", async (req, res) => {
  const body = objectBody(req);
  const userId = String(req.params.id);
  const existing = await getDocument<User>("users", userId);
  if (!existing) {
    throw Object.assign(new Error("User profile was not found."), {
      status: 404,
    });
  }

  const photoUrl = optionalPhotoUrl(body);
  const profile: Record<string, unknown> = {
    name: requiredString(body, "name", 100),
    phone: requiredString(body, "phone", 40),
    homeRegion: requiredString(body, "homeRegion", 100),
  };
  if (photoUrl !== undefined) {
    profile.photoUrl = photoUrl;
  }

  const db = await connectToDatabase();
  await db
    .collection<StoredDocument>("users")
    .updateOne({ _id: userId }, { $set: profile });

  res.json(await getDocument<User>("users", userId));
});

app.get("/api/transports/availability", async (req, res) => {
  requireAuthenticatedFarmer(req);
  const district =
    typeof req.query.district === "string" ? req.query.district.trim() : "";
  const market =
    typeof req.query.market === "string" ? req.query.market.trim() : "";
  const weightRaw =
    typeof req.query.weightKg === "string" ? Number(req.query.weightKg) : undefined;
  const requiredWeightKg =
    weightRaw !== undefined && Number.isFinite(weightRaw) && weightRaw > 0
      ? weightRaw
      : undefined;

  const db = await connectToDatabase();
  res.json(
    await getMarketTransportAvailability(db, {
      district,
      market,
      requiredWeightKg,
    }),
  );
});

app.post("/api/transports/availability/batch", async (req, res) => {
  requireAuthenticatedFarmer(req);
  const body = objectBody(req);
  const targets = Array.isArray(body.targets)
    ? body.targets
        .filter(
          (item): item is { district: string; market: string; requiredWeightKg?: number } =>
            isRecord(item) &&
            typeof item.district === "string" &&
            typeof item.market === "string",
        )
        .slice(0, 50)
    : [];
  const db = await connectToDatabase();
  res.json({
    results: await getBatchMarketTransportAvailability(db, targets),
  });
});

app.get("/api/market-prices/my-products", async (req, res) => {
  const auth = requireAuthenticatedFarmer(req);
  const db = await connectToDatabase();
  const district =
    typeof req.query.district === "string" ? req.query.district.trim() : undefined;
  const market =
    typeof req.query.market === "string" ? req.query.market.trim() : undefined;
  res.json(
    await getFarmerProductMarketPrices(db, auth.userId, { district, market }),
  );
});

app.get("/api/market-prices/districts", async (_req, res) => {
  const db = await connectToDatabase();
  res.json({ districts: await getAvailableDistricts(db) });
});

app.get("/api/market-prices/markets", async (req, res) => {
  const db = await connectToDatabase();
  const district =
    typeof req.query.district === "string" ? req.query.district.trim() : undefined;
  res.json({ markets: await getAvailableMarkets(db, district || undefined) });
});

app.get("/api/market-prices/history", async (req, res) => {
  const commodity =
    typeof req.query.commodity === "string" ? req.query.commodity.trim() : "";
  if (!commodity) {
    throw Object.assign(new Error("commodity query parameter is required."), {
      status: 400,
    });
  }
  const district =
    typeof req.query.district === "string" ? req.query.district.trim() : undefined;
  const market =
    typeof req.query.market === "string" ? req.query.market.trim() : undefined;
  const db = await connectToDatabase();
  res.json(await getCommodityHistory(db, { commodity, district, market }));
});

app.post("/api/market-prices/refresh", async (req, res) => {
  requireAuthenticatedFarmer(req);
  const rate = canTriggerManualRefresh();
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSeconds));
    throw Object.assign(
      new Error(
        `Please wait ${rate.retryAfterSeconds}s before refreshing market prices again.`,
      ),
      { status: 429 },
    );
  }

  markManualRefreshTriggered();
  const db = await connectToDatabase();
  const body = isRecord(req.body) ? req.body : {};
  const district =
    typeof body.district === "string" ? body.district.trim() : undefined;
  const market =
    typeof body.market === "string" ? body.market.trim() : undefined;
  const result = await syncTamilNaduMarketPrices(db, {
    district: district || undefined,
    market: market || undefined,
  });
  res.json(result);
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
  getRedisClient();
});

async function shutdown(): Promise<void> {
  stopDailyMarketPriceScheduler();
  server.close(async () => {
    await closeDatabase();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

void connectToDatabase()
  .then((db) => startDailyMarketPriceScheduler(db))
  .catch((error: unknown) => {
    console.error(
      "Failed to connect to MongoDB:",
      error instanceof Error ? error.message : "Unknown connection error.",
    );
    process.exitCode = 1;
    server.close(() => void closeDatabase());
  });
