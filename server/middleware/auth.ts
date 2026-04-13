import { type Request, type Response } from "express"
import { getSessionUser } from "../utils/cookies"
import { type UserSession } from "../../schemas"

export function requireAuthenticated(req: Request, res: Response): UserSession | null {
  const user = getSessionUser(req)
  if (!user) {
    res.status(401).json({ error: "Authentication required" })
    return null
  }

  return user
}
