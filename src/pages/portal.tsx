import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearch } from "@tanstack/react-router"
import { ArrowDown, ArrowLeft, ArrowUp, BarChart3, Edit2, Lock, MoreVertical, Plus, Save, Trash2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BackButton } from "@/components/back-button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/use-toast"
import { PortalAccessForm } from "@/components/portal-access-form"
import { LinkDialog } from "@/components/link-dialog"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { useAuth } from "@/contexts/auth-context"
import { apiFetch } from "@/lib/api"

interface LinkItem {
  _id?: string
  title: string
  url: string
  description?: string
  icon?: string
  iconType?: "emoji" | "image"
}

type BlockType = "link" | "text" | "image" | "sticker" | "embed" | "divider" | "header"

interface BlockItem {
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

interface Portal {
  id: string
  username: string
  portalName: string
  slug: string
  isPrivate: boolean
  links: LinkItem[]
  blocks?: BlockItem[]
  theme?: PortalTheme
  createdAt: string
  updatedAt: string
}

export function PortalPage() {
  const params = useParams({ strict: false }) as { username: string; portalName: string }
  const search = useSearch({ strict: false }) as { key?: string }
  const { isOwner } = useAuth()
  const [portal, setPortal] = useState<Portal | null>(null)
  const [loading, setLoading] = useState(true)
  const [accessGranted, setAccessGranted] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [isPrivatePortal, setIsPrivatePortal] = useState(false)
  const [privateAccessKey, setPrivateAccessKey] = useState<string | null>(null)
  const hasTrackedViewRef = useRef(false)
    const [isEditMode, setIsEditMode] = useState(false)
    const [editingBlocks, setEditingBlocks] = useState<BlockItem[]>([])
    const [isSavingEdits, setIsSavingEdits] = useState(false)
    const [editThemePreset, setEditThemePreset] = useState("ocean")
    const [editThemeLayout, setEditThemeLayout] = useState<"grid" | "list">("grid")
    const [editIsPrivate, setEditIsPrivate] = useState(false)
    const [editAccessKey, setEditAccessKey] = useState("")

  const { username, portalName } = params
  const keyFromQuery = search.key
  const portalAccessStorageKey = `portal-access:${username}/${portalName}`

  useEffect(() => {
    setMounted(true)

    const persistedKey = sessionStorage.getItem(portalAccessStorageKey)
    if (persistedKey) {
      setPrivateAccessKey(persistedKey)
    } else if (keyFromQuery) {
      setPrivateAccessKey(keyFromQuery)
      sessionStorage.setItem(portalAccessStorageKey, keyFromQuery)
    }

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
  }, [keyFromQuery, portalAccessStorageKey])

  useEffect(() => {
    if (!mounted) {
      return
    }

    const fetchPortal = async () => {
      setLoading(true)

      try {
        const headers: Record<string, string> = {}
        if (privateAccessKey) {
          headers["X-Access-Key"] = privateAccessKey
        }

        const response = await apiFetch(`/api/portals/${username}/${portalName}`, {
          headers,
        })
        const data = await response.json()

        if (response.ok) {
          setPortal(data)
          setAccessGranted(true)
        } else if (response.status === 403 && data.isPrivate) {
          setIsPrivatePortal(true)
          setAccessGranted(false)
          if (!keyFromQuery) {
            sessionStorage.removeItem(portalAccessStorageKey)
            setPrivateAccessKey(null)
          }
        } else {
          toast({
            title: "Error",
            description: data.error || "Failed to load portal",
            variant: "destructive",
          })
          setPortal(null)
        }
      } catch (error) {
        console.error("Error fetching portal:", error)
        toast({
          title: "Error",
          description: "Failed to load portal. Please try again later.",
          variant: "destructive",
        })
        setPortal(null)
      } finally {
        setLoading(false)
      }
    }

    fetchPortal()
  }, [username, portalName, privateAccessKey, mounted, keyFromQuery, portalAccessStorageKey])

  useEffect(() => {
    if (!portal || hasTrackedViewRef.current) {
      return
    }

    hasTrackedViewRef.current = true
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }

    if (privateAccessKey) {
      headers["X-Access-Key"] = privateAccessKey
    }

    void apiFetch(`/api/portals/${username}/${portalName}/analytics/events`, {
      method: "POST",
      headers,
      body: JSON.stringify({ event: "view" }),
    })
  }, [portal, privateAccessKey, username, portalName])

