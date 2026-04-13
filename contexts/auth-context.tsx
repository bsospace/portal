"use client"

import { createContext, useContext, useEffect, useState, type ReactNode } from "react"

type User = {
  id: string
  username: string
  email: string
  name: string
  picture?: string
}

type AuthContextType = {
  user: User | null
  isLoading: boolean
  signInWithGoogle: () => void
  logout: () => Promise<void>
  updateUsername: (username: string) => Promise<{ ok: boolean; message?: string }>
  isOwner: (username: string) => boolean
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const refreshUser = async () => {
    try {
      const response = await fetch("/api/auth/me", {
        credentials: "include",
      })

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
    await fetch("/api/auth/logout", {
      method: "POST",
      credentials: "include",
    })
    setUser(null)
  }

  const updateUsername = async (username: string) => {
    try {
      const response = await fetch("/api/auth/username", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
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

  const isOwner = (portalUsername: string) => {
    return user?.username === portalUsername.toLowerCase().trim()
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithGoogle, logout, updateUsername, isOwner, refreshUser }}>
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

