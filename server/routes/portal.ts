import { type Router, type Request, type Response } from "express"
import dbConnect from "../../lib/mongodb"
import Portal from "../../models/Portal"
import { CACHE_TTL, PORTAL_ACTIVITY_EXTENSION_MONTHS } from "../config/constants"
import { type PartialLinkInput, type PortalBody, type LinkWithId, type PortalCreate, PortalCreateSchema, LinkMutationRequestSchema } from "../../schemas"
import { getQueryValue, getParam, hashSecret, addMonths } from "../utils/string"
import { normalizeLinks, getValidationErrorMessages } from "../utils/validation"
import { requireAuthenticated } from "../middleware/auth"
import { validateBody } from "../middleware/validation"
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

export function setupPortalRoutes(router: Router) {
  router.get("/api/portals", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const now = new Date()

      const username = getQueryValue(req.query.username as string | string[] | undefined)
      const portalName = getQueryValue(req.query.portalName as string | string[] | undefined)
      const key = getQueryValue(req.query.key as string | string[] | undefined)

      if (username && portalName) {
        const keyhash = hashSecret(key)
        const cachedPortal = await getPortalDetailCache(username, portalName, keyhash)
        if (cachedPortal) {
          await extendPortalLifetimeBySlug(username, portalName)
          res.setHeader("x-cache", "HIT")
          res.json(cachedPortal)
          return
        }

        const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(now) })
        if (!portal) {
          res.status(404).json({ error: "Portal not found" })
          return
        }

        if (portal.isPrivate && key !== portal.accessKey) {
          res.status(403).json({ error: "Access denied. This portal is private." })
          return
        }

        const payload = portal.toJSON()
        await extendPortalLifetime(portal.id)
        await setPortalDetailCache(username, portalName, keyhash, payload, CACHE_TTL.portalDetail)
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

      const newPortal = new Portal({
        ownerUserId: authUser.id,
        username: body.username,
        portalName: body.portalName,
        slug: `${body.username}/${body.portalName}`,
        isPrivate: Boolean(body.isPrivate),
        accessKey: body.isPrivate ? body.accessKey : undefined,
        links: normalizeLinks(body.links),
        lastAccessedAt: new Date(),
        expiresAt: addMonths(new Date(), PORTAL_ACTIVITY_EXTENSION_MONTHS),
      })

      await newPortal.save()
      await invalidatePortalCache(body.username, body.portalName)
      res.status(201).json(newPortal)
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

      const publicPortals = await query.lean()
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

      const portals = await Portal.find({ username, ...buildActivePortalFilter(new Date()) }).sort({ createdAt: -1 }).lean()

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
      const key = getQueryValue(req.query.key as string | string[] | undefined)

      if (!username || !portalName) {
        res.status(400).json({ error: "Username and portal name are required" })
        return
      }
      const keyhash = hashSecret(key)
      const cachedPortal = await getPortalDetailCache(username, portalName, keyhash)
      if (cachedPortal) {
        await extendPortalLifetimeBySlug(username, portalName)
        res.setHeader("x-cache", "HIT")
        res.json(cachedPortal)
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private.", isPrivate: true })
        return
      }

      const payload = portal.toJSON()
      await extendPortalLifetime(portal.id)
      await setPortalDetailCache(username, portalName, keyhash, payload, CACHE_TTL.portalDetail)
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
      const key = getQueryValue(req.query.key as string | string[] | undefined)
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

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
        return
      }

      if (body.isPrivate !== undefined) {
        portal.isPrivate = body.isPrivate
      }

      if (body.isPrivate && body.accessKey) {
        portal.accessKey = body.accessKey
      }

      if (body.links) {
        portal.links = normalizeLinks(body.links)
      }

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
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
      const key = getQueryValue(req.query.key as string | string[] | undefined)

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

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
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
      const key = getQueryValue(req.query.key as string | string[] | undefined)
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

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
        return
      }

      if (!body.title || !body.url) {
        res.status(400).json({ error: "Title and URL are required" })
        return
      }

      portal.links.push({
        title: body.title,
        url: body.url,
        description: body.description || undefined,
        icon: body.icon || undefined,
      })

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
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
      const key = getQueryValue(req.query.key as string | string[] | undefined)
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

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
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

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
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
      const key = getQueryValue(req.query.key as string | string[] | undefined)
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

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
        return
      }

      portal.links = portal.links.filter((link) => (link as LinkWithId)._id?.toString() !== linkId)

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
    } catch (error) {
      console.error("Error deleting link:", error)
      res.status(500).json({ error: "Failed to delete link" })
    }
  })

  router.put("/api/portals/:username/:portalName/links/:id", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const id = getParam(req.params.id)
      const key = getQueryValue(req.query.key as string | string[] | undefined)
      const body = req.body as PartialLinkInput

      if (!username || !portalName || !id) {
        res.status(400).json({ error: "Username, portal name, and link ID are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can update links in this portal" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
        return
      }

      const linkIndex = portal.links.findIndex((link) => (link as LinkWithId)._id?.toString() === id)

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

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
    } catch (error) {
      console.error("Error updating link:", error)
      res.status(500).json({ error: "Failed to update link" })
    }
  })

  router.delete("/api/portals/:username/:portalName/links/:id", async (req: Request, res: Response) => {
    try {
      await dbConnect()
      const authUser = requireAuthenticated(req, res)
      if (!authUser) {
        return
      }
      await extendUserPortals(authUser.id, authUser.username)

      const username = getParam(req.params.username)
      const portalName = getParam(req.params.portalName)
      const id = getParam(req.params.id)
      const key = getQueryValue(req.query.key as string | string[] | undefined)

      if (!username || !portalName || !id) {
        res.status(400).json({ error: "Username, portal name, and link ID are required" })
        return
      }

      if (authUser.username !== username.toLowerCase().trim()) {
        res.status(403).json({ error: "Only the owner can delete links from this portal" })
        return
      }

      const portal = await Portal.findOne({ username, portalName, ...buildActivePortalFilter(new Date()) })

      if (!portal) {
        res.status(404).json({ error: "Portal not found" })
        return
      }

      if (portal.isPrivate && key !== portal.accessKey) {
        res.status(403).json({ error: "Access denied. This portal is private." })
        return
      }

      portal.links = portal.links.filter((link) => (link as LinkWithId)._id?.toString() !== id)

      await portal.save()
      await invalidatePortalCache(username, portalName)
      res.json(portal)
    } catch (error) {
      console.error("Error deleting link:", error)
      res.status(500).json({ error: "Failed to delete link" })
    }
  })
}
