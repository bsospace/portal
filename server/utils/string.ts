import crypto from "node:crypto"

export function getParam(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0]
  }

  return value
}

export function getQueryValue(value: string | string[] | undefined) {
  if (Array.isArray(value)) {
    return value[0]
  }

  return value
}

export function encodeCachePart(value: string | number | undefined | null) {
  if (value === undefined || value === null || value === "") {
    return "none"
  }

  return String(value).replace(/[^a-zA-Z0-9:_-]/g, "_")
}

export function hashSecret(secret: string | undefined) {
  if (!secret) {
    return "none"
  }

  return crypto.createHash("sha256").update(secret).digest("hex").slice(0, 16)
}

export function sanitizeUsername(raw: string) {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9_-]/g, "").trim()
  return cleaned || `user${Date.now().toString().slice(-6)}`
}

export function addMonths(baseDate: Date, months: number) {
  const nextDate = new Date(baseDate)
  nextDate.setMonth(nextDate.getMonth() + months)
  return nextDate
}
