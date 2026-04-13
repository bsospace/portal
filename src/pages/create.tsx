import type React from "react"
import { useEffect, useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowLeft, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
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
    <div className="container mx-auto max-w-3xl py-8">
      <div className="mb-6">
        <Button variant="ghost" asChild className="mb-4">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
          </Link>
        </Button>
        <h1 className="text-3xl font-bold">Create a New Portal</h1>
        <p className="text-muted-foreground">Set up your personalized link collection</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="rounded-lg border p-6 shadow-sm">
          <div className="grid gap-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="username">Username</Label>
                <Input
                  id="username"
                  placeholder="e.g., smart"
                  value={username}
                  disabled
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="portalName">Portal Name</Label>
                <Input
                  id="portalName"
                  placeholder="e.g., home"
                  value={portalName}
                  onChange={(e) => setPortalName(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))}
                />
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch id="private" checked={isPrivate} onCheckedChange={setIsPrivate} />
              <Label htmlFor="private">Make this portal private</Label>
            </div>

            {isPrivate && (
              <div className="space-y-2">
                <Label htmlFor="accessKey">Access Key</Label>
                <Input
                  id="accessKey"
                  type="password"
                  placeholder="Secret key for accessing your private portal"
                  value={accessKey}
                  onChange={(e) => setAccessKey(e.target.value)}
                />
              </div>
            )}

            <div className="grid gap-4 pt-2 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="themePreset">Theme Preset</Label>
                <select
                  id="themePreset"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={themePreset}
                  onChange={(e) => setThemePreset(e.target.value)}
                >
                  <option value="ocean">Ocean</option>
                  <option value="sunset">Sunset</option>
                  <option value="forest">Forest</option>
                  <option value="minimal">Minimal</option>
                </select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="themeLayout">Link Layout</Label>
                <select
                  id="themeLayout"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={themeLayout}
                  onChange={(e) => setThemeLayout(e.target.value as "grid" | "list")}
                >
                  <option value="grid">Grid</option>
                  <option value="list">List</option>
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {Object.entries(themeColors).map(([key, value]) => (
                <div key={key} className="space-y-2">
                  <Label htmlFor={`theme-${key}`}>{key}</Label>
                  <Input
                    id={`theme-${key}`}
                    value={value}
                    onChange={(e) => setThemeColors((prev) => ({ ...prev, [key]: e.target.value }))}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-semibold">Rich Content Blocks</h2>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("header")}>Add Header</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("text")}>Add Text</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("divider")}>Add Divider</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("image")}>Add Image</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("embed")}>Add Embed</Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addCustomBlock("sticker")}>Add Sticker</Button>
            </div>
          </div>

          {customBlocks.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
              Optional: add rich blocks like headers, text, images, embeds, dividers, and stickers above your links.
            </div>
          ) : (
            <div className="space-y-3">
              {customBlocks.map((block, index) => (
                <div key={block.id} className="rounded-lg border p-4">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-medium">Block #{index + 1}: {block.type}</p>
                    <Button type="button" variant="ghost" size="sm" onClick={() => removeCustomBlock(block.id)}>
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>

                  {block.type === "header" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        placeholder="Heading text"
                        value={block.heading || ""}
                        onChange={(e) => updateCustomBlock(block.id, { heading: e.target.value })}
                      />
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={block.level || 2}
                        onChange={(e) => updateCustomBlock(block.id, { level: Number(e.target.value) as 1 | 2 | 3 })}
                      >
                        <option value={1}>H1</option>
                        <option value={2}>H2</option>
                        <option value={3}>H3</option>
                      </select>
                    </div>
                  )}

                  {block.type === "text" && (
                    <Textarea
                      placeholder="Write your text content"
                      value={block.markdown || ""}
                      onChange={(e) => updateCustomBlock(block.id, { markdown: e.target.value })}
                    />
                  )}

                  {block.type === "image" && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        placeholder="https://example.com/image.png"
                        value={block.imageUrl || ""}
                        onChange={(e) => updateCustomBlock(block.id, { imageUrl: e.target.value })}
                      />
                      <Input
                        placeholder="Caption (optional)"
                        value={block.caption || ""}
                        onChange={(e) => updateCustomBlock(block.id, { caption: e.target.value })}
                      />
                    </div>
                  )}

                  {block.type === "embed" && (
                    <Input
                      placeholder="https://..."
                      value={block.embedUrl || ""}
                      onChange={(e) => updateCustomBlock(block.id, { embedUrl: e.target.value })}
                    />
                  )}

                  {block.type === "sticker" && (
                    <Input
                      placeholder="Emoji (e.g. ⭐)"
                      value={block.emoji || ""}
                      onChange={(e) => updateCustomBlock(block.id, { emoji: e.target.value })}
                    />
                  )}

                  {block.type === "divider" && (
                    <p className="text-sm text-muted-foreground">Divider block will render as a horizontal separator.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Links</h2>
            <Button type="button" variant="outline" size="sm" onClick={addLink} className="h-9 px-4">
              <Plus className="mr-2 h-4 w-4" /> Add Link
            </Button>
          </div>

          {links.map((link, index) => (
            <div key={index} className="rounded-lg border p-6 shadow-sm">
              <div className="grid gap-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-medium">Link #{index + 1}</h3>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeLink(index)}
                    className="h-8 w-8 p-0"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                    <span className="sr-only">Remove link</span>
                  </Button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor={`title-${index}`}>Title</Label>
                    <Input
                      id={`title-${index}`}
                      placeholder="Link title"
                      value={link.title}
                      onChange={(e) => updateLink(index, "title", e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor={`url-${index}`}>URL</Label>
                    <Input
                      id={`url-${index}`}
                      placeholder="https://example.com"
                      value={link.url}
                      onChange={(e) => updateLink(index, "url", e.target.value)}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`description-${index}`}>Description (optional)</Label>
                  <Textarea
                    id={`description-${index}`}
                    placeholder="Brief description of this link"
                    value={link.description}
                    onChange={(e) => updateLink(index, "description", e.target.value)}
                    className="resize-none"
                    rows={2}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor={`icon-${index}`}>Icon URL (optional)</Label>
                  <Input
                    id={`icon-${index}`}
                    placeholder="https://example.com/icon.png"
                    value={link.icon}
                    onChange={(e) => updateLink(index, "icon", e.target.value)}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end">
          <Button type="submit" size="lg" className="h-11 px-8" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent"></div>
                Creating...
              </>
            ) : (
              "Create Portal"
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
