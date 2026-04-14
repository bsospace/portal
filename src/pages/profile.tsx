import { useEffect, useState } from "react"
import { AlertCircle, CheckCircle2, Clock, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BackButton } from "@/components/back-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { toast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { apiFetch } from "@/lib/api"

interface UserProfile {
  id: string
  name: string
  email: string
  picture?: string
  bio?: string
}

const USERNAME_CHANGE_COOLDOWN_DAYS = 15

export function ProfilePage() {
  const { user, refreshUser, updateUsername, checkUsernameAvailability } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [usernameValue, setUsernameValue] = useState("")
  const [isSavingUsername, setIsSavingUsername] = useState(false)
  const [isCheckingUsername, setIsCheckingUsername] = useState(false)
  const [usernameAvailability, setUsernameAvailability] = useState<{ available: boolean; message: string } | null>(null)
  const [nextAllowedUsernameDate, setNextAllowedUsernameDate] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    bio: "",
  })

  useEffect(() => {
    if (user && !user.hasSetUsername) {
      window.location.href = "/"
    } else if (user) {
      setProfile({
        id: user.id,
        name: user.name,
        email: user.email,
        picture: user.picture,
        bio: "",
      })
      setFormData({
        name: user.name,
        bio: "",
      })
      setUsernameValue(user.username)
    }
  }, [user])

  const cooldownStart = user?.lastUsernameChangeAt ? new Date(user.lastUsernameChangeAt) : null
  const derivedNextAllowedUsernameDate = cooldownStart && !Number.isNaN(cooldownStart.getTime())
    ? new Date(cooldownStart)
    : null

  if (derivedNextAllowedUsernameDate) {
    derivedNextAllowedUsernameDate.setDate(derivedNextAllowedUsernameDate.getDate() + USERNAME_CHANGE_COOLDOWN_DAYS)
  }

  const isUsernameCooldownActive = Boolean(
    derivedNextAllowedUsernameDate && Date.now() < derivedNextAllowedUsernameDate.getTime(),
  )
  const effectiveNextAllowedUsernameDate = nextAllowedUsernameDate || derivedNextAllowedUsernameDate?.toISOString() || null

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!user || !usernameValue || usernameValue === user.username) {
        setUsernameAvailability(null)
        return
      }

      if (isUsernameCooldownActive) {
        setUsernameAvailability(null)
        return
      }

      const normalizedUsername = usernameValue.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "")
      if (!normalizedUsername && usernameValue) {
        setUsernameAvailability({ available: false, message: "Invalid username format" })
        return
      }

      if (normalizedUsername.length < 3) {
        setUsernameAvailability({ available: false, message: "Username must be at least 3 characters" })
        return
      }

      setIsCheckingUsername(true)
      try {
        const result = await checkUsernameAvailability(normalizedUsername)
        setUsernameAvailability(result)
      } finally {
        setIsCheckingUsername(false)
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [usernameValue, user, checkUsernameAvailability, isUsernameCooldownActive])

  const handleSaveProfile = async () => {
    if (!formData.name.trim()) {
      toast({ title: "Error", description: "Name is required", variant: "destructive" })
      return
    }

    setIsSaving(true)
    try {
      const response = await apiFetch("/api/auth/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: formData.name.trim(),
          bio: formData.bio.trim(),
        }),
      })

      if (!response.ok) {
        const data = await response.json()
        throw new Error(data.error || "Failed to update profile")
      }

      await refreshUser()
      toast({ title: "Success", description: "Profile updated successfully" })
      setIsEditing(false)
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update profile",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  const handleSaveUsername = async () => {
    if (!user) {
      return
    }

    const normalizedUsername = usernameValue.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "")

    if (!normalizedUsername) {
      toast({ title: "Invalid username", description: "Please provide a valid username.", variant: "destructive" })
      return
    }

    if (isUsernameCooldownActive) {
      toast({
        title: "Cannot change username yet",
        description: effectiveNextAllowedUsernameDate
          ? `You can change it again after ${new Date(effectiveNextAllowedUsernameDate).toLocaleString()}.`
          : `You can only change username once every ${USERNAME_CHANGE_COOLDOWN_DAYS} days.`,
        variant: "destructive",
      })
      return
    }

    if (!usernameAvailability?.available) {
      toast({
        title: "Invalid username",
        description: usernameAvailability?.message || "This username is not available.",
        variant: "destructive",
      })
      return
    }

    setIsSavingUsername(true)
    const result = await updateUsername(normalizedUsername)
    setIsSavingUsername(false)

    if (!result.ok) {
      if (result.message?.includes("once every")) {
        if (result.nextAllowedAt) {
          setNextAllowedUsernameDate(result.nextAllowedAt)
        }
      }

      toast({ title: "Cannot change username", description: result.message || "Please try again.", variant: "destructive" })
      return
    }

    setUsernameValue(normalizedUsername)
    setUsernameAvailability(null)
    toast({ title: "Username updated", description: "Your username has been updated successfully." })
  }

  if (!user || !user.hasSetUsername) {
    return null
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="container mx-auto max-w-2xl px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex items-center gap-4">
          <BackButton />
          <div>
            <h1 className="text-3xl font-bold text-slate-900">My Profile</h1>
            <p className="mt-1 text-slate-600">Manage your account and personal information</p>
          </div>
        </div>

        {/* Profile Card */}
        <Card className="border-cyan-100">
          <CardHeader>
            <CardTitle>Profile Information</CardTitle>
            <CardDescription>Update your personal details</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Avatar Section */}
            <div className="flex items-center gap-6">
              <Avatar className="h-24 w-24 border-2 border-cyan-200">
                <AvatarImage src={user.picture} alt={user.name} />
                <AvatarFallback className="bg-cyan-100 text-cyan-900">
                  {user.name
                    .split(" ")
                    .map((n) => n[0])
                    .join("")
                    .toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <p className="text-sm font-medium text-slate-600">Avatar</p>
                <p className="text-xs text-slate-500">Synced from Google Account</p>
              </div>
            </div>

            {/* Form Fields */}
            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="name">Full Name</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={user.email}
                    disabled
                    className="mt-1"
                  />
                  <p className="mt-1 text-xs text-slate-500">Email is managed by your Google account</p>
                </div>

                <div>
                  <Label htmlFor="bio">Bio</Label>
                  <Textarea
                    id="bio"
                    placeholder="Tell us about yourself..."
                    value={formData.bio}
                    onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                    className="mt-1 resize-none"
                    rows={4}
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {formData.bio.length}/500 characters
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-4">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsEditing(false)
                      setFormData({
                        name: user.name,
                        bio: profile?.bio || "",
                      })
                    }}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSaveProfile}
                    disabled={isSaving}
                    className="gap-2 bg-cyan-700 hover:bg-cyan-800"
                  >
                    {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                    Save Changes
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-sm font-medium text-slate-600">Full Name</p>
                  <p className="mt-1 text-slate-900">{user.name}</p>
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-600">Email</p>
                  <p className="mt-1 text-slate-900">{user.email}</p>
                </div>

                <div>
                  <p className="text-sm font-medium text-slate-600">Bio</p>
                  <p className="mt-1 text-slate-900">
                    {profile?.bio || "No bio added yet"}
                  </p>
                </div>

                <div className="pt-4">
                  <Button
                    onClick={() => setIsEditing(true)}
                    className="gap-2 bg-cyan-700 hover:bg-cyan-800"
                  >
                    Edit Profile
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Username Settings */}
        <Card className="mt-6 border-cyan-100">
          <CardHeader>
            <CardTitle>Username Settings</CardTitle>
            <CardDescription>Change the username used across your portals</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isUsernameCooldownActive && effectiveNextAllowedUsernameDate && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <Clock className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-600" />
                <div className="text-sm text-amber-900">
                  <p className="font-medium">Cannot change username yet</p>
                  <p>You can change it again after {new Date(effectiveNextAllowedUsernameDate).toLocaleString()}.</p>
                </div>
              </div>
            )}

            <div>
              <Label htmlFor="username">Username</Label>
              <Input
                id="username"
                value={usernameValue}
                onChange={(e) => setUsernameValue(e.target.value)}
                className="mt-1"
                disabled={isUsernameCooldownActive}
              />
              <p className="mt-1 text-xs text-slate-500">Lowercase letters, numbers, underscores and hyphens only</p>
            </div>

            {usernameValue && usernameValue !== user.username && (
              <div className="space-y-1">
                {isUsernameCooldownActive ? null : isCheckingUsername ? (
                  <div className="flex items-center gap-2 text-sm">
                    <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    <span className="text-muted-foreground">Checking availability...</span>
                  </div>
                ) : usernameAvailability ? (
                  <div
                    className={`flex items-start gap-2 rounded p-2 ${
                      usernameAvailability.available ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"
                    }`}
                  >
                    {usernameAvailability.available ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                    )}
                    <span className="text-sm">{usernameAvailability.message}</span>
                  </div>
                ) : null}
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setUsernameValue(user.username)
                  setUsernameAvailability(null)
                }}
                disabled={isSavingUsername || isUsernameCooldownActive}
              >
                Reset
              </Button>
              <Button
                onClick={handleSaveUsername}
                disabled={
                  isSavingUsername ||
                  isUsernameCooldownActive ||
                  !usernameAvailability?.available ||
                  usernameValue === user.username ||
                  !usernameValue
                }
                className="gap-2 bg-cyan-700 hover:bg-cyan-800"
              >
                {isSavingUsername && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Username
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
