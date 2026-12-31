import type { Collection, Db } from "mongodb";
import type {
  Farmer,
  FarmerProductMarketPrice,
  LoadRequest,
  MarketPriceChange,
  MarketPriceHistoryResponse,
  MarketPriceRecord,
  MyProductsMarketPricesResponse,
} from "../src/models.js";
import { getBatchMarketTransportAvailability } from "./transports.js";

const DEFAULT_API_URL = "https://api.dharun.dev/v1/mandi";
const DEFAULT_STATE = "Tamil Nadu";
const DEFAULT_SOURCE = "India Mandi API (Agmarknet)";
const SYNC_META_ID = "tamil-nadu-mandi-sync";
const MAX_LIMIT = 1000;
const COMMODITY_BATCH_CONCURRENCY = 4;
const BATCH_DELAY_MS = 150;
const REQUEST_TIMEOUT_MS = 15_000;
const MAX_RETRIES = 2;
const MANUAL_REFRESH_COOLDOWN_MS = 60_000;
const SCHEDULER_POLL_MS = 5 * 60 * 1000;

/**
 * Centralized master list of all 38 official Tamil Nadu districts (alphabetical)
 * mapped to known spelling variants used by the external mandi API and user profiles.
 */
export const TAMIL_NADU_DISTRICTS_MASTER: ReadonlyArray<{
  official: string;
  aliases: readonly string[];
}> = [
  { official: "Ariyalur", aliases: ["Ariyalur"] },
  { official: "Chengalpattu", aliases: ["Chengalpattu", "Chengalpet"] },
  { official: "Chennai", aliases: ["Chennai", "Chennai Koyambedu"] },
  { official: "Coimbatore", aliases: ["Coimbatore"] },
  { official: "Cuddalore", aliases: ["Cuddalore"] },
  { official: "Dharmapuri", aliases: ["Dharmapuri"] },
  { official: "Dindigul", aliases: ["Dindigul"] },
  { official: "Erode", aliases: ["Erode"] },
  { official: "Kallakurichi", aliases: ["Kallakurichi"] },
  { official: "Kancheepuram", aliases: ["Kancheepuram", "Kanchipuram"] },
  { official: "Kanniyakumari", aliases: ["Kanniyakumari", "Kannyiakumari", "Kanyakumari"] },
  { official: "Karur", aliases: ["Karur"] },
  { official: "Krishnagiri", aliases: ["Krishnagiri"] },
  { official: "Madurai", aliases: ["Madurai"] },
  { official: "Mayiladuthurai", aliases: ["Mayiladuthurai"] },
  { official: "Nagapattinam", aliases: ["Nagapattinam"] },
  { official: "Namakkal", aliases: ["Namakkal"] },
  { official: "Nilgiris", aliases: ["Nilgiris", "The Nilgiris", "Ooty"] },
  { official: "Perambalur", aliases: ["Perambalur"] },
  { official: "Pudukkottai", aliases: ["Pudukkottai"] },
  { official: "Ramanathapuram", aliases: ["Ramanathapuram"] },
  { official: "Ranipet", aliases: ["Ranipet"] },
  { official: "Salem", aliases: ["Salem"] },
  { official: "Sivaganga", aliases: ["Sivaganga", "Sivagangai"] },
  { official: "Tenkasi", aliases: ["Tenkasi", "Thenkasi"] },
  { official: "Thanjavur", aliases: ["Thanjavur"] },
  { official: "Theni", aliases: ["Theni"] },
  { official: "Thoothukudi", aliases: ["Thoothukudi", "Tuticorin"] },
  { official: "Tiruchirappalli", aliases: ["Tiruchirappalli", "Thiruchirappalli", "Trichy"] },
  { official: "Tirunelveli", aliases: ["Tirunelveli"] },
  { official: "Tirupathur", aliases: ["Tirupathur", "Thirupathur"] },
  { official: "Tiruppur", aliases: ["Tiruppur", "Thiruppur"] },
  { official: "Tiruvallur", aliases: ["Tiruvallur", "Thiruvallur"] },
  { official: "Tiruvannamalai", aliases: ["Tiruvannamalai", "Thiruvannamalai"] },
  { official: "Tiruvarur", aliases: ["Tiruvarur", "Thiruvarur"] },
  { official: "Vellore", aliases: ["Vellore"] },
  { official: "Viluppuram", aliases: ["Viluppuram", "Villupuram"] },
  { official: "Virudhunagar", aliases: ["Virudhunagar"] },
];

const DISTRICT_ALIAS_TO_OFFICIAL = new Map<string, string>();
const DISTRICT_OFFICIAL_TO_ALIASES = new Map<string, readonly string[]>();

