import { type Router, type Request, type Response } from "express"
import { randomUUID } from "node:crypto"
import dbConnect from "../../lib/mongodb"
import Portal from "../../models/Portal"
import { CACHE_TTL, PORTAL_ACTIVITY_EXTENSION_MONTHS } from "../config/constants"
import { type BlockInput, type PartialLinkInput, type PortalBody, type LinkInput, type LinkWithId, type PortalCreate, PortalCreateSchema } from "../../schemas"
import { getQueryValue, getParam, addMonths } from "../utils/string"
import { normalizeLinks, getValidationErrorMessages } from "../utils/validation"
import { requireAuthenticated } from "../middleware/auth"
import { validateBody } from "../middleware/validation"
import { getSessionUser } from "../utils/cookies"
import {
  buildActivePortalFilter,
  extendPortalLifetime,
  extendPortalLifetimeBySlug,
  extendUserPortals,
} from "../services/portalService"
import {
  getPortalDetailCache,
  setPortalDetailCache,
  getPublicPortalsCache,
  setPublicPortalsCache,
  getUserPortalsCache,
  setUserPortalsCache,
  invalidatePortalCache,
} from "../services/cacheService"

type AnalyticsEvent = "view" | "link_click"

function getAccessKeyFromRequest(req: Request) {
  const headerKey = req.header("x-access-key")
  if (headerKey && headerKey.trim()) {
    return headerKey.trim()
  }

  return getQueryValue(req.query.key as string | string[] | undefined)
}

function canBypassAccessKey(req: Request, ownerUsername: string) {
  const sessionUser = getSessionUser(req)
  if (!sessionUser) {
    return false
  }

  return sessionUser.username.toLowerCase().trim() === ownerUsername.toLowerCase().trim()
}

function normalizeBlocks(blocks: BlockInput[]) {
  return blocks
    .map((block, index) => ({
      ...block,
      id: block.id || randomUUID(),
      order: Number.isFinite(block.order) ? block.order : index,
    }))
    .sort((a, b) => a.order - b.order)
}

function linksToBlocks(links: LinkInput[], startOrder = 0): BlockInput[] {
  return links.map((link, index) => ({
    id: randomUUID(),
    type: "link",
    order: startOrder + index,
    content: {
      title: link.title,
      url: link.url,
      description: link.description,
      icon: link.icon,
    },
  }))
}

function blocksToLinks(blocks: BlockInput[]): LinkInput[] {
  return blocks
    .filter((block) => block.type === "link")
    .map((block) => ({
      title: String(block.content?.title || ""),
      url: String(block.content?.url || ""),
      description: typeof block.content?.description === "string" ? block.content.description : undefined,
      icon: typeof block.content?.icon === "string" ? block.content.icon : undefined,
    }))
    .filter((link) => link.title && link.url)
}

function syncLinkBlocks(existingBlocks: BlockInput[] | undefined, links: LinkInput[]) {
  const nonLinkBlocks = (existingBlocks || []).filter((block) => block.type !== "link")
  const maxOrder = nonLinkBlocks.length > 0 ? Math.max(...nonLinkBlocks.map((block) => block.order)) : -1
  const linkBlocks = linksToBlocks(links, maxOrder + 1)
  return normalizeBlocks([...nonLinkBlocks, ...linkBlocks])
}

function toPortalPayload(portal: any) {
  const payload = typeof portal?.toJSON === "function" ? portal.toJSON() : { ...portal }
  const rawBlocks = Array.isArray(payload.blocks) ? payload.blocks : []
  const rawLinks = Array.isArray(payload.links) ? payload.links : []

  const blocks = rawBlocks.length > 0 ? normalizeBlocks(rawBlocks) : linksToBlocks(rawLinks)
  payload.blocks = blocks
  payload.links = blocksToLinks(blocks)

  delete payload.accessKey
  delete payload.analytics
  return payload
}

function canAccessPortalForTracking(req: Request, portal: any, key: string | null) {
  if (!portal.isPrivate) {
    return true
  }

  if (canBypassAccessKey(req, portal.username)) {
    return true
  }

  return Boolean(key)
}