  const handleAccessSubmit = async (submittedKey: string) => {
    try {
      const response = await apiFetch(`/api/portals/${username}/${portalName}`, {
        headers: {
          "X-Access-Key": submittedKey,
        },
      })
      const data = await response.json()

      if (response.ok) {
        setPortal(data)
        setAccessGranted(true)
        setPrivateAccessKey(submittedKey)
        sessionStorage.setItem(portalAccessStorageKey, submittedKey)

        const url = new URL(window.location.href)
        url.searchParams.delete("key")
        window.history.pushState({}, "", url.toString())

        toast({
          title: "Access granted",
          description: "You now have access to this private portal",
        })
      } else {
        toast({
          title: "Access denied",
          description: "The access key you provided is incorrect",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error submitting access key:", error)
      toast({
        title: "Error",
        description: "Failed to verify access key. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleAddLink = async (newLink: Omit<LinkItem, "_id">) => {
    if (!portal) {
      return
    }

    try {
      const response = await apiFetch(`/api/portals/${username}/${portalName}/links`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(newLink),
      })

      const data = await response.json()

      if (response.ok) {
        setPortal(data)
        toast({
          title: "Link added",
          description: `\"${newLink.title}\" has been added to your portal.`,
        })
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to add link",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error adding link:", error)
      toast({
        title: "Error",
        description: "Failed to add link. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleEditLink = async (updatedLink: LinkItem) => {
    if (!portal || !updatedLink._id) {
      return
    }

    try {
      const response = await apiFetch(
        `/api/portals/${username}/${portalName}/links?linkId=${updatedLink._id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updatedLink),
        },
      )

      const data = await response.json()

      if (response.ok) {
        setPortal(data)
        toast({
          title: "Link updated",
          description: `\"${updatedLink.title}\" has been updated.`,
        })
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to update link",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error updating link:", error)
      toast({
        title: "Error",
        description: "Failed to update link. Please try again.",
        variant: "destructive",
      })
    }
  }

  const handleDeleteLink = async (id: string) => {
    if (!portal) {
      return
    }

    const linkToDelete = portal.links.find((link) => link._id === id)

    try {
      const response = await apiFetch(`/api/portals/${username}/${portalName}/links?linkId=${id}`, {
        method: "DELETE",
      })

      const data = await response.json()

      if (response.ok) {
        setPortal(data)
        toast({
          title: "Link deleted",
          description: `\"${linkToDelete?.title}\" has been removed from your portal.`,
        })
      } else {
        toast({
          title: "Error",
          description: data.error || "Failed to delete link",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error deleting link:", error)
      toast({
        title: "Error",
        description: "Failed to delete link. Please try again.",
        variant: "destructive",
      })
    }
  }

  const trackLinkClick = (linkId?: string) => {
    if (!linkId) {
      return
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    }

    if (privateAccessKey) {
      headers["X-Access-Key"] = privateAccessKey
    }

    void apiFetch(`/api/portals/${username}/${portalName}/analytics/events`, {
      method: "POST",
      headers,
      body: JSON.stringify({ event: "link_click", linkId }),
    })
  }

  const makeBlockId = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID()
    }
    return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  }

  const ensureHttp = (url: string) => {
    if (!url.trim()) return url
    if (/^https?:\/\//.test(url)) return url
    return `https://${url}`
  }

  const enableEditMode = () => {
    if (!portal) return
    setEditingBlocks(portal.blocks || [])
    setEditThemePreset(portal.theme?.preset || "ocean")
    setEditThemeLayout(portal.theme?.layout || "grid")
    setEditIsPrivate(portal.isPrivate || false)
    setEditAccessKey("")
    setIsEditMode(true)
  }

  const disableEditMode = () => {
    setIsEditMode(false)
    setEditingBlocks([])
  }

  const addBlock = (type: BlockType) => {
    setEditingBlocks((prev) => [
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
    setEditingBlocks((prev) =>
      prev.map((block) =>
        block.id === id ? { ...block, content: { ...block.content, ...patch } } : block
      )
    )
  }

  const deleteBlock = (id: string) => {
    setEditingBlocks((prev) =>
      prev
        .filter((block) => block.id !== id)
        .map((block, idx) => ({ ...block, order: idx }))
    )
  }

  const moveBlock = (index: number, direction: -1 | 1) => {
    const target = index + direction
    if (target < 0 || target >= editingBlocks.length) return

    const next = [...editingBlocks]
    const temp = next[index]
    next[index] = next[target]
    next[target] = temp

    setEditingBlocks(next.map((block, idx) => ({ ...block, order: idx })))
  }

  const handleSaveEdits = async () => {
    if (!isEditMode) return

    const normalizedBlocks = editingBlocks
      .map((block, index) => {
        if (block.type === "link") {
          const title = (block.content.title || "").trim()
          const rawUrl = (block.content.url || "").trim()
          if (!title || !rawUrl) return null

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

        if (block.type === "header" && !(block.content.heading || "").trim()) return null
        if (block.type === "text" && !(block.content.markdown || "").trim()) return null
        if (block.type === "image" && !(block.content.imageUrl || "").trim()) return null
        if (block.type === "embed" && !(block.content.embedUrl || "").trim()) return null
        if (block.type === "sticker" && !(block.content.emoji || "").trim()) return null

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

    const linkBlocks = normalizedBlocks.filter((block) => block?.type === "link")
    const links = linkBlocks.map((block) => ({
      title: block!.content.title!,
      url: block!.content.url!,
      description: block!.content.description || undefined,
      icon: block!.content.icon || undefined,
    }))

    setIsSavingEdits(true)
    try {
      const response = await apiFetch(`/api/portals/${username}/${portalName}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          isPrivate: editIsPrivate,
          accessKey: editIsPrivate && editAccessKey.trim() ? editAccessKey.trim() : undefined,
          blocks: normalizedBlocks,
          links,
          theme: {
            preset: editThemePreset,
            layout: editThemeLayout,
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

      setPortal(data)
      toast({
        title: "Saved",
        description: "Portal has been updated successfully.",
      })
      setIsEditMode(false)
    } catch (error) {
      console.error("Error saving portal:", error)
      toast({
        title: "Error",
        description: "Failed to save portal",
        variant: "destructive",
      })
    } finally {
      setIsSavingEdits(false)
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

  if (loading) {
    return (
      <div className="container mx-auto flex min-h-[70vh] items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
          <p>Loading portal...</p>
        </div>
      </div>
    )
  }

  if (!portal && !isPrivatePortal) {
    return (
      <div className="container mx-auto py-12 text-center">
        <h1 className="mb-4 text-2xl font-bold">Portal Not Found</h1>
        <p className="mb-8 text-muted-foreground">The portal you are looking for does not exist.</p>
        <BackButton />
      </div>
    )
  }

  if (isPrivatePortal && !accessGranted) {
    return (
      <div className="container mx-auto max-w-md py-12">
        <div className="mb-4">
          <BackButton />
        </div>

        <div className="overflow-hidden rounded-lg border shadow-sm">
          <div className="border-b p-6">
            <div className="flex items-center">
              <Lock className="mr-2 h-5 w-5" />
              <h2 className="text-xl font-semibold">Private Portal</h2>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">This portal requires an access key</p>
          </div>
          <div className="p-6">
            <PortalAccessForm onSubmit={handleAccessSubmit} />
          </div>
        </div>
      </div>
    )
  }

  if (!portal) {
    return null
  }

  const isPortalOwner = isOwner(portal.username)
  const sortedBlocks = [...(portal.blocks || [])].sort((a, b) => a.order - b.order)

  const themeStyles: Record<string, string> = {}
  if (portal.theme?.colors) {
    themeStyles.backgroundColor = portal.theme.colors.background
    themeStyles.color = portal.theme.colors.text
    themeStyles.borderColor = portal.theme.colors.accent
  }

  const linkLayoutClass = portal.theme?.layout === "list" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"

  const renderLinkCard = (linkLike: { id?: string; title: string; url: string; icon?: string; description?: string }, allowEdit = false) => {
    const isEmoji = linkLike.icon && !linkLike.icon.startsWith("http") && !linkLike.icon.startsWith("/")

    return (
      <div key={linkLike.id || linkLike.title} className="group relative">
        <a
          href={linkLike.url}
          target="_blank"
          rel="noopener noreferrer"
          className="block"
          onClick={() => trackLinkClick(linkLike.id)}
        >
          <div className="flex flex-col items-center rounded-xl border p-4 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-md">
            <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-xl bg-slate-50">
              {isEmoji ? (
                <span className="text-4xl">{linkLike.icon}</span>
              ) : linkLike.icon ? (
                <img
                  src={linkLike.icon || "/placeholder.svg"}
                  alt=""
                  className="h-12 w-12 object-contain"
                  onError={(e) => {
                    ;(e.target as HTMLImageElement).src = "/placeholder.svg?height=48&width=48"
                  }}
                />
              ) : (
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200">
                  <span className="text-xl font-medium text-slate-500">{linkLike.title.charAt(0).toUpperCase()}</span>
                </div>
              )}
            </div>
            <h3 className="line-clamp-2 text-center text-sm font-medium">{linkLike.title}</h3>
            {linkLike.description && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{linkLike.description}</p>}
          </div>
        </a>

        {allowEdit && isPortalOwner && (
          <div className="absolute right-1 top-1 opacity-0 transition-opacity group-hover:opacity-100">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">Open menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem asChild>
                  <LinkDialog
                    onSave={handleEditLink}
                    editLink={{
                      _id: linkLike.id,
                      title: linkLike.title,
                      url: linkLike.url,
                      description: linkLike.description,
                      icon: linkLike.icon,
                    }}
                    buttonLabel="Edit"
                    buttonVariant="ghost"
                    buttonIcon={false}
                    className="w-full cursor-pointer justify-start"
                  />
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button variant="ghost" className="w-full justify-start text-destructive">
                        <Trash2 className="mr-2 h-4 w-4" />
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete link</AlertDialogTitle>
                        <AlertDialogDescription>
                          Are you sure you want to delete \"{linkLike.title}\"? This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => {
                            if (linkLike.id) {
                              handleDeleteLink(linkLike.id)
                            }
                          }}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-6xl py-8" style={themeStyles}>
      <div className="mb-4">
        <BackButton />
      </div>

      <div className="mb-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">
              /{portal.username}/{portal.portalName}
            </h1>
            {(isEditMode ? editIsPrivate : portal.isPrivate) && (
              <div className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">Private</div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPortalOwner && (
              <Button variant={isEditMode ? "default" : "outline"} size="sm" onClick={isEditMode ? disableEditMode : enableEditMode}>
                {isEditMode ? (
                  <>
                    <X className="mr-2 h-4 w-4" />
                    Done
                  </>
                ) : (
                  <>
                    <Edit2 className="mr-2 h-4 w-4" />
                    Edit
                  </>
                )}
              </Button>
            )}
            {isPortalOwner && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/$username/$portalName/analytics" params={{ username: portal.username, portalName: portal.portalName }}>
                  <BarChart3 className="mr-2 h-4 w-4" />
                  Analytics
                </Link>
              </Button>
            )}
            {isPortalOwner && !isEditMode && <LinkDialog onSave={handleAddLink} buttonVariant="default" buttonSize="sm" />}
          </div>
        </div>
        <p className="text-muted-foreground">A collection of curated links</p>
      </div>

      {isEditMode ? (
        <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
          <div className="rounded-xl border bg-card p-4 lg:sticky lg:top-6 lg:max-h-[calc(100vh-4rem)] lg:overflow-y-auto">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-semibold">Edit Portal</h2>
                <p className="text-sm text-muted-foreground">Manage content blocks and preview changes live.</p>
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="space-y-1">
                  <Label htmlFor="themePreset">Theme preset</Label>
                  <select
                    id="themePreset"
                    className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={editThemePreset}
                    onChange={(e) => setEditThemePreset(e.target.value)}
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
                    value={editThemeLayout}
                    onChange={(e) => setEditThemeLayout(e.target.value as "grid" | "list")}
                  >
                    <option value="grid">Grid</option>
                    <option value="list">List</option>
                  </select>
                </div>

                <div className="flex items-center justify-between rounded-md border p-3">
                  <Label htmlFor="editPrivate" className="font-normal">Private portal</Label>
                  <Switch id="editPrivate" checked={editIsPrivate} onCheckedChange={setEditIsPrivate} />
                </div>

                {editIsPrivate && (
                  <div className="space-y-1">
                    <Label htmlFor="editAccessKey">New access key (optional)</Label>
                    <Input
                      id="editAccessKey"
                      type="password"
                      placeholder="Leave blank to keep current key"
                      value={editAccessKey}
                      onChange={(e) => setEditAccessKey(e.target.value)}
                    />
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold">Blocks ({editingBlocks.length})</h3>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("link")}>+ Link</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("text")}>+ Text</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("header")}>+ Header</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("image")}>+ Image</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("sticker")}>+ Sticker</Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => addBlock("embed")}>+ Embed</Button>
                </div>
                <Button type="button" variant="ghost" size="sm" className="w-full" onClick={() => addBlock("divider")}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Divider
                </Button>

                {editingBlocks.length > 0 ? (
                  <div className="space-y-3">
                    {editingBlocks.map((block, index) => (
                      <div key={block.id} className="space-y-2 rounded-lg border bg-background p-3">
                        <div className="flex items-center justify-between">
                          <div className="text-sm font-medium capitalize">
                            {block.type} #{index + 1}
                          </div>
                          <div className="flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => moveBlock(index, -1)}
                              disabled={index === 0}
                            >
                              <ArrowUp className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => moveBlock(index, 1)}
                              disabled={index === editingBlocks.length - 1}
                            >
                              <ArrowDown className="h-3 w-3" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-destructive"
                              onClick={() => deleteBlock(block.id)}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        </div>

                        {block.type === "link" && (
                          <div className="space-y-2">
                            <Input
                              placeholder="Link title"
                              value={block.content.title || ""}
                              onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                            />
                            <Input
                              placeholder="https://example.com"
                              value={block.content.url || ""}
                              onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                            />
                            <Input
                              placeholder="Description (optional)"
                              value={block.content.description || ""}
                              onChange={(e) => updateBlock(block.id, { description: e.target.value })}
                            />
                            <Input
                              placeholder="Icon emoji or image URL (optional)"
                              value={block.content.icon || ""}
                              onChange={(e) => updateBlock(block.id, { icon: e.target.value })}
                            />
                          </div>
                        )}

                        {block.type === "header" && (
                          <div className="space-y-2">
                            <Input
                              placeholder="Heading text"
                              value={block.content.heading || ""}
                              onChange={(e) => updateBlock(block.id, { heading: e.target.value })}
                            />
                            <select
                              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                              value={block.content.level || 2}
                              onChange={(e) => updateBlock(block.id, { level: Number(e.target.value) as 1 | 2 | 3 })}
                            >
                              <option value={1}>H1</option>
                              <option value={2}>H2</option>
                              <option value={3}>H3</option>
                            </select>
                          </div>
                        )}

                        {block.type === "text" && (
                          <Textarea
                            placeholder="Write text content..."
                            value={block.content.markdown || ""}
                            onChange={(e) => updateBlock(block.id, { markdown: e.target.value })}
                            rows={4}
                          />
                        )}

                        {block.type === "image" && (
                          <div className="space-y-2">
                            <Input
                              placeholder="Image URL"
                              value={block.content.imageUrl || ""}
                              onChange={(e) => updateBlock(block.id, { imageUrl: e.target.value })}
                            />
                            <Input
                              placeholder="Caption (optional)"
                              value={block.content.caption || ""}
                              onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                            />
                          </div>
                        )}

                        {block.type === "sticker" && (
                          <Input
                            placeholder="Emoji"
                            value={block.content.emoji || ""}
                            onChange={(e) => updateBlock(block.id, { emoji: e.target.value })}
                          />
                        )}

                        {block.type === "embed" && (
                          <Input
                            placeholder="Embed URL"
                            value={block.content.embedUrl || ""}
                            onChange={(e) => updateBlock(block.id, { embedUrl: e.target.value })}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No blocks yet. Add your first block to start composing this portal.</p>
                )}
              </div>

              <div className="flex gap-2 border-t pt-4">
                <Button type="button" variant="outline" className="flex-1" onClick={disableEditMode}>
                  Cancel
                </Button>
                <Button type="button" className="flex-1" onClick={handleSaveEdits} disabled={isSavingEdits}>
                  {isSavingEdits ? (
                    <>
                      <div className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-background border-t-transparent" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="mr-2 h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border bg-card p-6">
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted-foreground">Live Preview</h3>
            {editingBlocks.length > 0 ? (
              <div className="space-y-4">
                {[...editingBlocks].sort((a, b) => a.order - b.order).map((block) => {
                  if (block.type === "divider") {
                    return <hr key={block.id} className="border-border" />
                  }

                  if (block.type === "header") {
                    const heading = block.content.heading || "Heading"
                    const level = block.content.level || 2

                    if (level === 1) {
                      return <h1 key={block.id} className="text-3xl font-bold">{heading}</h1>
                    }

                    if (level === 3) {
                      return <h3 key={block.id} className="text-xl font-semibold">{heading}</h3>
                    }

                    return <h2 key={block.id} className="text-2xl font-semibold">{heading}</h2>
                  }

                  if (block.type === "text") {
                    return (
                      <div key={block.id} className="rounded-xl border bg-card p-4 text-card-foreground">
                        <p className="whitespace-pre-wrap text-sm leading-relaxed">{block.content.markdown || ""}</p>
                      </div>
                    )
                  }

                  if (block.type === "image") {
                    return (
                      <figure key={block.id} className="overflow-hidden rounded-xl border bg-card">
                        {block.content.imageUrl && (
                          <img src={block.content.imageUrl} alt={block.content.caption || "Portal image"} className="max-h-[460px] w-full object-cover" />
                        )}
                        {block.content.caption && <figcaption className="p-3 text-sm text-muted-foreground">{block.content.caption}</figcaption>}
                      </figure>
                    )
                  }

                  if (block.type === "sticker") {
                    return (
                      <div key={block.id} className="text-4xl" role="img" aria-label="Sticker">
                        {block.content.emoji || "⭐"}
                      </div>
                    )
                  }

                  if (block.type === "embed") {
                    const embedUrl = block.content.embedUrl
                    return (
                      <div key={block.id} className="rounded-xl border bg-card p-3">
                        {embedUrl ? (
                          <a href={embedUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                            Open embedded content
                          </a>
                        ) : (
                          <p className="text-sm text-muted-foreground">Embed URL not provided.</p>
                        )}
                      </div>
                    )
                  }

                  if (block.type === "link" && block.content.title && block.content.url) {
                    const previewLayoutClass = editThemeLayout === "list" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-3 md:grid-cols-4"
                    return (
                      <div key={block.id} className={`grid gap-4 ${previewLayoutClass}`}>
                        {renderLinkCard(
                          {
                            id: block.id,
                            title: block.content.title,
                            url: block.content.url,
                            description: block.content.description,
                            icon: block.content.icon,
                          },
                          false,
                        )}
                      </div>
                    )
                  }

                  return null
                })}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed py-12 text-center text-sm text-muted-foreground">Add blocks from the left panel to start building your portal.</div>
            )}
          </div>
        </div>
      ) : sortedBlocks.length > 0 ? (
        <div className="space-y-4">
          {sortedBlocks.map((block) => {
            if (block.type === "divider") {
              return <hr key={block.id} className="border-border" />
            }

            if (block.type === "header") {
              const heading = block.content.heading || "Heading"
              const level = block.content.level || 2

              if (level === 1) {
                return <h1 key={block.id} className="text-3xl font-bold">{heading}</h1>
              }

              if (level === 3) {
                return <h3 key={block.id} className="text-xl font-semibold">{heading}</h3>
              }

              return <h2 key={block.id} className="text-2xl font-semibold">{heading}</h2>
            }

            if (block.type === "text") {
              return (
                <div key={block.id} className="rounded-xl border bg-card p-4 text-card-foreground">
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{block.content.markdown || ""}</p>
                </div>
              )
            }

            if (block.type === "image") {
              return (
                <figure key={block.id} className="overflow-hidden rounded-xl border bg-card">
                  {block.content.imageUrl && (
                    <img src={block.content.imageUrl} alt={block.content.caption || "Portal image"} className="max-h-[460px] w-full object-cover" />
                  )}
                  {block.content.caption && <figcaption className="p-3 text-sm text-muted-foreground">{block.content.caption}</figcaption>}
                </figure>
              )
            }

            if (block.type === "sticker") {
              return (
                <div key={block.id} className="text-4xl" role="img" aria-label="Sticker">
                  {block.content.emoji || "⭐"}
                </div>
              )
            }

            if (block.type === "embed") {
              const embedUrl = block.content.embedUrl
              return (
                <div key={block.id} className="rounded-xl border bg-card p-3">
                  {embedUrl ? (
                    <a href={embedUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline">
                      Open embedded content
                    </a>
                  ) : (
                    <p className="text-sm text-muted-foreground">Embed URL not provided.</p>
                  )}
                </div>
              )
            }

            if (block.type === "link" && block.content.title && block.content.url) {
              return (
                <div key={block.id} className={`grid gap-4 ${linkLayoutClass}`}>
                  {renderLinkCard(
                    {
                      id: block.id,
                      title: block.content.title,
                      url: block.content.url,
                      description: block.content.description,
                      icon: block.content.icon,
                    },
                    false,
                  )}
                </div>
              )
            }

            return null
          })}
        </div>
      ) : (
        <div className={`grid gap-4 ${linkLayoutClass} lg:grid-cols-5`}>
          {portal.links.map((link) => renderLinkCard({ id: link._id, title: link.title, url: link.url, description: link.description, icon: link.icon }, true))}

          {isPortalOwner && (
            <div className="flex items-center justify-center">
              <LinkDialog
                onSave={handleAddLink}
                buttonLabel="Add Link"
                buttonVariant="outline"
                className="flex h-full min-h-[120px] w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed transition-colors hover:border-primary/50"
              />
            </div>
          )}
        </div>
      )}

      {!isEditMode && isPortalOwner && portal.links.length === 0 && (
        <div className="rounded-lg border py-12 text-center">
          <p className="mb-4 text-muted-foreground">Your portal does not have links yet.</p>
          <LinkDialog onSave={handleAddLink} />
        </div>
      )}
    </div>
  )
}
