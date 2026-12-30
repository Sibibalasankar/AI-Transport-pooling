import Redis from "ioredis";

interface MemoryEntry {
  value: string;
  expiresAt: number;
}

const memoryStore = new Map<string, MemoryEntry>();
let redisClient: Redis | null = null;
let redisAvailable = false;

export function getRedisClient(): Redis | null {
  if (redisClient) return redisClient;
  const url = process.env.REDIS_URL?.trim();
  if (!url) return null;

  redisClient = new Redis(url, {
    maxRetriesPerRequest: 2,
    connectTimeout: 5000,
    retryStrategy(times) {
      if (times > 3) return null;
      return Math.min(times * 250, 1500);
    },
  });

  redisClient.on("ready", () => {
    redisAvailable = true;
    console.log("Redis connected.");
  });

  redisClient.on("error", (err) => {
    if (redisAvailable) {
      console.warn("Redis error (falling back to memory):", err.message);
    }
    redisAvailable = false;
  });

  return redisClient;
}

export async function redisSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number,
): Promise<void> {
  const serialized = JSON.stringify(value);
  const client = getRedisClient();
  if (client && redisAvailable) {
    try {
      await client.set(key, serialized, "EX", ttlSeconds);
      return;
    } catch {
      // Fall back to in-memory store
    }
  }
  memoryStore.set(key, {
    value: serialized,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const client = getRedisClient();
  if (client && redisAvailable) {
    try {
      const raw = await client.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      // Fall back to in-memory store
    }
  }
  const entry = memoryStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryStore.delete(key);
    return null;
  }
  return JSON.parse(entry.value) as T;
}

export async function redisDel(key: string): Promise<void> {
  const client = getRedisClient();
  if (client && redisAvailable) {
    try {
      await client.del(key);
    } catch {
      // Ignore
    }
  }
  memoryStore.delete(key);
}
