import path from "node:path"
import compression from "compression"
import cors from "cors"
import express from "express"
import helmet from "helmet"
import rateLimit from "express-rate-limit"
import { PORT, SESSION_SECRET } from "./config/constants"
import { setupHealthRoute } from "./routes/health"
import { setupAuthRoutes } from "./routes/auth"
import { setupPortalRoutes } from "./routes/portal"
import { initializeCronJobs } from "./services/cronService"
import { csrfProtection } from "./middleware/csrf"

const app = express()

const allowedOrigins = (process.env.CORS_ORIGINS || process.env.APP_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean)

if (!SESSION_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("SESSION_SECRET must be set in production")
}

// Middleware
app.disable("x-powered-by")
app.set("trust proxy", process.env.TRUST_PROXY === "true" ? 1 : false)
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        connectSrc: ["'self'", ...allowedOrigins],
        imgSrc: ["'self'", "data:", "https:"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", "data:", "https:"],
        frameAncestors: ["'none'"],
      },
    },
  }),
)
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true)
        return
      }

      if (allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        callback(null, true)
        return
      }

      callback(new Error("CORS origin not allowed"))
    },
    credentials: true,
  }),
)
app.use(compression())
app.use(express.json({ limit: "1mb" }))
app.use(csrfProtection)

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
})

const portalRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
})

app.use("/api/auth", authRateLimiter)
app.use("/api/portals", portalRateLimiter)

// Static files (production only)
const distDir = path.resolve(process.cwd(), "dist")
if (process.env.NODE_ENV === "production") {
  app.use(
    express.static(distDir, {
      maxAge: "1h",
      etag: true,
    }),
  )
}

// Routes
setupHealthRoute(app)
setupAuthRoutes(app)
setupPortalRoutes(app)

// SPA fallback (production only)
if (process.env.NODE_ENV === "production") {
  app.get(/^\/(?!api).*/, (req, res) => {
    res.sendFile(path.join(distDir, "index.html"))
  })
}

// Initialize cron jobs
initializeCronJobs()

// Start server
app.listen(PORT, () => {
  console.log(`API server running on http://localhost:${PORT}`)
})