for (const entry of TAMIL_NADU_DISTRICTS_MASTER) {
  DISTRICT_OFFICIAL_TO_ALIASES.set(entry.official, entry.aliases);
  DISTRICT_ALIAS_TO_OFFICIAL.set(entry.official.toLowerCase(), entry.official);
  for (const alias of entry.aliases) {
    DISTRICT_ALIAS_TO_OFFICIAL.set(alias.toLowerCase(), entry.official);
  }
}

export function resolveOfficialDistrict(input: string): string | null {
  const clean = input.trim().toLowerCase();
  if (!clean) return null;
  return DISTRICT_ALIAS_TO_OFFICIAL.get(clean) ?? null;
}

export function getDistrictQueryValues(officialDistrict: string): string[] {
  const aliases = DISTRICT_OFFICIAL_TO_ALIASES.get(officialDistrict);
  return aliases ? [...aliases] : [officialDistrict];
}

interface MandiRawRecord {
  date?: unknown;
  arrival_date?: unknown;
  state?: unknown;
  district?: unknown;
  market?: unknown;
  commodity?: unknown;
  variety?: unknown;
  grade?: unknown;
  min_price?: unknown;
  max_price?: unknown;
  modal_price?: unknown;
}

interface MandiMetaSource {
  name?: unknown;
  attribution?: unknown;
}

interface MandiApiResponse {
  data?: unknown;
  meta?: {
    total?: unknown;
    note?: unknown;
    source?: MandiMetaSource;
  };
  error?: {
    code?: unknown;
    message?: unknown;
  };
}

interface MandiCommoditiesResponse {
  data?: Array<{
    commodity?: unknown;
    markets?: unknown;
  }>;
}

interface MarketPriceSyncMeta {
  _id: string;
  lastSyncedAt: string | null;
  lastAttemptedAt: string | null;
  lastSyncSlotIst: string | null;
  lastError: string | null;
  recordsCount: number;
}

const COMMODITY_ALIASES: Record<string, string[]> = {
  tomato: ["tomato", "tomatoes", "nattu tomato", "hybrid tomato"],
  onion: ["onion", "onions", "small onion", "big onion", "shallot", "bellary onion", "onion green"],
  potato: ["potato", "potatoes"],
  carrot: ["carrot", "carrots"],
  banana: ["banana", "bananas", "banana - green", "nendran", "poovan", "robusta", "vazhai"],
  brinjal: ["brinjal", "eggplant", "aubergine", "kathirikai"],
  "bhindi(ladies finger)": ["bhindi", "ladies finger", "lady finger", "okra", "vendakkai"],
  cabbage: ["cabbage", "muttaikose"],
  cauliflower: ["cauliflower"],
  beans: ["beans", "french beans", "cluster beans", "beans (whole)"],
  beetroot: ["beetroot", "beet root"],
  raddish: ["radish", "raddish", "mullangi"],
  drumstick: ["drumstick", "moringa", "murungakkai"],
  "bitter gourd": ["bitter gourd", "bittergourd", "pavakkai"],
  "bottle gourd": ["bottle gourd", "bottlegourd", "sorakkai"],
  "snake gourd": ["snake gourd", "snakegourd", "pudalangai"],
  "ridge gourd": ["ridge gourd", "ridgegourd", "peerkangai", "ridgeguard(tori)"],
  ashgourd: ["ashgourd", "ash gourd", "poosanikai"],
  pumpkin: ["pumpkin", "parangikai"],
  "green chilli": ["green chilli", "green chillies", "chilli", "chillies", "chilly", "chilli red"],
  capsicum: ["capsicum", "bell pepper"],
  garlic: ["garlic", "poondu"],
  "ginger(green)": ["ginger", "green ginger", "ginger(dry)"],
  lemon: ["lemon", "lime"],
  mango: ["mango", "mangoes", "mango (raw-ripe)"],
  guava: ["guava", "koyya"],
  papaya: ["papaya", "papaya (raw)"],
  "water melon": ["watermelon", "water melon", "tarbooj"],
  pomegranate: ["pomegranate", "pomegranates", "mathulai"],
  apple: ["apple", "apples"],
  orange: ["orange", "oranges", "mousambi(sweet lime)"],
  grapes: ["grape", "grapes"],
  pineapple: ["pineapple", "pineapples"],
  sapota: ["sapota", "chikoo"],
  coconut: ["coconut", "coconuts", "tender coconut"],
  amaranthus: ["amaranthus", "keerai", "spinach"],
  "coriander(leaves)": ["coriander", "coriander leaves", "kothamalli"],
  "curry leaves": ["curry leaves", "karuveppilai"],
  "chow chow": ["chow chow", "chayote"],
  tapioca: ["tapioca", "maravalli"],
  "sweet potato": ["sweet potato", "sarkarai valli"],
  "amla(nelli kai)": ["amla", "nelli kai", "gooseberry"],
};

