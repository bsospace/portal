import { type Router, type Request, type Response } from "express"
import { z } from "zod"
import dbConnect from "../../lib/mongodb"
import Portal from "../../models/Portal"
import User from "../../models/User"
import {
  GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET,
  SESSION_MAX_AGE_SECONDS,
  OAUTH_COOKIE_MAX_AGE_SECONDS,
  USERNAME_CHANGE_COOLDOWN_DAYS,
  PORTAL_ACTIVITY_EXTENSION_MONTHS,
  APP_URL,
} from "../config/constants"
import { UsernameChangeRequestSchema } from "../../schemas"
import { getCookieValue, buildCookie, buildExpiredCookie, createSignedCookie, getSessionUser, verifySignedCookie } from "../utils/cookies"
import { getQueryValue, getParam, sanitizeUsername, addMonths } from "../utils/string"
import { requireAuthenticated } from "../middleware/auth"
import { validateBody } from "../middleware/validation"
import { buildActivePortalFilter, extendPortalLifetimeBySlug, extendUserPortals } from "../services/portalService"
import { invalidatePortalCache } from "../services/cacheService"
import {
  generateOAuthState,
  generateOAuthChallenge,
  buildAuthUrl,
  exchangeOAuthCode,
  verifyGoogleToken,
  getOrCreateUser,
  completeOAuthFlow,
} from "../services/authService"

const OAUTH_COOKIE_NAME = "portal_oauth"
const SESSION_COOKIE_NAME = "portal_session"

function getPublicBaseUrl(req: Request) {
  const forwardedProto = req.get("x-forwarded-proto")?.split(",")[0]?.trim()
  const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim()
  const requestHost = forwardedHost || req.get("host")
  const requestBaseUrl = requestHost ? `${forwardedProto || req.protocol}://${requestHost}` : null
  const configuredBaseUrl = process.env.BASE_URL || process.env.APP_URL || ""

  if (configuredBaseUrl && !configuredBaseUrl.includes("localhost")) {
    return configuredBaseUrl
  }

  return requestBaseUrl || configuredBaseUrl || "http://localhost:3000"
}

