import { useEffect, useMemo, useState } from "react"
import { useParams, Link } from "@tanstack/react-router"
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from "lucide-react"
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

type BlockType = "link" | "text" | "image" | "sticker" | "embed" | "divider" | "header"

type PortalTheme = {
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

type BlockItem = {
  id: string
  type: BlockType
  order: number
  content: {
    title?: string
    url?: string
    description?: string
    icon?: string
    markdown?: string
    imageUrl?: string
    caption?: string
    emoji?: string
    embedUrl?: string
    heading?: string
    level?: 1 | 2 | 3
  }
}

type PortalPayload = {
  id: string
  username: string
  portalName: string
  isPrivate: boolean
  blocks?: BlockItem[]
  links?: Array<{ title: string; url: string; description?: string; icon?: string }>
  theme?: PortalTheme
}

function makeBlockId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }

  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

function ensureHttp(url: string) {
  if (!url.trim()) {
    return url
  }

  if (/^https?:\/\//.test(url)) {
    return url
  }

  return `https://${url}`
}

export function EditPortalPage() {
  const { username, portalName } = useParams({ strict: false }) as { username: string; portalName: string }
  const { user, isLoading: authLoading } = useAuth()

  const [loading, setLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isPrivate, setIsPrivate] = useState(false)
  const [accessKey, setAccessKey] = useState("")
  const [themePreset, setThemePreset] = useState("ocean")
  const [themeLayout, setThemeLayout] = useState<"grid" | "list">("grid")
  const [themeColors, setThemeColors] = useState({
    primary: "#0891b2",
    secondary: "#cffafe",
    background: "#f8fafc",
    text: "#0f172a",
    accent: "#22d3ee",
  })
  const [blocks, setBlocks] = useState<BlockItem[]>([])

  const isOwner = useMemo(() => {
    return user?.username === username?.toLowerCase().trim()
  }, [user?.username, username])

  useEffect(() => {
    if (authLoading) {
      return
    }

    if (!isOwner) {
      setLoading(false)
      return
    }

    const fetchPortal = async () => {
      setLoading(true)
      try {
        const response = await apiFetch(`/api/portals/${username}/${portalName}`)
        const data = (await response.json()) as PortalPayload & { error?: string }

        if (!response.ok) {
          toast({
            title: "Error",
            description: data.error || "Failed to load portal",
            variant: "destructive",
          })
          setLoading(false)
          return
        }

        setIsPrivate(Boolean(data.isPrivate))
        setThemePreset(data.theme?.preset || "ocean")
        setThemeLayout(data.theme?.layout || "grid")
        setThemeColors({
          primary: data.theme?.colors?.primary || "#0891b2",
          secondary: data.theme?.colors?.secondary || "#cffafe",
          background: data.theme?.colors?.background || "#f8fafc",
          text: data.theme?.colors?.text || "#0f172a",
          accent: data.theme?.colors?.accent || "#22d3ee",
        })

        if (Array.isArray(data.blocks) && data.blocks.length > 0) {
          setBlocks([...data.blocks].sort((a, b) => a.order - b.order))
        } else {
          const linkBlocks = (data.links || []).map((link, index) => ({
            id: makeBlockId(),
            type: "link" as const,
            order: index,
            content: {
              title: link.title,
              url: link.url,
              description: link.description,
              icon: link.icon,
            },
          }))
          setBlocks(linkBlocks)
        }
      } catch (error) {
        console.error("Error loading portal for edit:", error)
        toast({
          title: "Error",
          description: "Failed to load portal",
          variant: "destructive",
        })
      } finally {
        setLoading(false)
      }
    }

    void fetchPortal()
  }, [authLoading, isOwner, portalName, username])

  const addBlock = (type: BlockType) => {
    setBlocks((prev) => [
      ...prev,
      {
        id: makeBlockId(),
        type,
        order: prev.length,
        content: type === "header" ? { level: 2 } : {},
      },
    ])
  }

  const updateBlock = (id: string, patch: Partial<BlockItem["content"]>) => {
    setBlocks((prev) => prev.map((block) => (block.id === id ? { ...block, content: { ...block.content, ...patch } } : block)))
  }

  const deleteBlock = (id: string) => {
    setBlocks((prev) => prev.filter((block) => block.id !== id).map((block, idx) => ({ ...block, order: idx })))
  }

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= blocks.length) {
      return
    }

    const next = [...blocks]
    const temp = next[index]
    next[index] = next[target]
    next[target] = temp

    setBlocks(next.map((block, idx) => ({ ...block, order: idx })))
  }

  const handleSave = async () => {
    if (!isOwner) {
      return
    }

    const normalizedBlocks = blocks
      .map((block, index) => {
        if (block.type === "link") {
          const title = (block.content.title || "").trim()
          const rawUrl = (block.content.url || "").trim()
          if (!title || !rawUrl) {
            return null
          }

          return {
            ...block,
            order: index,
            content: {
              ...block.content,
              title,
              url: ensureHttp(rawUrl),
            },
          }
        }

        if (block.type === "header" && !(block.content.heading || "").trim()) {
          return null
        }

        if (block.type === "text" && !(block.content.markdown || "").trim()) {
          return null
        }

        if (block.type === "image" && !(block.content.imageUrl || "").trim()) {
          return null
        }

        if (block.type === "embed" && !(block.content.embedUrl || "").trim()) {
          return null
        }

        if (block.type === "sticker" && !(block.content.emoji || "").trim()) {
          return null
        }

        return {
          ...block,
          order: index,
          content: {
            ...block.content,
            imageUrl: block.content.imageUrl ? ensureHttp(block.content.imageUrl) : undefined,
            embedUrl: block.content.embedUrl ? ensureHttp(block.content.embedUrl) : undefined,
          },
        }
      })
      .filter(Boolean)

    if (normalizedBlocks.length === 0) {
      toast({
        title: "Blocks required",
        description: "Add at least one valid block before saving.",
        variant: "destructive",
      })
      return
    }

    const linkBlocks = normalizedBlocks.filter((block) => block?.type === "link")
    const links = linkBlocks.map((block) => ({
      title: block!.content.title!,
      url: block!.content.url!,
      description: block!.content.description || undefined,
      icon: block!.content.icon || undefined,
    }))

    setIsSaving(true)
    try {
      const response = await apiFetch(`/api/portals/${username}/${portalName}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isPrivate,
          accessKey: isPrivate && accessKey.trim() ? accessKey.trim() : undefined,
          blocks: normalizedBlocks,
          links,
          theme: {
            preset: themePreset,
            layout: themeLayout,
            colors: themeColors,
          },
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        toast({
          title: "Error",
          description: data.error || "Failed to save portal",
          variant: "destructive",
        })
        return
      }

      toast({
        title: "Saved",
        description: "Portal has been updated successfully.",
      })

      window.location.href = `/${username}/${portalName}`
    } catch (error) {
      console.error("Error saving portal:", error)
      toast({
        title: "Error",
        description: "Failed to save portal",
        variant: "destructive",
      })
    } finally {
      setIsSaving(false)
    }
  }

  if (authLoading || loading) {
    return (
      <div className="container mx-auto py-10">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="container mx-auto max-w-3xl py-10">
        <div className="rounded-xl border bg-card p-8 text-center">
          <h1 className="text-2xl font-semibold">Sign in required</h1>
          <p className="mt-2 text-muted-foreground">You need to sign in before editing this portal.</p>
          <Button asChild className="mt-4">
            <Link to="/">Go Home</Link>
          </Button>
        </div>
      </div>
    )
  }

  if (!isOwner) {
    return (
      <div className="container mx-auto max-w-3xl py-10">
        <Button variant="ghost" asChild className="mb-4">
          <Link to="/$username/$portalName" params={{ username, portalName }}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Portal
          </Link>
        </Button>
        <div className="rounded-xl border bg-card p-8 text-center">
          <h1 className="text-2xl font-semibold">Owner access only</h1>
          <p className="mt-2 text-muted-foreground">Only the portal owner can edit this portal.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex h-screen gap-0 bg-white">
      {/* Left Panel - Editor Controls */}
      <div className="w-full max-w-md border-r border-slate-200 bg-white overflow-y-auto">
        <div className="p-6 space-y-6">
          {/* Header */}
          <div>
            <div className="mb-4">
              <BackButton />
            </div>
            <h1 className="text-2xl font-bold">Edit Portal</h1>
            <p className="text-sm text-slate-600">/{username}/{portalName}</p>
          </div>

          {/* Theme Settings */}
          <div className="space-y-3 border-t pt-4">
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

            <div className="flex items-center space-x-2">
              <Switch id="private" checked={isPrivate} onCheckedChange={setIsPrivate} />
              <Label htmlFor="private" className="font-normal">Private</Label>
            </div>
          </div>

          {/* Blocks Management */}
          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Content Block ({blocks.length})</h3>
              <Button type="button" variant="ghost" size="sm" onClick={() => addBlock("link")}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            {blocks.length > 0 && (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {blocks.map((block, index) => (
                  <div key={block.id} className="rounded p-2 bg-slate-50 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{block.type} #{index + 1}</span>
                      <div className="flex gap-1">
                        {index > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => moveBlock(block.id, -1)}
                            className="h-5 w-5 p-0"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </Button>
                        )}
                        {index < blocks.length - 1 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => moveBlock(block.id, 1)}
                            className="h-5 w-5 p-0"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </Button>
                        )}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeBlock(block.id)}
                          className="h-5 w-5 p-0"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    {block.type === "link" && (
                      <>
                        <Input
                          placeholder="Title"
                          value={block.content.title || ""}
                          onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                          className="h-7 text-xs"
                        />
                        <Input
                          placeholder="URL"
                          value={block.content.url || ""}
                          onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                          className="h-7 text-xs"
                        />
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Save Button */}
          <div className="flex gap-2 pt-4 border-t">
            <Button variant="outline" className="flex-1" onClick={handleSave} disabled={isSaving}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving} className="flex-1">
              {isSaving ? (
                <>
                  <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent"></div>
                  Saving...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-4 w-4" />
                  Save
                </>
              )}
            </Button>
          </div>
        </div>
      </div>

      {/* Right Panel - Canvas Preview */}
      <div className="flex-1">
        <PortalEditorCanvas>
          <PortalPreview
            portal={{
              username,
              portalName,
              isPrivate,
              links: blocks.filter(b => b.type === "link").map(b => ({
                title: b.content.title || "",
                url: b.content.url || "",
                description: b.content.description,
                icon: b.content.icon,
                _id: b.id,
              })),
              ownerName: user.name,
              ownerPicture: user.picture,
            }}
          />
        </PortalEditorCanvas>
      </div>
    </div>
  )
}
