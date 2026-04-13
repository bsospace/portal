export const CACHE_TTL = {
  publicPortals: 60,
  userPortals: 30,
  portalDetail: 30,
} as const

export const SESSION_COOKIE_NAME = "portal_session"
export const OAUTH_COOKIE_NAME = "portal_oauth"
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7
export const OAUTH_COOKIE_MAX_AGE_SECONDS = 60 * 10
export const USERNAME_CHANGE_COOLDOWN_DAYS = 15
export const PORTAL_ACTIVITY_EXTENSION_MONTHS = 6

export const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
export const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET
export const SESSION_SECRET = process.env.SESSION_SECRET || ""
export const APP_URL = process.env.APP_URL || process.env.BASE_URL || "http://localhost:3000"
export const PORT = Number(process.env.PORT || 3000)
export const CRON_TIMEZONE = process.env.CRON_TIMEZONE || "Asia/Bangkok"
