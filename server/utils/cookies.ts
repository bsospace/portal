import crypto from "node:crypto"
import { type Request } from "express"
import { SESSION_COOKIE_NAME, SESSION_SECRET } from "../config/constants"
import { type SignedCookiePayload, type UserSession } from "../../schemas"

function toBase64Url(input: Buffer) {
  return input.toString("base64url")
}

function fromBase64Url(input: string) {
  return Buffer.from(input, "base64url")
}

function getSessionEncryptionKey() {
  return crypto.createHash("sha256").update(SESSION_SECRET || "dev-secret").digest()
}

function encryptCookieValue(value: string) {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", getSessionEncryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()])
  const tag = cipher.getAuthTag()

  return `v1.${toBase64Url(iv)}.${toBase64Url(encrypted)}.${toBase64Url(tag)}`
}

function decryptCookieValue(value: string) {
  if (!value.startsWith("v1.")) {
    return value
  }

  const parts = value.split(".")
  if (parts.length !== 4) {
    return null
  }

  const [, ivPart, encryptedPart, tagPart] = parts
  const iv = fromBase64Url(ivPart)
  const encrypted = fromBase64Url(encryptedPart)
  const tag = fromBase64Url(tagPart)

  try {
    const decipher = crypto.createDecipheriv("aes-256-gcm", getSessionEncryptionKey(), iv)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
    return decrypted.toString("utf8")
  } catch {
    return null
  }
}

function createCookieSignature(value: string) {
  return toBase64Url(crypto.createHmac("sha256", SESSION_SECRET || "dev-secret").update(value).digest())
}

export function createSignedCookie(value: string): SignedCookiePayload {
  const encryptedValue = encryptCookieValue(value)
  return {
    value: encryptedValue,
    signature: createCookieSignature(encryptedValue),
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

  return decryptCookieValue(value)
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
