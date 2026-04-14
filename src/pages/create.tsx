import type React from "react"
import { useEffect, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { Plus, Trash2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BackButton } from "@/components/back-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { PortalEditorCanvas } from "@/components/portal-editor-canvas"
import { PortalPreview } from "@/components/portal-preview"
import { useAuth } from "@/contexts/auth-context"
import { apiFetch } from "@/lib/api"

interface LinkItem {
  title: string
  url: string
  description: string
  icon: string
}

type CustomBlockType = "header" | "text" | "divider" | "image" | "embed" | "sticker"

interface CustomBlock {
  id: string
  type: CustomBlockType
  heading?: string
  level?: 1 | 2 | 3
  markdown?: string
  imageUrl?: string
  caption?: string
  embedUrl?: string
  emoji?: string
}

interface PortalTheme {
  preset?: string
  colors?: {
    primary: string
    secondary: string
    background: string
    text: string
    accent: string
  }
  layout?: "grid" | "list"
}

function makeBlockId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function CreatePortalPage() {
  const navigate = useNavigate()
  const { user, signInWithGoogle } = useAuth()
  const [username, setUsername] = useState("")
  const [portalName, setPortalName] = useState("")
  const [isPrivate, setIsPrivate] = useState(false)
  const [accessKey, setAccessKey] = useState("")
  const [links, setLinks] = useState<LinkItem[]>([{ title: "", url: "", description: "", icon: "" }])
  const [customBlocks, setCustomBlocks] = useState<CustomBlock[]>([])
  const [themePreset, setThemePreset] = useState("ocean")
  const [themeLayout, setThemeLayout] = useState<"grid" | "list">("grid")
  const [themeColors, setThemeColors] = useState({
    primary: "#0891b2",
    secondary: "#cffafe",
    background: "#f8fafc",
    text: "#0f172a",
    accent: "#22d3ee",
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)

    const errorHandler = (e: ErrorEvent) => {
      if (
        e.message === "ResizeObserver loop completed with undelivered notifications." ||
        e.message === "ResizeObserver loop limit exceeded"
      ) {
        e.stopImmediatePropagation()
      }
    }

    window.addEventListener("error", errorHandler)
    return () => window.removeEventListener("error", errorHandler)
  }, [])

  // Protect route - must have set username
  useEffect(() => {
    if (user && !user.hasSetUsername) {
      navigate({ to: "/" })
    }
  }, [user, navigate])

  useEffect(() => {
    if (user?.username) {
      setUsername(user.username)
    }
  }, [user])

  const addLink = () => {
    setLinks([...links, { title: "", url: "", description: "", icon: "" }])
  }

  const removeLink = (index: number) => {
    if (links.length > 1) {
      setLinks(links.filter((_, i) => i !== index))
      return
    }

    toast({
      title: "Cannot remove",
      description: "You need at least one link in your portal",
      variant: "destructive",
    })
  }

  const updateLink = (index: number, field: keyof LinkItem, value: string) => {
    setLinks(links.map((link, i) => (i === index ? { ...link, [field]: value } : link)))
  }

  const addCustomBlock = (type: CustomBlockType) => {
    setCustomBlocks((prev) => [
      ...prev,
      {
        id: makeBlockId(),
        type,
        level: 2,
      },
    ])
  }

  const removeCustomBlock = (id: string) => {
    setCustomBlocks((prev) => prev.filter((block) => block.id !== id))
  }

  const updateCustomBlock = (id: string, patch: Partial<CustomBlock>) => {
    setCustomBlocks((prev) => prev.map((block) => (block.id === id ? { ...block, ...patch } : block)))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!username.trim()) {
      toast({
        title: "Username required",
        description: "Please enter a username for your portal",
        variant: "destructive",
      })
      return
    }

    if (!portalName.trim()) {
      toast({
        title: "Portal name required",
        description: "Please enter a name for your portal",
        variant: "destructive",
      })
      return
    }

    if (isPrivate && !accessKey.trim()) {
      toast({
        title: "Access key required",
        description: "Please enter an access key for your private portal",
        variant: "destructive",
      })
      return
    }

    const validLinks = links.filter((link) => link.title.trim() && link.url.trim())
    if (validLinks.length === 0) {
      toast({
        title: "Links required",
        description: "Please add at least one link with title and URL",
        variant: "destructive",
      })
      return
    }

    const formattedLinks = validLinks.map((link) => {
      let url = link.url
      if (url && !url.match(/^https?:\/\//)) {
        url = `https://${url}`
      }
      return { ...link, url }
    })

    const normalizedCustomBlocks = customBlocks
      .map((block, index) => {
        if (block.type === "header" && block.heading) {
          return {
            id: block.id,
            type: "header",
            order: index,
            content: {
              heading: block.heading,
              level: block.level || 2,
            },
          }
        }

        if (block.type === "text" && block.markdown) {
          return {
            id: block.id,
            type: "text",
            order: index,
            content: {
              markdown: block.markdown,
            },
          }
        }

        if (block.type === "divider") {
          return {
            id: block.id,
            type: "divider",
            order: index,
            content: {},
          }
        }

        if (block.type === "image" && block.imageUrl) {
          return {
            id: block.id,
            type: "image",
            order: index,
            content: {
              imageUrl: block.imageUrl,
              caption: block.caption,
            },
          }
        }

        if (block.type === "embed" && block.embedUrl) {
          return {
            id: block.id,
            type: "embed",
            order: index,
            content: {
              embedUrl: block.embedUrl,
            },
          }
        }

        if (block.type === "sticker" && block.emoji) {
          return {
            id: block.id,
            type: "sticker",
            order: index,
            content: {
              emoji: block.emoji,
            },
          }
        }

        return null
      })
      .filter(Boolean)

    const linkBlocks = formattedLinks.map((link, index) => ({
      id: makeBlockId(),
      type: "link",
      order: normalizedCustomBlocks.length + index,
      content: {
        title: link.title,
        url: link.url,
        description: link.description || undefined,
        icon: link.icon || undefined,
      },
    }))

    const theme: PortalTheme = {
      preset: themePreset,
      layout: themeLayout,
      colors: themeColors,
    }

    setIsSubmitting(true)

    try {
      const response = await apiFetch("/api/portals", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          username,
          portalName,
          isPrivate,
          accessKey: isPrivate ? accessKey : undefined,
          links: formattedLinks,
          blocks: [...normalizedCustomBlocks, ...linkBlocks],
          theme,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        toast({
          title: "Portal created!",
          description: `Your portal is available at /${username}/${portalName}`,
        })

        window.location.href = `/${username}/${portalName}`
        return
      }

      if (response.status === 409) {
        toast({
          title: "Portal already exists",
          description: `A portal with username \"${username}\" and name \"${portalName}\" already exists.`,
          variant: "destructive",
        })
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to create portal",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error creating portal:", error)
      toast({
        title: "Error",
        description: "Failed to create portal. Please try again later.",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (!mounted) {
    return (
      <div className="container mx-auto py-8">
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
        </div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container mx-auto max-w-2xl py-12">
        <div className="rounded-xl border bg-white p-8 text-center shadow-sm">
          <h1 className="mb-3 text-2xl font-semibold">Sign up to create your portal</h1>
          <p className="mb-6 text-muted-foreground">
            Portal uses Google OAuth for secure authentication before you can create or manage content.
          </p>
          <Button onClick={signInWithGoogle}>Continue with Google</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen gap-0 bg-white">
      {/* Left Panel - Editor Controls */}
      <div className="w-full max-w-md border-r border-slate-200 bg-white overflow-y-auto">
        <form onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Header */}
            <div>
              <div className="mb-4">
                <BackButton />
              </div>
              <h1 className="text-2xl font-bold">Create Portal</h1>
              <p className="text-sm text-slate-600">Configure your portal settings</p>
            </div>

            {/* Basic Settings */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold">Basic Settings</h3>
              
              <div className="space-y-1">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  value={username}
                  disabled
                  className="bg-slate-50"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="portalName">Portal Name *</Label>
                <Input
                  id="portalName"
                  placeholder="e.g., home"
                  value={portalName}
                  onChange={(e) => setPortalName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch id="private" checked={isPrivate} onCheckedChange={setIsPrivate} />
                <Label htmlFor="private" className="font-normal">Private portal</Label>
              </div>

              {isPrivate && (
                <div className="space-y-1">
                  <Label htmlFor="accessKey">Access Key</Label>
                  <Input
                    id="accessKey"
                    type="password"
                    placeholder="Secret key"
                    value={accessKey}
                    onChange={(e) => setAccessKey(e.target.value)}
                  />
                </div>
              )}
            </div>

            {/* Theme */}
            <div className="space-y-3 pt-2 border-t">
              <h3 className="text-sm font-semibold">Theme</h3>
              
              <div className="space-y-1">
                <Label htmlFor="themePreset">Preset</Label>
                <select
                  id="themePreset"
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={themePreset}
                  onChange={(e) => setThemePreset(e.target.value)}
                >
                  <option value="ocean">Ocean</option>
                  <option value="sunset">Sunset</option>
                  <option value="forest">Forest</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="themeLayout">Layout</Label>
                <select
                  id="themeLayout"
                  className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={themeLayout}
                  onChange={(e) => setThemeLayout(e.target.value as "grid" | "list")}
                >
                  <option value="grid">Grid</option>
                  <option value="list">List</option>
                </select>
              </div>
            </div>

            {/* Links */}
            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Links ({links.filter(l => l.title && l.url).length})</h3>
                <Button type="button" variant="ghost" size="sm" onClick={addLink}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-2 max-h-96 overflow-y-auto">
                {links.map((link, index) => (
                  <div key={index} className="rounded p-2 bg-slate-50 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{index + 1}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeLink(index)}
                        className="h-6 w-6 p-0"
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                    <Input
                      placeholder="Title"
                      value={link.title}
                      onChange={(e) => updateLink(index, "title", e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      placeholder="URL"
                      value={link.url}
                      onChange={(e) => updateLink(index, "url", e.target.value)}
                      className="h-8 text-xs"
                    />
                    <Input
                      placeholder="Description"
                      value={link.description}
                      onChange={(e) => updateLink(index, "description", e.target.value)}
                      className="h-8 text-xs"
                    />
                  </div>
                ))}
              </div>
            </div>

            <Button type="submit" className="w-full" disabled={isSubmitting || !portalName || links.filter(l => l.title && l.url).length === 0}>
              {isSubmitting ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent"></div>
                  Creating...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Create Portal
                </>
              )}
            </Button>
          </form>
        </div>

      {/* Right Panel - Canvas Preview */}
      <div className="flex-1">
        <PortalEditorCanvas>
          <PortalPreview
            portal={{
              username,
              portalName,
              isPrivate,
              links: links.filter(l => l.title && l.url),
              ownerName: user.name,
              ownerPicture: user.picture,
            }}
          />
        </PortalEditorCanvas>
      </div>
    </div>
  )
}
