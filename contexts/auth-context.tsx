"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"
import { apiFetch } from "@/lib/api"

type User = {
  id: string
  username: string
  email: string
  name: string
  picture?: string
  hasSetUsername: boolean
  lastUsernameChangeAt: string
}

type AuthContextType = {
  user: User | null
  isLoading: boolean
  signInWithGoogle: () => void
  logout: () => Promise<void>
  updateUsername: (username: string) => Promise<{ ok: boolean; message?: string; nextAllowedAt?: string }>
  checkUsernameAvailability: (username: string) => Promise<{ available: boolean; message: string }>
  isOwner: (username: string) => boolean
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = async () => {
    try {
      const response = await apiFetch("/api/auth/me")

      if (!response.ok) {
        setUser(null)
        return
      }

      const payload = (await response.json()) as { user?: User }
      setUser(payload.user ?? null)
    } catch (error) {
      console.error("Failed to load session:", error)
      setUser(null)
    }
  }

  useEffect(() => {
    void refreshUser().finally(() => {
      setIsLoading(false)
    })
  }, [])

  const signInWithGoogle = () => {
    window.location.href = "/api/auth/google/start"
  }

  const logout = async () => {
    await apiFetch("/api/auth/logout", {
      method: "POST",
    })
    setUser(null)
  }

  const updateUsername = async (username: string) => {
    try {
      const response = await apiFetch("/api/auth/username", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username }),
      })

      const payload = (await response.json()) as {
        user?: User
        error?: string
        nextAllowedAt?: string
      }

      if (!response.ok) {
        const nextAllowedText = payload.nextAllowedAt
          ? ` Next allowed at ${new Date(payload.nextAllowedAt).toLocaleString()}.`
          : ""
        return {
          ok: false,
          message: `${payload.error || "Failed to update username"}${nextAllowedText}`,
          nextAllowedAt: payload.nextAllowedAt,
        }
      }

      if (payload.user) {
        setUser(payload.user)
      }

      return { ok: true }
    } catch (error) {
      console.error("Failed to update username:", error)
      return { ok: false, message: "Failed to update username" }
    }
  }

  const checkUsernameAvailability = async (username: string) => {
    try {
      const response = await apiFetch("/api/auth/check-username", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username }),
      })

      const payload = (await response.json()) as {
        available: boolean
        message: string
        reason?: string
      }

      return {
        available: payload.available,
        message: payload.message,
      }
    } catch (error) {
      console.error("Failed to check username availability:", error)
      return { available: false, message: "Failed to check username availability" }
    }
  }

  const isOwner = (portalUsername: string) => {
    return user?.username === portalUsername.toLowerCase().trim()
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithGoogle, logout, updateUsername, checkUsernameAvailability, isOwner, refreshUser }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

