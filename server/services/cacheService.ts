import { deleteByPattern, getCachedJson, setCachedJson } from "../redis"
import { encodeCachePart } from "../utils/string"

export async function getPortalDetailCache(username: string, portalName: string, keyhash: string) {
  const cacheKey = `cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}:${keyhash}`
  return getCachedJson(cacheKey)
}

export async function setPortalDetailCache(username: string, portalName: string, keyhash: string, data: any, ttl: number) {
  const cacheKey = `cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}:${keyhash}`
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
  const patterns = new Set<string>([
    "cache:portals:list:*",
    "cache:portals:public:*",
    "cache:portals:detail:*",
  ])

  if (username) {
    patterns.add(`cache:portals:list:${encodeCachePart(username)}`)
    patterns.add(`cache:portals:detail:${encodeCachePart(username)}:*`)
  }

  if (username && portalName) {
    patterns.add(`cache:portals:detail:${encodeCachePart(username)}:${encodeCachePart(portalName)}:*`)
  }

  await Promise.all(Array.from(patterns).map((pattern) => deleteByPattern(pattern)))
}
