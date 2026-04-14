import User from "../../models/User"
import { sanitizeUsername } from "../utils/string"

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

export async function generateUniqueUsername(baseUsername: string, excludeUserId?: string) {
  const normalizedBase = sanitizeUsername(baseUsername)

  for (let attempt = 0; attempt < 100; attempt += 1) {
    const candidate = attempt === 0 ? normalizedBase : `${normalizedBase}${attempt}`
    
    // Skip if reserved path
    if (RESERVED_PATHS.includes(candidate.toLowerCase())) {
      continue
    }

    const existingUser = await User.findOne({ username: candidate })

    if (!existingUser) {
      return candidate
    }

    if (excludeUserId && existingUser.id === excludeUserId) {
      return candidate
    }
  }

  return `${normalizedBase}${Date.now().toString().slice(-4)}`
}

export async function updateUserLastActive(userId: string) {
  const now = new Date()
  await User.updateOne(
    { _id: userId },
    {
      $set: {
        lastActiveAt: now,
      },
    },
  )
}
