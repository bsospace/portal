import { useEffect, useMemo, useRef, useState } from "react"
import { Link, useParams, useSearch } from "@tanstack/react-router"
import { ArrowLeft, BarChart3, Lock, MoreVertical, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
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
        <Button asChild>
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" /> Return to Home
          </Link>
        </Button>
      </div>
    )
  }

  if (isPrivatePortal && !accessGranted) {
    return (
      <div className="container mx-auto max-w-md py-12">
        <Button variant="ghost" asChild className="mb-4">
          <Link to="/">
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
          </Link>
        </Button>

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
  const sortedBlocks = useMemo(
    () => [...(portal.blocks || [])].sort((a, b) => a.order - b.order),
    [portal.blocks],
  )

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
    <div className="container mx-auto max-w-4xl py-8" style={themeStyles}>
      <Button variant="ghost" asChild className="mb-4">
        <Link to="/">
          <ArrowLeft className="mr-2 h-4 w-4" /> Back to Home
        </Link>
      </Button>

      <div className="mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-3xl font-bold">
              /{portal.username}/{portal.portalName}
            </h1>
            {portal.isPrivate && (
              <div className="rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">Private</div>
            )}
          </div>

          <div className="flex items-center gap-2">
            {isPortalOwner && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/$username/$portalName/analytics" params={{ username: portal.username, portalName: portal.portalName }}>
                  <BarChart3 className="mr-2 h-4 w-4" />
                  Analytics
                </Link>
              </Button>
            )}
            {isPortalOwner && <LinkDialog onSave={handleAddLink} buttonVariant="default" buttonSize="sm" />}
          </div>
        </div>
        <p className="text-muted-foreground">A collection of curated links</p>
      </div>

      {sortedBlocks.length > 0 ? (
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

      {isPortalOwner && portal.links.length === 0 && (
        <div className="rounded-lg border py-12 text-center">
          <p className="mb-4 text-muted-foreground">Your portal does not have links yet.</p>
          <LinkDialog onSave={handleAddLink} />
        </div>
      )}
    </div>
  )
}