const ALIAS_TO_CANONICAL = new Map<string, string>();
for (const [canonical, aliases] of Object.entries(COMMODITY_ALIASES)) {
  for (const alias of aliases) {
    ALIAS_TO_CANONICAL.set(normalizeText(alias), canonical);
  }
}

let activeSyncPromise: Promise<SyncResult> | null = null;
let lastManualRefreshMs = 0;
let schedulerTimer: NodeJS.Timeout | null = null;

export interface SyncResult {
  syncedAt: string | null;
  upsertedCount: number;
  fetchedCount: number;
  isStale: boolean;
  error: string | null;
}

function getApiBaseUrl(): string {
  const raw = process.env.MARKET_PRICE_API_URL ?? DEFAULT_API_URL;
  return raw.trim().replace(/\/+$/, "") || DEFAULT_API_URL;
}

function getConfiguredState(): string {
  const raw = process.env.MARKET_PRICE_STATE ?? DEFAULT_STATE;
  return raw.trim() || DEFAULT_STATE;
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("&", " and ")
    .replace(/[^a-z0-9()]+/g, " ")
    .trim();
}

function singularizeToken(value: string): string {
  const clean = normalizeText(value);
  if (clean.endsWith("ies") && clean.length > 4) {
    return `${clean.slice(0, -3)}y`;
  }
  if (clean.endsWith("oes") && clean.length > 4) {
    return clean.slice(0, -2);
  }
  if (clean.endsWith("s") && !clean.endsWith("ss") && clean.length > 3) {
    return clean.slice(0, -1);
  }
  return clean;
}

function parseReportedDateToIso(rawDate: string): string | null {
  const trimmed = rawDate.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }
  const ddmmyyyy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) {
    const [, dd, mm, yyyy] = ddmmyyyy;
    return `${yyyy}-${mm}-${dd}`;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}

function parseNumericPrice(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isFinite(value) && value > 0 ? value : null;
  }
  if (typeof value === "string") {
    const num = Number(value.trim());
    return Number.isFinite(num) && num > 0 ? num : null;
  }
  return null;
}

export function quintalToKg(pricePerQuintal: number | null): number | null {
  if (pricePerQuintal === null || !Number.isFinite(pricePerQuintal) || pricePerQuintal <= 0) {
    return null;
  }
  return Number((pricePerQuintal / 100).toFixed(2));
}

function detectOriginalUnit(note: unknown): { unit: string; isPerKg: boolean } {
  if (typeof note === "string") {
    const lower = note.toLowerCase();
    if (lower.includes("quintal") || lower.includes("100 kg")) {
      return { unit: "INR/Quintal", isPerKg: false };
    }
    if (lower.includes("per kg") || lower.includes("kilogram")) {
      return { unit: "INR/Kg", isPerKg: true };
    }
  }
  return { unit: "INR/Quintal", isPerKg: false };
}

function getIstParts(date = new Date()): { dateStr: string; hour: number } {
  const dateStr = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const hour = Number(hourStr) % 24;
  return { dateStr, hour };
}

/**
 * Returns the active IST sync slot for 06:00, 12:00, and 18:00 Asia/Kolkata.
 */
function getCurrentIstSlot(date = new Date()): string {
  const { dateStr, hour } = getIstParts(date);
  if (hour >= 18) return `${dateStr}#18`;
  if (hour >= 12) return `${dateStr}#12`;
  if (hour >= 6) return `${dateStr}#06`;

  const prev = new Date(date.getTime() - 24 * 60 * 60 * 1000);
  const prevDateStr = getIstParts(prev).dateStr;
  return `${prevDateStr}#18`;
}

function sanitizeSyncError(err: unknown): string {
  if (err instanceof Error && err.message.trim()) {
    return err.message.trim();
  }
  return "Failed to fetch market prices from external API.";
}

function buildRecordId(parts: {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade: string;
  reportedDateIso: string;
}): string {
  return [
    normalizeText(parts.state),
    normalizeText(parts.district),
    normalizeText(parts.market),
    normalizeText(parts.commodity),
    normalizeText(parts.variety || "std"),
    normalizeText(parts.grade || "std"),
    parts.reportedDateIso,
  ].join("|");
}

