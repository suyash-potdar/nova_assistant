import Redis from "ioredis";

let redisClient: Redis | null = null;

export function connectRedis(uri: string): Redis {
  if (redisClient) return redisClient;
  redisClient = new Redis(uri, {
    maxRetriesPerRequest: null,
  });
  return redisClient;
}

export function getRedis(): Redis {
  if (!redisClient) {
    throw new Error("Redis not initialized. Call connectRedis first.");
  }
  return redisClient;
}

export async function closeRedis(): Promise<void> {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
  }
}
