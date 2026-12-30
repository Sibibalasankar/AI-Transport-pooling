import type { Db, Document } from "mongodb";
import type {
  Booking,
  CargoCategory,
  Coordinate,
  Farmer,
  Journey,
  LoadRequest,
  User,
  Vehicle,
} from "../src/models.js";

type StoredDocument = Document & { _id: string };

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

function findCoords(label: string): Coordinate | null {
  const normalized = label.trim().toLowerCase();
  for (const [key, coords] of Object.entries(cityCoordinates)) {
    if (normalized.includes(key)) return coords;
  }
  return null;
}

function haversineKm(a: Coordinate, b: Coordinate): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}

export interface JourneyMatchResult {
  journeyId: string;
  score: number;
  proportionalPrice: number;
  reasons: string[];
  driverName: string;
  vehicleType: string;
}

export async function matchJourneysForLoad(
  db: Db,
  input: {
    pickup: string;
    destination: string;
    cargoCategory: CargoCategory;
    weightKg: number;
  },
): Promise<JourneyMatchResult[]> {
  const [journeys, vehicles, users] = await Promise.all([
    db
      .collection<StoredDocument>("journeys")
      .find({ status: "open" }, { projection: { _id: 0 } })
      .toArray() as unknown as Promise<Journey[]>,
    db
      .collection<StoredDocument>("vehicles")
      .find({}, { projection: { _id: 0 } })
      .toArray() as unknown as Promise<Vehicle[]>,
    db
      .collection<StoredDocument>("users")
      .find({}, { projection: { _id: 0 } })
      .toArray() as unknown as Promise<User[]>,
  ]);

  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const from = input.pickup.trim().toLowerCase();
  const to = input.destination.trim().toLowerCase();
  const isPerishable =
    input.cargoCategory === "vegetables" || input.cargoCategory === "fruit";

  const results: JourneyMatchResult[] = [];

  for (const journey of journeys) {
    if (journey.remainingCapacityKg < input.weightKg) continue;

    let score = 20;
    const reasons: string[] = [];

    const fromIdx = from
      ? journey.route.findIndex((stop) => stop.toLowerCase().includes(from))
      : -1;
    const toIdx = to
      ? journey.route.findIndex(
          (stop, idx) => idx > fromIdx && stop.toLowerCase().includes(to),
        )
      : -1;

    if (from && to && fromIdx >= 0 && toIdx > fromIdx) {
      score += 40;
      reasons.push("Direct route stop match");
    } else if (
      (from && fromIdx >= 0) ||
      (to && journey.route.some((s) => s.toLowerCase().includes(to)))
    ) {
      score += 20;
      reasons.push("Partial route overlap");
    }

    if (journey.cargoCategories.includes(input.cargoCategory)) {
      score += 20;
      reasons.push(`Supports ${input.cargoCategory}`);
    }

    const vehicle = vehicleMap.get(journey.vehicleId);
    if (
      isPerishable &&
      vehicle &&
      (vehicle.vehicleType.toLowerCase().includes("refrigerated") ||
        vehicle.features.some((f) => f.toLowerCase().includes("covered")))
    ) {
      score += 12;
      reasons.push("Protected/cold-chain vehicle for perishable produce");
    }

    const fillRatio =
      journey.capacityKg > 0 ? input.weightKg / journey.remainingCapacityKg : 0;
    if (fillRatio >= 0.4 && fillRatio <= 1) {
      score += 8;
      reasons.push("Optimal space utilization");
    }

    const proportionalPrice =
      journey.capacityKg > 0
        ? Math.max(
            1,
            Math.round((journey.priceEstimate * input.weightKg) / journey.capacityKg),
          )
        : journey.priceEstimate;

    const driver = userMap.get(journey.driverId);

    results.push({
      journeyId: journey.id,
      score: Math.min(100, score),
      proportionalPrice,
      reasons,
      driverName: driver?.name ?? "Driver",
      vehicleType: vehicle?.vehicleType ?? "Transport vehicle",
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

export async function suggestTransportPrice(
  db: Db,
  input: {
    pickup: string;
    destination: string;
    cargoCategory: CargoCategory;
    weightKg: number;
  },
): Promise<{
  recommendedPrice: number;
  minPrice: number;
  maxPrice: number;
  estimatedDistanceKm: number;
  reasoning: string;
}> {
  const fromCoords = findCoords(input.pickup);
  const toCoords = findCoords(input.destination);
  const estimatedDistanceKm =
    fromCoords && toCoords
      ? Math.max(25, Math.round(haversineKm(fromCoords, toCoords) * 1.18))
      : 120;

  const journeys = (await db
    .collection<StoredDocument>("journeys")
    .find({}, { projection: { _id: 0 } })
    .toArray()) as unknown as Journey[];

  const rateSamples = journeys
    .filter((j) => j.capacityKg > 0 && j.priceEstimate > 0)
    .map((j) => j.priceEstimate / j.capacityKg);
  const avgRatePerKg =
    rateSamples.length > 0
      ? rateSamples.reduce((a, b) => a + b, 0) / rateSamples.length
      : 2.2;

  const distanceFactor = Math.max(0.7, Math.min(2.2, estimatedDistanceKm / 140));
  const categoryFactor =
    input.cargoCategory === "vegetables" || input.cargoCategory === "fruit"
      ? 1.12
      : 1.0;

  const recommendedPrice = Math.max(
    250,
    Math.round(
      (input.weightKg * avgRatePerKg * distanceFactor * categoryFactor) / 50,
    ) * 50,
  );
  const minPrice = Math.max(200, Math.round((recommendedPrice * 0.85) / 50) * 50);
  const maxPrice = Math.round((recommendedPrice * 1.15) / 50) * 50;

  return {
    recommendedPrice,
    minPrice,
    maxPrice,
    estimatedDistanceKm,
    reasoning: `Based on ~${estimatedDistanceKm} km route, ${input.weightKg} kg ${input.cargoCategory}, and pooled vehicle rates.`,
  };
}

export async function answerWithRag(
  db: Db,
  input: {
    question: string;
    userId?: string;
    lang?: "en" | "ta";
    history?: Array<{ role: "user" | "assistant"; text: string }>;
  },
): Promise<{
  text: string;
  action?: { label: string; path: string };
  source: "gemini-rag" | "local-rag";
}> {
  const lang = input.lang === "ta" ? "ta" : "en";
  const [users, farmers, vehicles, loadRequests, journeys, bookings, trackingUpdates] =
    await Promise.all([
      db
        .collection<StoredDocument>("users")
        .find({}, { projection: { _id: 0, photoUrl: 0 } })
        .toArray() as unknown as Promise<User[]>,
      db
        .collection<StoredDocument>("farmers")
        .find({}, { projection: { _id: 0, photoUrl: 0 } })
        .toArray() as unknown as Promise<Farmer[]>,
      db
        .collection<StoredDocument>("vehicles")
        .find({}, { projection: { _id: 0, photoUrl: 0 } })
        .toArray() as unknown as Promise<Vehicle[]>,
      db
        .collection<StoredDocument>("loadRequests")
        .find({}, { projection: { _id: 0 } })
        .toArray() as unknown as Promise<LoadRequest[]>,
      db
        .collection<StoredDocument>("journeys")
        .find({}, { projection: { _id: 0 } })
        .toArray() as unknown as Promise<Journey[]>,
      db
        .collection<StoredDocument>("bookings")
        .find({}, { projection: { _id: 0 } })
        .toArray() as unknown as Promise<Booking[]>,
      db
        .collection<StoredDocument>("trackingUpdates")
        .find({}, { projection: { _id: 0 } })
        .toArray(),
    ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const vehicleMap = new Map(vehicles.map((v) => [v.id, v]));
  const activeUser =
    users.find((u) => u.id === input.userId) ?? farmers[0] ?? users[0];

  const ragContext = {
    domainRules: {
      purpose: "Agricultural transport pooling for farmers and drivers in Tamil Nadu.",
      cargoGuidance:
        "Vegetables and fruit are perishable and best matched with refrigerated or covered vehicles; grains fit open goods vehicles.",
      pricingRule:
        "Bookings share cost proportionally by weightKg / journey.capacityKg.",
      actionsAvailable:
        "Farmers can post loads (/loads), find transport (/find-transport), track goods (/tracking), and contact drivers (/contacts). Drivers can pick up loads (/loads), manage routes (/provider/journeys), manage vehicles (/vehicles), and update tracking.",
    },
    activeUser: activeUser
      ? {
          id: activeUser.id,
          name: activeUser.name,
          role: activeUser.role,
          region: activeUser.homeRegion,
        }
      : null,
    journeys: journeys.map((j) => {
      const driver = userMap.get(j.driverId);
      const vehicle = vehicleMap.get(j.vehicleId);
      return {
        id: j.id,
        driverName: driver?.name ?? "Driver",
        driverPhone: driver?.phone,
        vehicleType: vehicle?.vehicleType,
        registration: vehicle?.registration,
        route: j.route,
        departureAt: j.departureAt,
        capacityKg: j.capacityKg,
        remainingCapacityKg: j.remainingCapacityKg,
        priceEstimate: j.priceEstimate,
        cargoCategories: j.cargoCategories,
        status: j.status,
      };
    }),
    loadRequests: loadRequests.map((l) => ({
      id: l.id,
      farmerName: userMap.get(l.farmerId)?.name ?? "Farmer",
      cargoLabel: l.cargoLabel,
      cargoCategory: l.cargoCategory,
      route: `${l.pickup} -> ${l.destination}`,
      weightKg: l.weightKg,
      status: l.status,
      budget: l.budget,
      requestedDate: l.requestedDate,
    })),
    bookings: bookings.map((b) => ({
      id: b.id,
      journeyId: b.journeyId,
      loadRequestId: b.loadRequestId,
      weightKg: b.weightKg,
      status: b.status,
      priceEstimate: b.priceEstimate,
    })),
    trackingUpdates: trackingUpdates.map((t) => ({
      bookingId: t.bookingId,
      currentArea: t.currentArea,
      eta: t.eta,
      progressPercent: t.progressPercent,
      routeLabels: t.routeLabels,
    })),
  };

  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15_000);
      const systemPrompt = [
        "You are Fieldfare Assistant, a domain-specific RAG assistant for agricultural transport pooling.",
        `Always respond in ${lang === "ta" ? "Tamil (தமிழ்)" : "English"}.`,
        "Use ONLY the retrieved database context and domainRules below. Never invent routes, prices, drivers, or statuses.",
        "If the user asks an off-topic question (such as general coding, Python, math, or unrelated trivia), politely decline and explain that you only assist with Fieldfare agricultural transport pooling (routes, loads, bookings, pricing, vehicles, and tracking).",
        "Format `text` to be easy to scan: start with a short 1-line summary, then list each item on its own line starting with '• ' (use '\\n' between lines). Avoid long raw paragraphs.",
        "Return valid JSON with keys: text (string), actionPath (optional string: '/', '/find-transport', '/loads', '/bookings', '/tracking', '/provider/journeys', '/vehicles', '/contacts', '/profile'), actionLabel (optional string).",
        `Retrieved Context: ${JSON.stringify(ragContext)}`,
      ].join("\n");

      const historyText =
        input.history && input.history.length > 0
          ? `\nRecent conversation:\n${input.history
              .slice(-8)
              .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
              .join("\n")}\n`
          : "";

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: `${systemPrompt}${historyText}\nUser question: ${input.question}`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        },
      );
      clearTimeout(timeout);

      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            text?: string;
            actionPath?: string;
            actionLabel?: string;
          };
          if (parsed.text) {
            return {
              text: parsed.text,
              action:
                parsed.actionPath && parsed.actionLabel
                  ? { label: parsed.actionLabel, path: parsed.actionPath }
                  : undefined,
              source: "gemini-rag",
            };
          }
        }
      } else {
        console.warn("Gemini RAG response error:", response.status);
      }
    } catch (err) {
      console.warn(
        "Gemini RAG fallback triggered:",
        err instanceof Error ? err.message : "Unknown error",
      );
    }
  }

  // Deterministic Database-Grounded Fallback
  const q = input.question.toLowerCase();
  const openJourneys = ragContext.journeys.filter((j) => j.status === "open");
  const openLoads = ragContext.loadRequests.filter((l) => l.status === "open");
  const inTransitBookings = ragContext.bookings.filter((b) => b.status === "in_transit");
  const inTransitLoads = ragContext.loadRequests.filter((l) => l.status === "in_transit");

  if (/track|where|eta|location|எங்கே|கண்காணி/.test(q)) {
    const count = inTransitBookings.length + inTransitLoads.length;
    return {
      text:
        lang === "ta"
          ? `தற்போது ${count} பயணம்/பொருள் போக்குவரத்தில் உள்ளது. நேரடி வரைபடத்தைப் பார்க்க கண்காணிப்பு பக்கத்தைத் திறக்கவும்.`
          : `There ${count === 1 ? "is" : "are"} currently ${count} item(s) in transit. Open Live tracking to view the route and progress.`,
      action: {
        label: lang === "ta" ? "கண்காணிப்பைத் திற" : "Open tracking",
        path: "/tracking",
      },
      source: "local-rag",
    };
  }

  if (/price|cost|budget|rate|விலை|கட்டணம்/.test(q)) {
    const avg =
      openJourneys.length > 0
        ? Math.round(
            openJourneys.reduce((s, j) => s + j.priceEstimate, 0) /
              openJourneys.length,
          )
        : 1200;
    return {
      text:
        lang === "ta"
          ? `திறந்த வழித்தடங்களின் சராசரி பகிர்வு கட்டணம் ₹${avg} ஆகும். சுமை பதிவிடும்போது AI கட்டண பரிந்துரையைப் பயன்படுத்தலாம்.`
          : `Current open routes average ₹${avg} per full slot. You can use the AI fare estimator inside Post a load for an exact weight-based estimate.`,
      action: {
        label: lang === "ta" ? "பொருள் பதிவிடு" : "My products",
        path: "/loads",
      },
      source: "local-rag",
    };
  }

  if (/load|produce|crop|பொருள்|சுமை/.test(q)) {
    return {
      text:
        lang === "ta"
          ? `தற்போது ${openLoads.length} திறந்த விளைபொருள் கோரிக்கைகள் உள்ளன.`
          : `There are currently ${openLoads.length} open load request(s) ready for transport matching.`,
      action: {
        label: lang === "ta" ? "பொருட்களைக் காண்க" : "View loads",
        path: "/loads",
      },
      source: "local-rag",
    };
  }

  return {
    text:
      lang === "ta"
        ? `தற்போது ${openJourneys.length} திறந்த வழித்தடங்களும் ${openLoads.length} திறந்த சுமைகளும் உள்ளன. எதில் உதவ வேண்டும்?`
        : `There are ${openJourneys.length} open transport routes and ${openLoads.length} open load requests. Ask me about routes, bookings, prices, or tracking.`,
    action: {
      label: lang === "ta" ? "வாகனம் தேடு" : "Find transport",
      path: "/find-transport",
    },
    source: "local-rag",
  };
}

