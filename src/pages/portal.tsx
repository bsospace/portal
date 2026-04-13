import { useEffect, useState } from "react"
import { Link, useParams, useSearch } from "@tanstack/react-router"
import { ArrowLeft, Lock, MoreVertical, Trash2 } from "lucide-react"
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

interface LinkItem {
  _id?: string
  title: string
  url: string
  description?: string
  icon?: string
  iconType?: "emoji" | "image"
}

interface Portal {
  id: string
  username: string
  portalName: string
  slug: string
  isPrivate: boolean
  links: LinkItem[]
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

  const { username, portalName } = params
  const key = search.key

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
    if (!mounted) {
      return
    }

    const fetchPortal = async () => {
      setLoading(true)

      try {
        let url = `/api/portals/${username}/${portalName}`
        const queryParams = new URLSearchParams()

        if (key) {
          queryParams.append("key", key)
        }

        if (queryParams.toString()) {
          url += `?${queryParams.toString()}`
        }

        const response = await fetch(url)
        const data = await response.json()

        if (response.ok) {
          setPortal(data)
          setAccessGranted(true)
        } else if (response.status === 403 && data.isPrivate) {
          setIsPrivatePortal(true)
          setAccessGranted(false)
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
  }, [username, portalName, key, mounted])

  const handleAccessSubmit = async (submittedKey: string) => {
    try {
      const response = await fetch(`/api/portals/${username}/${portalName}?key=${submittedKey}`)
      const data = await response.json()

      if (response.ok) {
        setPortal(data)
        setAccessGranted(true)

        const url = new URL(window.location.href)
        url.searchParams.set("key", submittedKey)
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
      const response = await fetch(`/api/portals/${username}/${portalName}/links${key ? `?key=${key}` : ""}`, {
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
      const response = await fetch(
        `/api/portals/${username}/${portalName}/links?linkId=${updatedLink._id}${key ? `&key=${key}` : ""}`,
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
      const response = await fetch(`/api/portals/${username}/${portalName}/links?linkId=${id}${key ? `&key=${key}` : ""}`, {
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

  return (
    <div className="container mx-auto max-w-4xl py-8">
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

          {isPortalOwner && <LinkDialog onSave={handleAddLink} buttonVariant="default" buttonSize="sm" />}
        </div>
        <p className="text-muted-foreground">A collection of curated links</p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
        {portal.links.map((link) => {
          const isEmoji = link.icon && !link.icon.startsWith("http") && !link.icon.startsWith("/")

          return (
            <div key={link._id} className="group relative">
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="block">
                <div className="flex flex-col items-center rounded-xl border p-4 transition-all hover:-translate-y-1 hover:border-primary/50 hover:shadow-md">
                  <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-xl bg-slate-50">
                    {isEmoji ? (
                      <span className="text-4xl">{link.icon}</span>
                    ) : link.icon ? (
                      <img
                        src={link.icon || "/placeholder.svg"}
                        alt=""
                        className="h-12 w-12 object-contain"
                        onError={(e) => {
                          ;(e.target as HTMLImageElement).src = "/placeholder.svg?height=48&width=48"
                        }}
                      />
                    ) : (
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-200">
                        <span className="text-xl font-medium text-slate-500">{link.title.charAt(0).toUpperCase()}</span>
                      </div>
                    )}
                  </div>
                  <h3 className="line-clamp-2 text-center text-sm font-medium">{link.title}</h3>
                </div>
              </a>

              {isPortalOwner && (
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
                          editLink={link}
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
                                Are you sure you want to delete \"{link.title}\"? This action cannot be undone.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction
                                onClick={() => {
                                  if (link._id) {
                                    handleDeleteLink(link._id)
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
        })}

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

      {isPortalOwner && portal.links.length === 0 && (
        <div className="rounded-lg border py-12 text-center">
          <p className="mb-4 text-muted-foreground">Your portal does not have links yet.</p>
          <LinkDialog onSave={handleAddLink} />
        </div>
      )}
    </div>
  )
}
