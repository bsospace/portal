import { createClient, type RedisClientType } from "redis"

const redisUrl = process.env.REDIS_URL
let redisClient: RedisClientType | null = null
let redisEnabled = false

if (redisUrl) {
  redisClient = createClient({ url: redisUrl })

  redisClient.on("error", (error) => {
    console.error("Redis error:", error)
  })

  void redisClient.connect().then(() => {
    redisEnabled = true
    console.log("Redis connected")
  }).catch((error) => {
    redisEnabled = false
    console.error("Failed to connect to Redis:", error)
  })
}

export function isRedisEnabled() {
  return redisEnabled && Boolean(redisClient?.isReady)
}

export async function getCachedJson<T>(key: string): Promise<T | null> {
  if (!isRedisEnabled() || !redisClient) {
    return null
  }

  try {
    const value = await redisClient.get(key)
    if (!value) {
      return null
    }

    return JSON.parse(value) as T
  } catch (error) {
    console.error(`Redis get failed for key ${key}:`, error)
    return null
  }
}

export async function setCachedJson<T>(key: string, value: T, ttlSeconds: number) {
  if (!isRedisEnabled() || !redisClient) {
    return
  }

  try {
    await redisClient.set(key, JSON.stringify(value), {
      EX: ttlSeconds,
    })
  } catch (error) {
    console.error(`Redis set failed for key ${key}:`, error)
  }
}

export async function deleteByPattern(pattern: string) {
  if (!isRedisEnabled() || !redisClient) {
    return
  }

  try {
    const keys: string[] = []
    for await (const key of redisClient.scanIterator({ MATCH: pattern, COUNT: 100 })) {
      if (Array.isArray(key)) {
        keys.push(...key)
      } else {
        keys.push(key)
      }
    }

    if (keys.length > 0) {
      await redisClient.del(keys)
    }
  } catch (error) {
    console.error(`Redis delete by pattern failed for ${pattern}:`, error)
  }
}