export async function inspectPhotoWithAi(input: {
  imageDataUrl: string;
  kind: "vehicle" | "produce";
}): Promise<{
  vehicleType?: string;
  cargoCategory?: CargoCategory;
  cargoLabel?: string;
  features?: string[];
  summary: string;
}> {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(
    input.imageDataUrl,
  );
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && match) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      const prompt =
        input.kind === "vehicle"
          ? 'Analyze this transport vehicle photo. Return JSON with keys: vehicleType (one of "Covered mini truck", "Open goods vehicle", "Refrigerated van", "Small cargo auto"), cargoCategory (one of "vegetables", "grains", "fruit", "mixed"), features (array of short strings like "Covered cargo", "Easy loading", "Temperature controlled"), summary (1 short sentence).'
          : 'Analyze this agricultural produce photo. Return JSON with keys: cargoLabel (short produce name), cargoCategory (one of "vegetables", "grains", "fruit", "mixed"), summary (1 short sentence).';

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  { text: prompt },
                  {
                    inlineData: {
                      mimeType: match[1],
                      data: match[2],
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        },
      );
      clearTimeout(timeout);

      if (response.ok) {
        const data = (await response.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string }> };
          }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            vehicleType?: string;
            cargoCategory?: CargoCategory;
            cargoLabel?: string;
            features?: string[];
            summary?: string;
          };
          if (parsed.summary) {
            return {
              ...parsed,
              summary: parsed.summary,
            };
          }
        }
      }
    } catch {
      // Fall through to default suggestion
    }
  }

  return input.kind === "vehicle"
    ? {
        vehicleType: "Covered mini truck",
        cargoCategory: "vegetables",
        features: ["Covered cargo", "Easy loading"],
        summary: "Detected transport vehicle suitable for covered agricultural loads.",
      }
    : {
        cargoLabel: "Fresh produce",
        cargoCategory: "vegetables",
        summary: "Detected agricultural produce ready for transport.",
      };
}