function transformRecord(
  raw: MandiRawRecord,
  syncedAt: string,
  unitInfo: { unit: string; isPerKg: boolean },
  sourceLabel: string,
): MarketPriceRecord | null {
  const state = typeof raw.state === "string" ? raw.state.trim() : "";
  const district = typeof raw.district === "string" ? raw.district.trim() : "";
  const market = typeof raw.market === "string" ? raw.market.trim() : "";
  const commodity = typeof raw.commodity === "string" ? raw.commodity.trim() : "";
  const variety = typeof raw.variety === "string" && raw.variety.trim() ? raw.variety.trim() : "FAQ";
  const grade = typeof raw.grade === "string" && raw.grade.trim() ? raw.grade.trim() : "FAQ";
  const rawDate =
    typeof raw.date === "string"
      ? raw.date.trim()
      : typeof raw.arrival_date === "string"
        ? raw.arrival_date.trim()
        : "";

  if (!state || !district || !market || !commodity || !rawDate) {
    return null;
  }

  const reportedDateIso = parseReportedDateToIso(rawDate);
  if (!reportedDateIso) return null;

  const minRaw = parseNumericPrice(raw.min_price);
  const maxRaw = parseNumericPrice(raw.max_price);
  const modalRaw = parseNumericPrice(raw.modal_price);

  if (modalRaw === null && minRaw === null && maxRaw === null) {
    return null;
  }

  const minPricePerKg = unitInfo.isPerKg ? minRaw : quintalToKg(minRaw);
  const maxPricePerKg = unitInfo.isPerKg ? maxRaw : quintalToKg(maxRaw);
  const modalPricePerKg = unitInfo.isPerKg ? modalRaw : quintalToKg(modalRaw);

  const id = buildRecordId({
    state,
    district,
    market,
    commodity,
    variety,
    grade,
    reportedDateIso,
  });

  return {
    id,
    state,
    district,
    market,
    commodity,
    normalizedCommodity: normalizeText(commodity),
    variety,
    grade,
    arrivalDate: rawDate,
    reportedDateIso,
    originalUnit: unitInfo.unit,
    minPricePerQuintal: unitInfo.isPerKg ? null : minRaw,
    maxPricePerQuintal: unitInfo.isPerKg ? null : maxRaw,
    modalPricePerQuintal: unitInfo.isPerKg ? null : modalRaw,
    minPricePerKg,
    maxPricePerKg,
    modalPricePerKg,
    source: sourceLabel,
    syncedAt,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJsonWithRetry<T>(url: URL): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: { Accept: "application/json" },
      });

      if (response.status === 429) {
        if (attempt < MAX_RETRIES) {
          await sleep(800 * (attempt + 1));
          continue;
        }
        throw new Error("Market price API rate limit reached. Please try again later.");
      }

      if (response.status >= 500) {
        if (attempt < MAX_RETRIES) {
          await sleep(500 * (attempt + 1));
          continue;
        }
        throw new Error(`Market price API returned status ${response.status}.`);
      }

      if (!response.ok) {
        throw new Error(`Market price API returned status ${response.status}.`);
      }

      return (await response.json()) as T;
    } catch (err) {
      lastError = err;
      const isAbortOrNetwork =
        err instanceof Error &&
        (err.name === "TimeoutError" ||
          err.name === "AbortError" ||
          err.message.includes("fetch"));
      if (isAbortOrNetwork && attempt < MAX_RETRIES) {
        await sleep(500 * (attempt + 1));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("Market price API request failed.");
}

async function fetchMandiQuery(options: {
  state: string;
  district?: string;
  market?: string;
  commodity?: string;
  limit?: number;
}): Promise<{
  records: MandiRawRecord[];
  unitInfo: { unit: string; isPerKg: boolean };
  sourceLabel: string;
}> {
  const url = new URL(getApiBaseUrl());
  url.searchParams.set("state", options.state);
  url.searchParams.set("limit", String(options.limit ?? MAX_LIMIT));
  if (options.district) url.searchParams.set("district", options.district);
  if (options.market) url.searchParams.set("market", options.market);
  if (options.commodity) url.searchParams.set("commodity", options.commodity);

  const payload = await fetchJsonWithRetry<MandiApiResponse>(url);

  if (payload.error?.message) {
    throw new Error(String(payload.error.message));
  }
  if (!Array.isArray(payload.data)) {
    throw new Error("Unexpected market price API response format.");
  }

  const unitInfo = detectOriginalUnit(payload.meta?.note);
  const sourceLabel = DEFAULT_SOURCE;

  return {
    records: payload.data as MandiRawRecord[],
    unitInfo,
    sourceLabel,
  };
}

async function fetchStateCommodities(state: string): Promise<string[]> {
  const url = new URL(`${getApiBaseUrl()}/commodities`);
  url.searchParams.set("state", state);
  const payload = await fetchJsonWithRetry<MandiCommoditiesResponse>(url);
  if (!Array.isArray(payload.data)) {
    throw new Error("Unexpected commodities list format from market price API.");
  }
  return payload.data
    .map((entry) => (typeof entry.commodity === "string" ? entry.commodity.trim() : ""))
    .filter((name) => name.length > 0);
}

/**
 * Provider-isolated fetcher for India Mandi Prices API.
 * When no district/commodity filter is supplied, fetches the state's active commodities
 * and queries each commodity (up to 1000 records each) so all state markets are covered
 * despite the upstream endpoint's 1000-record per-request cap.
 */
async function fetchAllRecordsFromProvider(
  syncedAt: string,
  filters?: { district?: string; market?: string; commodity?: string },
): Promise<MarketPriceRecord[]> {
  const state = getConfiguredState();
  const deduped = new Map<string, MarketPriceRecord>();

  if (filters?.district || filters?.commodity) {
    const districtVariants = filters.district
      ? getDistrictQueryValues(resolveOfficialDistrict(filters.district) ?? filters.district)
      : [undefined];

    for (const districtVariant of districtVariants) {
      const { records, unitInfo, sourceLabel } = await fetchMandiQuery({
        state,
        district: districtVariant,
        market: filters.market,
        commodity: filters.commodity,
        limit: MAX_LIMIT,
      });
      for (const raw of records) {
        const item = transformRecord(raw, syncedAt, unitInfo, sourceLabel);
        if (item) deduped.set(item.id, item);
      }
      if (records.length > 0 && districtVariant) {
        break;
      }
    }
    return Array.from(deduped.values());
  }

  const commodities = await fetchStateCommodities(state);
  for (let i = 0; i < commodities.length; i += COMMODITY_BATCH_CONCURRENCY) {
    const batch = commodities.slice(i, i + COMMODITY_BATCH_CONCURRENCY);
    const results = await Promise.all(
      batch.map((commodity) =>
        fetchMandiQuery({ state, commodity, limit: MAX_LIMIT }),
      ),
    );
    for (const { records, unitInfo, sourceLabel } of results) {
      for (const raw of records) {
        const item = transformRecord(raw, syncedAt, unitInfo, sourceLabel);
        if (item) deduped.set(item.id, item);
      }
    }
    if (i + COMMODITY_BATCH_CONCURRENCY < commodities.length) {
      await sleep(BATCH_DELAY_MS);
    }
  }

  return Array.from(deduped.values());
}

function priceCollection(db: Db): Collection<MarketPriceRecord & { _id: string }> {
  return db.collection<MarketPriceRecord & { _id: string }>("marketPrices");
}

function metaCollection(db: Db): Collection<MarketPriceSyncMeta> {
  return db.collection<MarketPriceSyncMeta>("marketPriceSyncMeta");
}

export async function ensureMarketPriceIndexes(db: Db): Promise<void> {
  const col = priceCollection(db);
  await Promise.all([
    col.createIndex({ state: 1, district: 1, market: 1 }),
    col.createIndex({ normalizedCommodity: 1, reportedDateIso: -1 }),
    col.createIndex({ reportedDateIso: -1 }),
    col.createIndex({ district: 1, market: 1, normalizedCommodity: 1, reportedDateIso: -1 }),
  ]);
}

export async function syncTamilNaduMarketPrices(
  db: Db,
  filters?: { district?: string; market?: string; commodity?: string },
): Promise<SyncResult> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async (): Promise<SyncResult> => {
    const nowIso = new Date().toISOString();
    const metaCol = metaCollection(db);
    const existingMeta = await metaCol.findOne({ _id: SYNC_META_ID });

    try {
      const transformed = await fetchAllRecordsFromProvider(nowIso, filters);

      let upsertedCount = 0;
      if (transformed.length > 0) {
        const col = priceCollection(db);
        const result = await col.bulkWrite(
          transformed.map((record) => ({
            updateOne: {
              filter: { _id: record.id },
              update: { $set: { _id: record.id, ...record } },
              upsert: true,
            },
          })),
          { ordered: false },
        );
        upsertedCount = result.upsertedCount + result.modifiedCount;
      }

      const currentSlot = getCurrentIstSlot();
      await metaCol.updateOne(
        { _id: SYNC_META_ID },
        {
          $set: {
            lastSyncedAt: nowIso,
            lastAttemptedAt: nowIso,
            lastSyncSlotIst: currentSlot,
            lastError: null,
            recordsCount: transformed.length,
          },
        },
        { upsert: true },
      );

      return {
        syncedAt: nowIso,
        upsertedCount,
        fetchedCount: transformed.length,
        isStale: false,
        error: null,
      };
    } catch (err) {
      const safeError = sanitizeSyncError(err);
      await metaCol.updateOne(
        { _id: SYNC_META_ID },
        {
          $set: { lastAttemptedAt: nowIso, lastError: safeError },
          $setOnInsert: {
            lastSyncedAt: null,
            lastSyncSlotIst: null,
            recordsCount: 0,
          },
        },
        { upsert: true },
      );
      return {
        syncedAt: existingMeta?.lastSyncedAt ?? null,
        upsertedCount: 0,
        fetchedCount: 0,
        isStale: true,
        error: safeError,
      };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

export function canTriggerManualRefresh(): { allowed: boolean; retryAfterSeconds: number } {
  const elapsed = Date.now() - lastManualRefreshMs;
  if (elapsed < MANUAL_REFRESH_COOLDOWN_MS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.ceil((MANUAL_REFRESH_COOLDOWN_MS - elapsed) / 1000),
    };
  }
  return { allowed: true, retryAfterSeconds: 0 };
}

export function markManualRefreshTriggered(): void {
  lastManualRefreshMs = Date.now();
}

export async function startDailyMarketPriceScheduler(db: Db): Promise<void> {
  await ensureMarketPriceIndexes(db);

  const [meta, cachedCount] = await Promise.all([
    metaCollection(db).findOne({ _id: SYNC_META_ID }),
    priceCollection(db).countDocuments({ state: getConfiguredState() }),
  ]);

  const currentSlot = getCurrentIstSlot();
  const hasLegacyKeyError =
    typeof meta?.lastError === "string" &&
    meta.lastError.toLowerCase().includes("agmarknet api key");

  if (
    cachedCount === 0 ||
    !meta?.lastSyncedAt ||
    meta.lastSyncSlotIst !== currentSlot ||
    hasLegacyKeyError
  ) {
    void syncTamilNaduMarketPrices(db);
  }

  if (schedulerTimer) {
    clearInterval(schedulerTimer);
  }

  // Runs every 5 minutes to catch the 06:00, 12:00, and 18:00 Asia/Kolkata sync slots.
  schedulerTimer = setInterval(() => {
    void (async () => {
      try {
        const currentMeta = await metaCollection(db).findOne({ _id: SYNC_META_ID });
        const slot = getCurrentIstSlot();
        if (!currentMeta?.lastSyncSlotIst || currentMeta.lastSyncSlotIst !== slot) {
          await syncTamilNaduMarketPrices(db);
        }
      } catch (err) {
        console.error("[MarketPrices] Scheduled sync check failed:", sanitizeSyncError(err));
      }
    })();
  }, SCHEDULER_POLL_MS);
}

export function stopDailyMarketPriceScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

export function resolveCommodityTarget(productName: string): string {
  const norm = normalizeText(productName);
  const directAlias = ALIAS_TO_CANONICAL.get(norm);
  if (directAlias) return directAlias;

  const singular = singularizeToken(norm);
  const singularAlias = ALIAS_TO_CANONICAL.get(singular);
  if (singularAlias) return singularAlias;

  return singular;
}

function matchesCommodity(recordNorm: string, targetNorm: string): boolean {
  if (!recordNorm || !targetNorm) return false;
  if (recordNorm === targetNorm) return true;
  if (ALIAS_TO_CANONICAL.get(recordNorm) === targetNorm) return true;

  const baseName = recordNorm.replace(/\([^)]*\)/g, "").trim();
  if (baseName === targetNorm) return true;

  return false;
}

function computePriceChange(
  latest: MarketPriceRecord,
  sameMarketSeries: MarketPriceRecord[],
): MarketPriceChange | null {
  if (latest.modalPricePerKg === null) return null;

  const previous = sameMarketSeries.find(
    (entry) =>
      entry.reportedDateIso < latest.reportedDateIso &&
      entry.variety === latest.variety &&
      entry.market === latest.market &&
      entry.modalPricePerKg !== null,
  );

  if (!previous || previous.modalPricePerKg === null) {
    return null;
  }

  const diff = Number((latest.modalPricePerKg - previous.modalPricePerKg).toFixed(2));
  const percent =
    previous.modalPricePerKg > 0
      ? Number(((diff / previous.modalPricePerKg) * 100).toFixed(1))
      : 0;

  return {
    amountPerKg: diff,
    percent,
    previousDate: previous.arrivalDate,
    previousModalPricePerKg: previous.modalPricePerKg,
    direction: diff > 0 ? "up" : diff < 0 ? "down" : "flat",
  };
}

export async function getAvailableDistricts(_db?: Db): Promise<string[]> {
  return TAMIL_NADU_DISTRICTS_MASTER.map((entry) => entry.official);
}

export async function getAvailableMarkets(db: Db, district?: string): Promise<string[]> {
  const trimmed = district?.trim() ?? "";
  if (!trimmed) {
    return [];
  }

  const official = resolveOfficialDistrict(trimmed);
  if (!official) {
    throw Object.assign(new Error(`Unknown Tamil Nadu district: ${trimmed}`), {
      status: 400,
    });
  }

  const state = getConfiguredState();
  const variants = getDistrictQueryValues(official);
  const col = priceCollection(db);

  let rawMarkets = await col.distinct("market", {
    state,
    district: { $in: variants },
  });

  if (rawMarkets.length === 0) {
    try {
      const nowIso = new Date().toISOString();
      const fetched = await fetchAllRecordsFromProvider(nowIso, { district: official });
      if (fetched.length > 0) {
        await col.bulkWrite(
          fetched.map((record) => ({
            updateOne: {
              filter: { _id: record.id },
              update: { $set: { _id: record.id, ...record } },
              upsert: true,
            },
          })),
          { ordered: false },
        );
        rawMarkets = await col.distinct("market", {
          state,
          district: { $in: variants },
        });
      }
    } catch {
      // Fall back to empty list if upstream API is temporarily unreachable
    }
  }

  const unique = new Set<string>();
  for (const m of rawMarkets) {
    if (typeof m === "string" && m.trim()) {
      unique.add(m.trim());
    }
  }
  return Array.from(unique).sort((a, b) => a.localeCompare(b));
}

export async function getCommodityHistory(
  db: Db,
  params: { commodity: string; district?: string; market?: string; limit?: number },
): Promise<MarketPriceHistoryResponse> {
  const target = resolveCommodityTarget(params.commodity);
  const query: Record<string, unknown> = { state: getConfiguredState() };

  let officialDistrict = "";
  if (params.district?.trim()) {
    const resolved = resolveOfficialDistrict(params.district.trim());
    if (!resolved) {
      throw Object.assign(new Error(`Unknown Tamil Nadu district: ${params.district}`), {
        status: 400,
      });
    }
    officialDistrict = resolved;
    query.district = { $in: getDistrictQueryValues(resolved) };
  }
  if (params.market?.trim()) {
    query.market = params.market.trim();
  }

  const allRecords = await priceCollection(db)
    .find(query, { projection: { _id: 0 } })
    .sort({ reportedDateIso: -1, market: 1, variety: 1 })
    .limit(500)
    .toArray();

  const matched = allRecords
    .filter((r) => matchesCommodity(r.normalizedCommodity, target))
    .slice(0, params.limit ?? 30);

  return {
    commodity: params.commodity,
    district: officialDistrict,
    market: params.market?.trim() ?? "",
    records: matched,
  };
}

export async function getFarmerProductMarketPrices(
  db: Db,
  farmerId: string,
  options?: { district?: string; market?: string },
): Promise<MyProductsMarketPricesResponse> {
  const state = getConfiguredState();
  const districts = await getAvailableDistricts(db);

  const hasExplicitDistrict = options?.district !== undefined;
  const rawRequestedDistrict = options?.district?.trim() ?? "";
  let resolvedRequestedDistrict = "";
  if (rawRequestedDistrict) {
    const resolved = resolveOfficialDistrict(rawRequestedDistrict);
    if (!resolved) {
      throw Object.assign(new Error(`Unknown Tamil Nadu district: ${rawRequestedDistrict}`), {
        status: 400,
      });
    }
    resolvedRequestedDistrict = resolved;
  }

  const [farmer, farmerLoads, meta] = await Promise.all([
    db.collection<Farmer & { _id: string }>("farmers").findOne({ _id: farmerId }),
    db
      .collection<LoadRequest & { _id: string }>("loadRequests")
      .find({ farmerId }, { projection: { _id: 0 } })
      .toArray(),
    metaCollection(db).findOne({ _id: SYNC_META_ID }),
  ]);

  const produceLoads = farmerLoads.filter(
    (load) => load.cargoCategory === "fruit" || load.cargoCategory === "vegetables",
  );

  const uniqueProducts = new Map<
    string,
    {
      productName: string;
      cargoCategory: LoadRequest["cargoCategory"];
      target: string;
      weightKg?: number;
      loadRequestId?: string;
    }
  >();
  for (const load of produceLoads) {
    const label = load.cargoLabel.trim();
    if (!label) continue;
    const target = resolveCommodityTarget(label);
    const existing = uniqueProducts.get(target);
    if (!existing) {
      uniqueProducts.set(target, {
        productName: label,
        cargoCategory: load.cargoCategory,
        target,
        weightKg: load.status === "open" ? load.weightKg : undefined,
        loadRequestId: load.status === "open" ? load.id : undefined,
      });
    } else if (!existing.loadRequestId && load.status === "open") {
      existing.weightKg = load.weightKg;
      existing.loadRequestId = load.id;
    }
  }

  const farmerHomeDistrict = farmer?.homeRegion
    ? resolveOfficialDistrict(farmer.homeRegion) ?? ""
    : "";

  const selectedDistrict = hasExplicitDistrict
    ? resolvedRequestedDistrict
    : farmerHomeDistrict;

  const markets = selectedDistrict
    ? await getAvailableMarkets(db, selectedDistrict)
    : [];

  const requestedMarket = options?.market?.trim() ?? "";
  if (requestedMarket && !selectedDistrict) {
    throw Object.assign(new Error("Select a district before filtering by market."), {
      status: 400,
    });
  }
  if (requestedMarket && !markets.includes(requestedMarket)) {
    throw Object.assign(
      new Error(`Market "${requestedMarket}" does not belong to ${selectedDistrict}.`),
      { status: 400 },
    );
  }
  const selectedMarket = requestedMarket;

  const rawSyncError = meta?.lastError ?? null;
  const syncError =
    rawSyncError && rawSyncError.toLowerCase().includes("agmarknet api key")
      ? null
      : rawSyncError;
  const isStale = Boolean(syncError);

  if (uniqueProducts.size === 0) {
    return {
      items: [],
      districts,
      markets,
      selectedDistrict,
      selectedMarket,
      defaultDistrict: farmerHomeDistrict,
      lastSyncedAt: meta?.lastSyncedAt ?? null,
      isStale,
      syncError,
      hasProducts: false,
      districtHasRecords: true,
    };
  }

  const recordFilter: Record<string, unknown> = { state };
  if (selectedDistrict) {
    recordFilter.district = { $in: getDistrictQueryValues(selectedDistrict) };
  }
  if (selectedMarket) {
    recordFilter.market = selectedMarket;
  }

  const cachedRecords = await priceCollection(db)
    .find(recordFilter, { projection: { _id: 0 } })
    .sort({ reportedDateIso: -1, market: 1, variety: 1 })
    .limit(3000)
    .toArray();

  const districtHasRecords = !selectedDistrict || cachedRecords.length > 0;

  const items: FarmerProductMarketPrice[] = [];
  const availabilityTargets: Array<{
    district: string;
    market: string;
    requiredWeightKg?: number;
  }> = [];

  for (const product of uniqueProducts.values()) {
    const matchingRecords = cachedRecords.filter((r) =>
      matchesCommodity(r.normalizedCommodity, product.target),
    );
    const latest = matchingRecords[0] ?? null;
    const alternateMarketsCount = new Set(
      matchingRecords.map((r) => `${r.district}|${r.market}`),
    ).size;

    if (latest) {
      availabilityTargets.push({
        district: selectedDistrict || latest.district,
        market: latest.market,
        requiredWeightKg: product.weightKg,
      });
    }

    items.push({
      productName: product.productName,
      matchedCommodity: latest?.commodity ?? null,
      cargoCategory: product.cargoCategory,
      productImageUrl: farmer?.photoUrl,
      productWeightKg: product.weightKg,
      loadRequestId: product.loadRequestId,
      available: Boolean(latest && latest.modalPricePerKg !== null),
      record: latest,
      priceChange: latest ? computePriceChange(latest, matchingRecords) : null,
      alternateMarketsCount,
      transportAvailability: null,
    });
  }

  if (availabilityTargets.length > 0) {
    const availabilityMap = await getBatchMarketTransportAvailability(
      db,
      availabilityTargets,
    );
    for (const item of items) {
      if (!item.record) continue;
      const distKey =
        resolveOfficialDistrict(selectedDistrict || item.record.district) ??
        (selectedDistrict || item.record.district);
      const key = `${distKey}|${item.record.market}`;
      item.transportAvailability = availabilityMap[key] ?? null;
    }
  }

  items.sort((a, b) => Number(b.available) - Number(a.available));

  return {
    items,
    districts,
    markets,
    selectedDistrict,
    selectedMarket,
    defaultDistrict: farmerHomeDistrict,
    lastSyncedAt: meta?.lastSyncedAt ?? null,
    isStale,
    syncError,
    hasProducts: true,
    districtHasRecords,
  };
}
