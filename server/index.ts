import path from "node:path"
import compression from "compression"
import express from "express"
import helmet from "helmet"
import { PORT, SESSION_SECRET } from "./config/constants"
import { setupHealthRoute } from "./routes/health"
import { setupAuthRoutes } from "./routes/auth"
import { setupPortalRoutes } from "./routes/portal"
import { initializeCronJobs } from "./services/cronService"

const app = express()

if (!SESSION_SECRET && process.env.NODE_ENV === "production") {
  throw new Error("SESSION_SECRET must be set in production")
}

// Middleware
app.disable("x-powered-by")
app.set("trust proxy", 1)
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }))
app.use(compression())
app.use(express.json({ limit: "1mb" }))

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
