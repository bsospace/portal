import { type Router, type Request, type Response } from "express"
import { isRedisEnabled } from "../redis"

export function setupHealthRoute(router: Router) {
  router.get("/api/health", (_req: Request, res: Response) => {
    res.json({ ok: true, redis: isRedisEnabled() ? "enabled" : "disabled" })
  })
}
