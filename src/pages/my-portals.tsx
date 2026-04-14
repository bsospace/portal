import { useEffect, useState } from "react"
import { Link } from "@tanstack/react-router"
import { Plus, ExternalLink, LayoutGrid, List } from "lucide-react"
import { Button } from "@/components/ui/button"
import { BackButton } from "@/components/back-button"
import { useAuth } from "@/contexts/auth-context"
import { IPortal } from "@/types/Portal"

export function MyPortalsPage() {
  const { user } = useAuth()
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [portals, setPortals] = useState<IPortal[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (user && !user.hasSetUsername) {
      window.location.href = "/"
    }
  }, [user])

  useEffect(() => {
    const fetchUserPortals = async () => {
      if (!user?.username) return

      try {
        const res = await fetch(`/api/portals/${user.username}`)
        const data = await res.json()
        if (res.ok) {
          setPortals(data)
        } else {
          console.error("Error fetching user portals:", data.error)
        }
      } catch (error) {
        console.error("Fetch error:", error)
      } finally {
        setLoading(false)
      }
    }

    fetchUserPortals()
  }, [user?.username])

  if (!user || !user.hasSetUsername) {
    return null
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <BackButton />
            <div>
              <h1 className="text-3xl font-bold text-slate-900">My Portals</h1>
              <p className="mt-1 text-slate-600">Manage and create your link collections</p>
            </div>
          </div>
          <Button asChild size="lg" className="gap-2 bg-cyan-700 hover:bg-cyan-800">
            <Link to="/create">
              <Plus className="h-4 w-4" />
              Create New Portal
            </Link>
          </Button>
        </div>

        {/* View Toggle */}
        <div className="mb-6 flex gap-2">
          <Button
            variant={viewMode === "grid" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("grid")}
            className="gap-2"
          >
            <LayoutGrid className="h-4 w-4" />
            Grid
          </Button>
          <Button
            variant={viewMode === "list" ? "default" : "outline"}
            size="sm"
            onClick={() => setViewMode("list")}
            className="gap-2"
          >
            <List className="h-4 w-4" />
            List
          </Button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex items-center justify-center rounded-lg border border-slate-200 bg-white py-12">
            <p className="text-sm text-slate-500">Loading your portals...</p>
          </div>
        ) : portals.length > 0 ? (
          viewMode === "grid" ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {portals.map((portal) => (
                <Link
                  key={portal.id}
                  to="/$username/$portalName"
                  params={{ username: portal.username, portalName: portal.portalName }}
                  className="group rounded-lg border border-slate-200 bg-white p-4 transition-all hover:border-cyan-300 hover:shadow-md"
                >
                  <div className="mb-2 flex items-start justify-between">
                    <div className="flex-1">
                      <p className="font-semibold text-slate-900">/{portal.username}/{portal.portalName}</p>
                      <p className="text-xs text-slate-500">{portal.links.length} links</p>
                    </div>
                    <ExternalLink className="h-4 w-4 text-slate-400 transition-colors group-hover:text-cyan-600" />
                  </div>
                  {portal.isPrivate && (
                    <div className="mt-2 inline-block rounded-full bg-amber-100 px-2 py-1 text-xs font-medium text-amber-800">
                      Private
                    </div>
                  )}
                </Link>
              ))}
            </div>
          ) : (
            <div className="space-y-2">
              {portals.map((portal) => (
                <Link
                  key={portal.id}
                  to="/$username/$portalName"
                  params={{ username: portal.username, portalName: portal.portalName }}
                  className="group flex items-center justify-between rounded-lg border border-slate-200 bg-white px-4 py-3 transition-all hover:border-cyan-300 hover:bg-slate-50"
                >
                  <div className="flex-1">
                    <p className="font-semibold text-slate-900">/{portal.username}/{portal.portalName}</p>
                    <div className="flex items-center gap-2 justify-start">
                      <p className="text-xs text-slate-500">{portal.links.length} links</p>
                      {portal.isPrivate && (
                        <div className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                          Private
                        </div>
                      )}
                    </div>
                  </div>
                  <ExternalLink className="h-4 w-4 text-slate-400 transition-colors group-hover:text-cyan-600" />
                </Link>
              ))}
            </div>
          )
        ) : (
          <div className="flex min-h-[300px] items-center justify-center rounded-lg border-2 border-dashed border-slate-300 bg-white">
            <div className="flex flex-col items-center gap-2 text-center">
              <Plus className="h-8 w-8 text-slate-400" />
              <div className="text-sm font-medium text-slate-900">No portals yet</div>
              <div className="text-xs text-slate-500">Create a new portal to get started</div>
            </div>
          </div>
        )}
      </div>
    </main>
  )
}
