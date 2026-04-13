import crypto from "node:crypto"
import { type Request } from "express"
import { SESSION_SECRET } from "../config/constants"
import { type SignedCookiePayload, type UserSession } from "../../schemas"

function toBase64Url(input: Buffer) {
  return input.toString("base64url")
}

function createCookieSignature(value: string) {
  return toBase64Url(crypto.createHmac("sha256", SESSION_SECRET || "dev-secret").update(value).digest())
}

export function createSignedCookie(value: string): SignedCookiePayload {
  return {
    value,
    signature: createCookieSignature(value),
  }
}

export function verifySignedCookie(signedValue: string) {
  const separatorIndex = signedValue.lastIndexOf(".")
  if (separatorIndex <= 0) {
    return null
  }

  const value = signedValue.slice(0, separatorIndex)
  const signature = signedValue.slice(separatorIndex + 1)
  const expectedSignature = createCookieSignature(value)

  const receivedBuffer = Buffer.from(signature)
  const expectedBuffer = Buffer.from(expectedSignature)
  if (receivedBuffer.length !== expectedBuffer.length) {
    return null
  }

  if (!crypto.timingSafeEqual(receivedBuffer, expectedBuffer)) {
    return null
  }

  return value
}

export function getCookieValue(req: Request, name: string) {
  const cookieHeader = req.headers.cookie
  if (!cookieHeader) {
    return null
  }

  const cookieEntries = cookieHeader.split(";")
  for (const entry of cookieEntries) {
    const [rawKey, ...rawValueParts] = entry.trim().split("=")
    if (rawKey === name) {
      return decodeURIComponent(rawValueParts.join("="))
    }
  }

  return null
}

export function buildCookie(name: string, value: string, maxAgeSeconds: number) {
  const cookieParts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAgeSeconds}`,
  ]

  if (process.env.NODE_ENV === "production") {
    cookieParts.push("Secure")
  }

  return cookieParts.join("; ")
}

export function buildExpiredCookie(name: string) {
  const cookieParts = [`${name}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"]

  if (process.env.NODE_ENV === "production") {
    cookieParts.push("Secure")
  }

  return cookieParts.join("; ")
}

export function getSessionUser(req: Request): UserSession | null {
  const { SESSION_COOKIE_NAME } = require("../config/constants")
  const rawCookie = getCookieValue(req, SESSION_COOKIE_NAME)
  if (!rawCookie) {
    return null
  }

  const verifiedValue = verifySignedCookie(rawCookie)
  if (!verifiedValue) {
    return null
  }

  try {
    return JSON.parse(verifiedValue) as UserSession
  } catch {
    return null
  }
}
