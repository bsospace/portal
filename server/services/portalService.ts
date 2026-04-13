import Portal from "../../models/Portal"
import { PORTAL_ACTIVITY_EXTENSION_MONTHS } from "../config/constants"
import { addMonths } from "../utils/string"
import { invalidatePortalCache } from "./cacheService"

export function buildActivePortalFilter(referenceDate: Date) {
  return {
    $or: [
      { expiresAt: { $gt: referenceDate } },
      { expiresAt: { $exists: false } },
    ],
  }
}

export async function extendPortalLifetime(portalId: string) {
  const now = new Date()
  const nextExpiry = addMonths(now, PORTAL_ACTIVITY_EXTENSION_MONTHS)

  await Portal.updateOne(
    { _id: portalId },
    {
      $set: {
        lastAccessedAt: now,
        expiresAt: nextExpiry,
      },
    },
  )
}

export async function extendPortalLifetimeBySlug(username: string, portalName: string) {
  const portal = await Portal.findOne({
    username,
    portalName,
    ...buildActivePortalFilter(new Date()),
  }).select("_id")

  if (!portal) {
    return
  }

  await extendPortalLifetime(portal.id)
}

export async function extendUserPortals(userId: string, username: string) {
  const now = new Date()
  const extensionThreshold = addMonths(now, 1)
  const nextExpiry = addMonths(now, PORTAL_ACTIVITY_EXTENSION_MONTHS)

  await Portal.updateMany(
    {
      ownerUserId: userId,
      username,
      $or: [
        { expiresAt: { $lt: extensionThreshold } },
        { expiresAt: { $exists: false } },
      ],
    },
    {
      $set: {
        lastAccessedAt: now,
        expiresAt: nextExpiry,
      },
    },
  )
}

export async function deleteExpiredPortals() {
  const now = new Date()
  const expiredPortals = await Portal.find({ expiresAt: { $lte: now } }).select("username portalName")

  if (expiredPortals.length === 0) {
    return
  }

  await Portal.deleteMany({ expiresAt: { $lte: now } })

  const invalidateTargets = expiredPortals.map((portal) =>
    invalidatePortalCache(portal.username, portal.portalName),
  )
  await Promise.all(invalidateTargets)
}