export function setupAuthRoutes(router: Router) {
  // GET /api/auth/google/start - Initiate OAuth flow
  router.get("/api/auth/google/start", (req: Request, res: Response) => {
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      res.status(500).json({ error: "Google OAuth is not configured" })
      return
    }

    const baseUrl = getPublicBaseUrl(req)
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || `${baseUrl}/api/auth/google/callback`

    const { state, verifier } = generateOAuthState()
    const challenge = generateOAuthChallenge(verifier)

    const oauthPayload = { state, verifier }
    const signedPayload = createSignedCookie(JSON.stringify(oauthPayload))
    res.setHeader(
      "Set-Cookie",
      buildCookie(OAUTH_COOKIE_NAME, `${signedPayload.value}.${signedPayload.signature}`, OAUTH_COOKIE_MAX_AGE_SECONDS),
    )

    const authUrl = buildAuthUrl(GOOGLE_CLIENT_ID, redirectUri, state, challenge)
    res.redirect(authUrl)
  })

  // GET /api/auth/google/callback - Handle OAuth callback
  router.get("/api/auth/google/callback", async (req: Request, res: Response) => {
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      res.status(500).json({ error: "Google OAuth is not configured" })
      return
    }

    const baseUrl = getPublicBaseUrl(req)
    const redirectUri = process.env.GOOGLE_OAUTH_REDIRECT_URI || `${baseUrl}/api/auth/google/callback`

    const code = getQueryValue(req.query.code as string | string[] | undefined)
    const state = getQueryValue(req.query.state as string | string[] | undefined)
    const error = getQueryValue(req.query.error as string | string[] | undefined)

    if (error) {
      res.redirect(`${APP_URL}/?auth=failed`)
      return
    }

    if (!code || !state) {
      res.redirect(`${APP_URL}/?auth=failed`)
      return
    }

    try {
      const rawOAuthCookie = getCookieValue(req, OAUTH_COOKIE_NAME)
      if (!rawOAuthCookie) {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      const verifiedOAuthCookie = verifySignedCookie(rawOAuthCookie)
      if (!verifiedOAuthCookie) {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      let oauthCookiePayload: any
      try {
        oauthCookiePayload = JSON.parse(verifiedOAuthCookie)
      } catch {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      if (oauthCookiePayload.state !== state) {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      const tokenJson = await exchangeOAuthCode(code, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, redirectUri, oauthCookiePayload.verifier)
      if (!tokenJson.id_token) {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      const payload = await verifyGoogleToken(tokenJson.id_token, GOOGLE_CLIENT_ID)
      if (!payload?.sub || !payload.email || !payload.name || !payload.email_verified) {
        res.redirect(`${APP_URL}/?auth=failed`)
        return
      }

      await dbConnect()

      const user = await getOrCreateUser(payload)
      const session = await completeOAuthFlow(user)

      const signedSession = createSignedCookie(JSON.stringify(session))
      res.append(
        "Set-Cookie",
        buildCookie(SESSION_COOKIE_NAME, `${signedSession.value}.${signedSession.signature}`, SESSION_MAX_AGE_SECONDS),
      )
      res.append("Set-Cookie", buildExpiredCookie(OAUTH_COOKIE_NAME))
      res.redirect(`${APP_URL}/?auth=success`)
    } catch (callbackError) {
      console.error("Google OAuth callback failed:", callbackError)
      res.redirect(`${APP_URL}/?auth=failed`)
    }
  })

  // GET /api/auth/me - Get current user session
  router.get("/api/auth/me", async (req: Request, res: Response) => {
    const sessionUser = getSessionUser(req)
    if (!sessionUser) {
      res.status(401).json({ error: "Not authenticated" })
      return
    }

    await dbConnect()
    const user = await User.findById(sessionUser.id)
    if (!user) {
      res.append("Set-Cookie", buildExpiredCookie(SESSION_COOKIE_NAME))
      res.status(401).json({ error: "Not authenticated" })
      return
    }

    await extendUserPortals(user.id, user.username)

    const refreshedSession = {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      picture: user.picture,
      hasSetUsername: user.hasSetUsername,
      lastUsernameChangeAt: user.lastUsernameChangeAt.toISOString(),
    }
    const signedSession = createSignedCookie(JSON.stringify(refreshedSession))
    res.append("Set-Cookie", buildCookie(SESSION_COOKIE_NAME, `${signedSession.value}.${signedSession.signature}`, SESSION_MAX_AGE_SECONDS))

    res.json({ user: refreshedSession })
  })

  // PATCH /api/auth/username - Change username with validation
  router.patch("/api/auth/username", validateBody(UsernameChangeRequestSchema), async (req: Request, res: Response) => {
    const sessionUser = requireAuthenticated(req, res)
    if (!sessionUser) {
      return
    }

    // Body is already validated by middleware, so we can safely use it
    const { username: requestedUsername } = req.body

    // Reserved paths that cannot be used as usernames
    const RESERVED_PATHS = [
      "create",
      "my-portals",
      "profile",
      "about",
      "privacy",
      "terms",
      "api",
      "static",
      "public",
    ]

    // Check if username is reserved
    if (RESERVED_PATHS.includes(requestedUsername.toLowerCase())) {
      res.status(409).json({ error: "Username is already taken" })
      return
    }

    await dbConnect()
    const user = await User.findById(sessionUser.id)
    if (!user) {
      res.status(401).json({ error: "Not authenticated" })
      return
    }

    if (user.username === requestedUsername) {
      res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          name: user.name,
          picture: user.picture,
        },
      })
      return
    }

    const now = new Date()

    if (user.hasSetUsername) {
      const nextAllowedDate = new Date(user.lastUsernameChangeAt)
      nextAllowedDate.setDate(nextAllowedDate.getDate() + USERNAME_CHANGE_COOLDOWN_DAYS)

      if (now < nextAllowedDate) {
        res.status(429).json({
          error: `Username can be changed once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days`,
          nextAllowedAt: nextAllowedDate.toISOString(),
        })
        return
      }
    }

    const existingUsernameOwner = await User.findOne({ username: requestedUsername })
    if (existingUsernameOwner && existingUsernameOwner.id !== user.id) {
      res.status(409).json({ error: "Username is already taken" })
      return
    }

    const previousUsername = user.username
    user.username = requestedUsername
    user.lastUsernameChangeAt = now
    user.lastActiveAt = now
    user.hasSetUsername = true
    await user.save()

    await Portal.updateMany(
      { ownerUserId: user.id, username: previousUsername },
      {
        $set: {
          username: requestedUsername,
          lastAccessedAt: now,
          expiresAt: addMonths(now, PORTAL_ACTIVITY_EXTENSION_MONTHS),
        },
      },
    )

    await invalidatePortalCache(previousUsername)
    await invalidatePortalCache(requestedUsername)

    const updatedSession = {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      picture: user.picture,
      hasSetUsername: user.hasSetUsername,
      lastUsernameChangeAt: user.lastUsernameChangeAt.toISOString(),
    }
    const signedSession = createSignedCookie(JSON.stringify(updatedSession))
    res.append("Set-Cookie", buildCookie(SESSION_COOKIE_NAME, `${signedSession.value}.${signedSession.signature}`, SESSION_MAX_AGE_SECONDS))

    res.json({ user: updatedSession })
  })

  // POST /api/auth/logout - Clear session
  router.post("/api/auth/logout", (_req: Request, res: Response) => {
    res.append("Set-Cookie", buildExpiredCookie(SESSION_COOKIE_NAME))
    res.append("Set-Cookie", buildExpiredCookie(OAUTH_COOKIE_NAME))
    res.status(204).send()
  })

  // POST /api/auth/check-username - Check if username is available
  router.post("/api/auth/check-username", validateBody(UsernameChangeRequestSchema), async (req: Request, res: Response) => {
    const { username: requestedUsername } = req.body

    // Reserved paths that cannot be used as usernames
    const RESERVED_PATHS = [
      "create",
      "my-portals",
      "profile",
      "about",
      "privacy",
      "terms",
      "api",
      "static",
      "public",
    ]

    try {
      await dbConnect()

      // Check if username is reserved
      if (RESERVED_PATHS.includes(requestedUsername.toLowerCase())) {
        return res.status(400).json({
          available: false,
          reason: "taken",
          message: "This username is already taken. Please choose another one.",
        })
      }

      // Check if username is taken
      const existingUser = await User.findOne({ username: requestedUsername })
      
      if (existingUser) {
        return res.status(400).json({
          available: false,
          reason: "taken",
          message: "This username is already taken. Please choose another one.",
        })
      }

      return res.json({
        available: true,
        reason: "available",
        message: "This username is available!",
      })
    } catch (error) {
      console.error("Error checking username availability:", error)
      return res.status(500).json({
        available: false,
        reason: "error",
        message: "Failed to check username availability. Please try again.",
      })
    }
  })

  // PATCH /api/auth/profile - Update user profile (name, bio)
  router.patch("/api/auth/profile", validateBody(z.object({ name: z.string().min(1), bio: z.string().optional() })), async (req: Request, res: Response) => {
    const sessionUser = getSessionUser(req)
    if (!sessionUser) {
      res.status(401).json({ error: "Not authenticated" })
      return
    }

    const { name, bio } = req.body

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ error: "Name is required" })
      return
    }

    await dbConnect()
    const user = await User.findById(sessionUser.id)
    if (!user) {
      res.status(401).json({ error: "Not authenticated" })
      return
    }

    user.name = name.trim()
    // Bio feature - can be extended later
    await user.save()

    const updatedSession = {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      picture: user.picture,
      hasSetUsername: user.hasSetUsername,
      lastUsernameChangeAt: user.lastUsernameChangeAt.toISOString(),
    }
    const signedSession = createSignedCookie(JSON.stringify(updatedSession))
    res.append("Set-Cookie", buildCookie(SESSION_COOKIE_NAME, `${signedSession.value}.${signedSession.signature}`, SESSION_MAX_AGE_SECONDS))

    res.json({ user: updatedSession })
  })
}
