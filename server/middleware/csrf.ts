import crypto from "node:crypto"
import { type Request, type Response, type NextFunction } from "express"
import { getCookieValue } from "../utils/cookies"

const CSRF_COOKIE_NAME = "portal_csrf"
const CSRF_MAX_AGE_SECONDS = 60 * 60 * 24 * 7

function buildCsrfCookie(token: string) {
  const parts = [
    `${CSRF_COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "SameSite=Lax",
    `Max-Age=${CSRF_MAX_AGE_SECONDS}`,
  ]

  if (process.env.NODE_ENV === "production") {
    parts.push("Secure")
  }

  return parts.join("; ")
}

function ensureCsrfCookie(req: Request, res: Response) {
  const existingToken = getCookieValue(req, CSRF_COOKIE_NAME)
  if (existingToken) {
    return existingToken
  }

  const token = crypto.randomBytes(32).toString("hex")
  res.append("Set-Cookie", buildCsrfCookie(token))
  return token
}

function isSafeMethod(method: string) {
  return method === "GET" || method === "HEAD" || method === "OPTIONS"
}

export function csrfProtection(req: Request, res: Response, next: NextFunction) {
  if (!req.path.startsWith("/api/")) {
    next()
    return
  }

  if (req.path.startsWith("/api/auth/google/")) {
    next()
    return
  }

  const csrfToken = ensureCsrfCookie(req, res)

  if (isSafeMethod(req.method)) {
    next()
    return
  }

  const csrfHeader = req.header("x-csrf-token")
  if (!csrfHeader || csrfHeader !== csrfToken) {
    res.status(403).json({ error: "Invalid CSRF token" })
    return
  }

  next()
}