export function setupPortalRoutes(router: Router) {
  router.get("/api/portals", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const now = new Date()

      const username = getQueryValue(req.query.username as string | string[] | undefined)
      const portalName = getQueryValue(req.query.portalName as string | string[] | undefined)
      const key = getAccessKeyFromRequest(req)

      if (username && portalName) {
        const cachedPortal = !key ? await getPortalDetailCache(username, portalName) : null
        if (cachedPortal) {
          await extendPortalLifetimeBySlug(username, portalName)
          res.setHeader("x-cache", "HIT")
          res.json(toPortalPayload(cachedPortal))
          return
        }

        const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(now) })
        if (!portal) {
          res.status(404).json({ error: "Portal not found" })
          return
        }

        if (portal.isPrivate && !canBypassAccessKey(req, portal.username)) {
          const hasValidKey = key ? await portal.compareAccessKey(key) : false
          if (!hasValidKey) {
            res.status(403).json({ error: "Access denied. This portal is private." })
            return
          }
        }

        const payload = toPortalPayload(portal)
        await extendPortalLifetime(portal.id)
        if (!portal.isPrivate) {
          await setPortalDetailCache(username, portalName, payload, CACHE_TTL.portalDetail)
        }
        res.setHeader("x-cache", "MISS")
        res.json(payload)
        return
      }

      const cachedPortals = await getPublicPortalsCache("limit:10")
      if (cachedPortals) {
        res.setHeader("x-cache", "HIT")
        res.json(cachedPortals)
        return
      }

      const publicPortals = await Portal.find({ isPrivate: false, ...buildActivePortalFilter(now) })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean()
      await setPublicPortalsCache("limit:10", publicPortals, CACHE_TTL.publicPortals)
      res.setHeader("x-cache", "MISS")
      res.json(publicPortals)
    } catch (error) {
      console.error("Error fetching portals:", error)
      res.status(500).json({ error: "Failed to fetch portals" })
    }
  })

  router.post("/api/portals", validateBody(PortalCreateSchema), async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const body = req.body as PortalCreate

      if (authUser.username !== body.username.toLowerCase().trim()) {
        res.status(403).json({ error: "You can only create portals for your account" })
        return
      }

      const portalExists = await Portal.findOne({
        username: body.username,
        portalName: body.portalName,
      })

      if (portalExists) {
        res.status(409).json({ error: "Portal with this username and name already exists" })
        return
      }

      const normalizedLinks = normalizeLinks(body.links)
      const normalizedBlocks = body.blocks ? normalizeBlocks(body.blocks) : linksToBlocks(normalizedLinks)
      const newPortal = new Portal({
        ownerUserId: authUser.id,
        username: body.username,
        portalName: body.portalName,
        slug: `${body.username}/${body.portalName}`,
        isPrivate: Boolean(body.isPrivate),
        accessKey: body.isPrivate ? body.accessKey : undefined,
        links: blocksToLinks(normalizedBlocks),
        blocks: normalizedBlocks,
        theme: body.theme,
        lastAccessedAt: new Date(),
        expiresAt: addMonths(new Date(), PORTAL_ACTIVITY_EXTENSION_MONTHS),
      })

      await newPortal.save()
      await invalidatePortalCache(body.username, body.portalName)
      res.status(201).json(toPortalPayload(newPortal))
    } catch (error) {
      console.error("Error creating portal:", error)

      const validationErrors = getValidationErrorMessages(error as any)
      if (validationErrors) {
        res.status(400).json({ error: "Validation error", details: validationErrors })
        return
      }

      res.status(500).json({ error: "Failed to create portal" })
    }
  })

  router.get("/api/portals/public", async (req: Request, res: Response) => {
    try {
      await dbConnect()

      const rawLimit = getQueryValue(req.query.limit as string | string[] | undefined)
      const limit = rawLimit ? Number(rawLimit) : undefined
      const normalizedLimit = limit && !Number.isNaN(limit) ? limit : "all"
      const cachedPortals = await getPublicPortalsCache(normalizedLimit)
      if (cachedPortals) {
        res.setHeader("x-cache", "HIT")
        res.json(cachedPortals)
        return
      }

      const query = Portal.find({ isPrivate: false, ...buildActivePortalFilter(new Date()) }).sort({ createdAt: -1 })

      if (limit && !Number.isNaN(limit) && typeof limit === "number") {
        query.limit(limit)
      }

      const publicPortals = (await query.lean()).map((portal) => toPortalPayload(portal))
      await setPublicPortalsCache(normalizedLimit, publicPortals, CACHE_TTL.publicPortals)
      res.setHeader("x-cache", "MISS")
      res.json(publicPortals)
    } catch (error) {
      console.error("Error fetching public portals:", error)
      res.status(500).json({ error: "Failed to fetch public portals" })
    }
  })

  router.get("/api/portals/:username", async (req: Request, res: Response) => {
    try {
      await dbConnect()

      const username = getParam(req.params.username)
      if (!username) {
        res.status(400).json({ error: "Username is required" })
        return
      }
      const cachedPortals = await getUserPortalsCache(username)
      if (cachedPortals) {
        res.setHeader("x-cache", "HIT")
        res.json(cachedPortals)
        return
      }

      const portals = (await Portal.find({ username, ...buildActivePortalFilter(new Date()) })
        .sort({ createdAt: -1 })
        .select("-accessKey")
        .lean()).map((portal) => toPortalPayload(portal))

      await setUserPortalsCache(username, portals, CACHE_TTL.userPortals)
      res.setHeader("x-cache", "MISS")

      res.json(portals)
    } catch (error) {
      console.error("Error fetching user portals:", error)
      res.status(500).json({ error: "Failed to fetch user portals" })
    }
  })

  router.get("/api/portals/:username/:portalName", async (req: Request, res: Response) => {
    try {
      await dbConnect()

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const key = getAccessKeyFromRequest(req)

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }
      const cachedPortal = !key ? await getPortalDetailCache(username, portalName) : null
      if (cachedPortal) {
        await extendPortalLifetimeBySlug(username, portalName)
        res.setHeader("x-cache", "HIT")
        res.json(toPortalPayload(cachedPortal))
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (portal.isPrivate && !canBypassAccessKey(req, portal.username)) {
        const hasValidKey = key ? await portal.compareAccessKey(key) : false
        if (!hasValidKey) {
          res.status(403).json({ error: "Access denied. This portal is private.", isPrivate: true })
          return
        }
      }

      const payload = toPortalPayload(portal)
      await extendPortalLifetime(portal.id)
      if (!portal.isPrivate) {
        await setPortalDetailCache(username, portalName, payload, CACHE_TTL.portalDetail)
      }
      res.setHeader("x-cache", "MISS")
      res.json(payload)
    } catch (error) {
      console.error("Error fetching portal:", error)
      res.status(500).json({ error: "Failed to fetch portal" })
    }
  })

  router.put("/api/portals/:username/:portalName", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const body = req.body as PortalBody

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can update this portal" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (body.isPrivate !== undefined) {
        portal.isPrivate = body.isPrivate
      }

      if (body.isPrivate && body.accessKey) {
        portal.accessKey = body.accessKey
      }

      if (body.blocks) {
        const normalizedBlocks = normalizeBlocks(body.blocks)
        portal.blocks = normalizedBlocks as any
        portal.links = blocksToLinks(normalizedBlocks) as any
      } else if (body.links) {
        const normalizedLinks = normalizeLinks(body.links)
        portal.links = normalizedLinks as any
        portal.blocks = syncLinkBlocks((portal as any).blocks || [], normalizedLinks) as any
      }

      if (body.theme !== undefined) {
        portal.theme = body.theme as any
      }

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(toPortalPayload(portal))
    } catch (error) {
      console.error("Error updating portal:", error)

      const validationErrors = getValidationErrorMessages(error as any)
      if (validationErrors) {
        res.status(400).json({ error: "Validation error", details: validationErrors })
        return
      }

      res.status(500).json({ error: "Failed to update portal" })
    }
  })

  router.delete("/api/portals/:username/:portalName", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can delete this portal" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      await Portal.deleteOne({ username, portalName })
      await invalidatePortalCache(username, portalName)
      res.json({ success: true })
    } catch (error) {
      console.error("Error deleting portal:", error)
      res.status(500).json({ error: "Failed to delete portal" })
    }
  })

  router.post("/api/portals/:username/:portalName/links", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const body = req.body as PartialLinkInput

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can add links" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (!body.title || !body.url) {
        res.status(400).json({ error: "Title and URL are required" })
        return
      }

      if (portal.links.length >= 100) {
        res.status(400).json({ error: "Maximum 100 links allowed" })
        return
      }

      portal.links.push({
        title: body.title,
        url: body.url,
        description: body.description || undefined,
        icon: body.icon || undefined,
      })
      portal.blocks = syncLinkBlocks((portal as any).blocks || [], portal.links as any) as any

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(toPortalPayload(portal))
    } catch (error) {
      console.error("Error adding link:", error)
      res.status(500).json({ error: "Failed to add link" })
    }
  })

  router.put("/api/portals/:username/:portalName/links", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const linkId = getQueryValue(req.query.linkId as string | string[] | undefined)
      const body = req.body as PartialLinkInput

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can update links" })
        return
      }

      if (!linkId) {
        res.status(400).json({ error: "Link ID is required" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      const linkIndex = portal.links.findIndex((link) => (link as LinkWithId)._id?.toString() === linkId)

      if (linkIndex === -1) {
        res.status(404).json({ error: "Link not found" })
        return
      }

      if (body.title) {
        portal.links[linkIndex].title = body.title
      }
      if (body.url) {
        portal.links[linkIndex].url = body.url
      }
      portal.links[linkIndex].description = body.description || undefined
      portal.links[linkIndex].icon = body.icon || undefined
      portal.blocks = syncLinkBlocks((portal as any).blocks || [], portal.links as any) as any

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(toPortalPayload(portal))
    } catch (error) {
      console.error("Error updating link:", error)
      res.status(500).json({ error: "Failed to update link" })
    }
  })

  router.delete("/api/portals/:username/:portalName/links", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const linkId = getQueryValue(req.query.linkId as string | string[] | undefined)

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can delete links" })
        return
      }

      if (!linkId) {
        res.status(400).json({ error: "Link ID is required" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      portal.links = portal.links.filter((link) => (link as LinkWithId)._id?.toString() !== linkId)
      portal.blocks = syncLinkBlocks((portal as any).blocks || [], portal.links as any) as any

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(toPortalPayload(portal))
    } catch (error) {
      console.error("Error deleting link:", error)
      res.status(500).json({ error: "Failed to delete link" })
    }
  })

  router.post("/api/portals/:username/:portalName/analytics/events", async (req: Request, res: Response) => {
    try {
      await dbConnect()

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const key = getAccessKeyFromRequest(req)
      const event = getQueryValue(req.body?.event as string | string[] | undefined) as AnalyticsEvent | null
      const linkId = getQueryValue(req.body?.linkId as string | string[] | undefined)

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (event !== "view" && event !== "link_click") {
        res.status(400).json({ error: "Invalid analytics event" })
        return
      }

      if (event === "link_click" && !linkId) {
        res.status(400).json({ error: "Link ID is required for link click events" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })
      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (!canAccessPortalForTracking(req, portal, key ?? null)) {
        const hasValidKey = key ? await portal.compareAccessKey(key) : false
        if (!hasValidKey) {
          res.status(403).json({ error: "Access denied. This portal is private." })
          return
        }
      }

      if (event === "view") {
        await Portal.updateOne({ _id: portal._id }, { $inc: { "analytics.pageViews": 1 } })
      } else if (linkId) {
        const incrementExisting = await Portal.updateOne(
          { _id: portal._id, "analytics.linkClicks.linkId": linkId },
          { $inc: { "analytics.linkClicks.$.count": 1 } },
        )

        if ((incrementExisting.modifiedCount || 0) === 0) {
          await Portal.updateOne({ _id: portal._id }, { $push: { "analytics.linkClicks": { linkId, count: 1 } } })
        }
      }

      res.status(204).send()
    } catch (error) {
      console.error("Error tracking portal analytics event:", error)
      res.status(500).json({ error: "Failed to track analytics event" })
    }
  })

  router.get("/api/portals/:username/:portalName/analytics", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can view analytics" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) }).lean()
      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      const pageViews = portal.analytics?.pageViews || 0
      const rawClicks = portal.analytics?.linkClicks || []
      const totalClicks = rawClicks.reduce((sum, entry) => sum + (entry.count || 0), 0)

      res.json({
        pageViews,
        totalClicks,
        clickThroughRate: pageViews > 0 ? Number(((totalClicks / pageViews) * 100).toFixed(2)) : 0,
        linkClicks: rawClicks,
      })
    } catch (error) {
      console.error("Error fetching portal analytics:", error)
      res.status(500).json({ error: "Failed to fetch portal analytics" })
    }
  })
}
