import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "@tanstack/react-router"
import { ArrowLeft, BarChart3, Eye, MousePointerClick } from "lucide-react"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/use-toast"
import { useAuth } from "@/contexts/auth-context"
import { apiFetch } from "@/lib/api"

type LinkClickStat = {
  linkId: string
  count: number
}

type AnalyticsPayload = {
  pageViews: number
  totalClicks: number
  clickThroughRate: number
  linkClicks: LinkClickStat[]
}

export function PortalAnalyticsPage() {
  const { username, portalName } = useParams({ strict: false }) as { username: string; portalName: string }
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null)

  const isOwner = user?.username === username?.toLowerCase().trim()

  useEffect(() => {
    if (!isOwner) {
      setLoading(false)
      return
    }

    const fetchAnalytics = async () => {
      setLoading(true)
      try {
        const response = await apiFetch(`/api/portals/${username}/${portalName}/analytics`)
        const data = await response.json()

        if (!response.ok) {
          toast({
            title: "Error",
            description: data.error || "Failed to load analytics",
            variant: "destructive",
          })
          setAnalytics(null)
          return
        }

        setAnalytics(data)
      } catch (error) {
        console.error("Error loading analytics:", error)
        toast({
          title: "Error",
          description: "Failed to load analytics",
          variant: "destructive",
        })
        setAnalytics(null)
      } finally {
        setLoading(false)
      }
    }

    void fetchAnalytics()
  }, [isOwner, portalName, username])

  const sortedClicks = useMemo(() => {
    return [...(analytics?.linkClicks || [])].sort((a, b) => b.count - a.count)
  }, [analytics?.linkClicks])

  if (!isOwner) {
    return (
      <div className="container mx-auto max-w-4xl py-10">
        <Button variant="ghost" asChild className="mb-4">
          <Link to="/$username/$portalName" params={{ username, portalName }}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Portal
          </Link>
        </Button>
        <div className="rounded-xl border bg-card p-8 text-center">
          <h1 className="text-2xl font-semibold">Analytics Access Restricted</h1>
          <p className="mt-2 text-muted-foreground">Only the portal owner can view analytics data.</p>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="container mx-auto max-w-4xl py-10">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
      </div>
    )
  }

  return (
    <div className="container mx-auto max-w-5xl py-10">
      <Button variant="ghost" asChild className="mb-6">
        <Link to="/$username/$portalName" params={{ username, portalName }}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Portal
        </Link>
      </Button>

      <div className="mb-8 flex items-center gap-2">
        <BarChart3 className="h-6 w-6 text-primary" />
        <h1 className="text-3xl font-bold">Portal Analytics</h1>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Page Views</p>
          <div className="mt-2 flex items-center gap-2">
            <Eye className="h-5 w-5 text-primary" />
            <p className="text-2xl font-semibold">{analytics?.pageViews ?? 0}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">Total Link Clicks</p>
          <div className="mt-2 flex items-center gap-2">
            <MousePointerClick className="h-5 w-5 text-primary" />
            <p className="text-2xl font-semibold">{analytics?.totalClicks ?? 0}</p>
          </div>
        </div>

        <div className="rounded-xl border bg-card p-5">
          <p className="text-sm text-muted-foreground">CTR</p>
          <p className="mt-2 text-2xl font-semibold">{analytics?.clickThroughRate ?? 0}%</p>
        </div>
      </div>

      <div className="mt-8 rounded-xl border bg-card p-6">
        <h2 className="mb-4 text-xl font-semibold">Top Clicked Links</h2>
        {sortedClicks.length === 0 ? (
          <p className="text-sm text-muted-foreground">No click data yet.</p>
        ) : (
          <div className="space-y-3">
            {sortedClicks.map((item) => {
              const width = Math.max(6, Math.min(100, ((item.count || 0) / (sortedClicks[0]?.count || 1)) * 100))
              return (
                <div key={item.linkId}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="font-medium">{item.linkId}</span>
                    <span className="text-muted-foreground">{item.count} clicks</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${width}%` }} />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
