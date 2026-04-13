import { deleteByPattern, getCachedJson, setCachedJson } from "../redis"
import { encodeCachePart } from "../utils/string"

export async function getPortalDetailCache(username: string, portalName: string) {
  const cacheKey = `cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}`
  return getCachedJson(cacheKey)
}

export async function setPortalDetailCache(username: string, portalName: string, data: any, ttl: number) {
  const cacheKey = `cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}`
  return setCachedJson(cacheKey, data, ttl)
}

export async function getPublicPortalsCache(limit: string | number | "all") {
  const cacheKey = `cache:portals:public:limit:${encodeCachePart(limit)}`
  return getCachedJson(cacheKey)
}

export async function setPublicPortalsCache(limit: string | number | "all", data: any, ttl: number) {
  const cacheKey = `cache:portals:public:limit:${encodeCachePart(limit)}`
  return setCachedJson(cacheKey, data, ttl)
}

export async function getUserPortalsCache(username: string) {
  const cacheKey = `cache:portals:list:${encodeCachePart(username)}`
  return getCachedJson(cacheKey)
}

export async function setUserPortalsCache(username: string, data: any, ttl: number) {
  const cacheKey = `cache:portals:list:${encodeCachePart(username)}`
  return setCachedJson(cacheKey, data, ttl)
}

export async function invalidatePortalCache(username?: string, portalName?: string) {
  const patterns = new Set<string>()

  if (!username && !portalName) {
    patterns.add("cache:portals:public:*")
  }

  if (username) {
    patterns.add(`cache:portals:list:${encodeCachePart(username)}`)
  }

  if (username && portalName) {
    patterns.add(`cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}`)
  }

  // Public portal listings are short-lived (60s), so broad invalidation is unnecessary.
  if (!username || !portalName) {
    patterns.add("cache:portals:public:*")
  }

  await Promise.all(Array.from(patterns).map((pattern) => deleteByPattern(pattern)))
}
