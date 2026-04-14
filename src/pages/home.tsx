import { useEffect, useRef, useState } from "react"
import { Link } from "@tanstack/react-router"
import { ArrowRight, Globe, Link2, Lock, Sparkles, LayoutGrid, AlertCircle, CheckCircle2, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"

export function HomePage() {
  const { user, signInWithGoogle, updateUsername, checkUsernameAvailability } = useAuth()
  const [showUsernameDialog, setShowUsernameDialog] = useState(false)
  const [nextUsername, setNextUsername] = useState("")
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false)
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false)
  const [availabilityStatus, setAvailabilityStatus] = useState<{ available: boolean; message: string } | null>(null)
  const [canChangeUsername, setCanChangeUsername] = useState(true)
  const [nextAllowedDate, setNextAllowedDate] = useState<string | null>(null)
  const hasCompletedUsernameSetupRef = useRef(false)

  // Show username setup prompt when user first logs in
  useEffect(() => {
    if (hasCompletedUsernameSetupRef.current) {
      return
    }

    if (user) {
      // If user hasn't set username, show dialog (mandatory)
      if (!user.hasSetUsername) {
        setNextUsername(user.username)
        setShowUsernameDialog(true)
      } else {
        // If user already set username, show only once per session
        const hasSeenPrompt = sessionStorage.getItem(`username-prompt-${user.id}`)
        if (!hasSeenPrompt && user.username) {
          setNextUsername(user.username)
          setShowUsernameDialog(true)
          sessionStorage.setItem(`username-prompt-${user.id}`, "true")
        }
      }
    }
  }, [user])

  // Check username availability with debounce
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!nextUsername || nextUsername === user?.username) {
        setAvailabilityStatus(null)
        return
      }

      const normalizedUsername = nextUsername.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "")
      if (!normalizedUsername && nextUsername) {
        setAvailabilityStatus({ available: false, message: "Invalid username format" })
        return
      }

      if (normalizedUsername.length < 3) {
        setAvailabilityStatus({ available: false, message: "Username must be at least 3 characters" })
        return
      }

      setIsCheckingAvailability(true)
      try {
        const result = await checkUsernameAvailability(normalizedUsername)
        setAvailabilityStatus(result)
      } finally {
        setIsCheckingAvailability(false)
      }
    }, 500)

    return () => clearTimeout(timer)
  }, [nextUsername, user?.username, checkUsernameAvailability])

  const handleUsernameChange = async () => {
    const normalizedUsername = nextUsername.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "")

    if (!normalizedUsername) {
      toast({ title: "Invalid username", description: "Please provide a valid username.", variant: "destructive" })
      return
    }

    if (!availabilityStatus?.available) {
      toast({
        title: "Invalid username",
        description: availabilityStatus?.message || "This username is not available.",
        variant: "destructive",
      })
      return
    }

    setIsUpdatingUsername(true)
    const result = await updateUsername(normalizedUsername)
    setIsUpdatingUsername(false)

    if (!result.ok) {
      if (result.message?.includes("once every")) {
        setCanChangeUsername(false)
        if (result.nextAllowedAt) {
          setNextAllowedDate(result.nextAllowedAt)
        }
      }
      toast({ title: "Cannot change username", description: result.message || "Please try again.", variant: "destructive" })
      return
    }

    toast({ title: "Username updated", description: "Your username has been updated successfully." })
    if (user) {
      sessionStorage.setItem(`username-prompt-${user.id}`, "true")
    }
    hasCompletedUsernameSetupRef.current = true
    setShowUsernameDialog(false)
  }

  return (
    <main className="brand-grid min-h-screen">
      {/* Username Setup Dialog */}
      {user && (
        <Dialog open={showUsernameDialog} onOpenChange={setShowUsernameDialog}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Set Your Username</DialogTitle>
              <DialogDescription>
                {canChangeUsername
                  ? "Choose a unique username to personalize your portal. You can change it once every 15 days."
                  : "You recently changed your username. Please wait before trying again."}
              </DialogDescription>
            </DialogHeader>

            {!canChangeUsername && nextAllowedDate && (
              <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
                <Clock className="mt-0.5 h-4 w-4 text-amber-600 flex-shrink-0" />
                <div className="text-sm text-amber-900">
                  <p className="font-medium">Next available:</p>
                  <p>{new Date(nextAllowedDate).toLocaleString()}</p>
                </div>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <Label htmlFor="home-username">Username</Label>
                <Input
                  id="home-username"
                  value={nextUsername}
                  onChange={(e) => setNextUsername(e.target.value)}
                  placeholder="your_username"
                  disabled={!canChangeUsername}
                />
                <p className="mt-1 text-xs text-muted-foreground">Lowercase letters, numbers, underscores and hyphens only</p>
              </div>

              {nextUsername && nextUsername !== user.username && (
                <div className="space-y-1">
                  {isCheckingAvailability ? (
                    <div className="flex items-center gap-2 text-sm">
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      <span className="text-muted-foreground">Checking availability...</span>
                    </div>
                  ) : availabilityStatus ? (
                    <div
                      className={`flex items-start gap-2 rounded p-2 ${
                        availabilityStatus.available ? "bg-green-50 text-green-900" : "bg-red-50 text-red-900"
                      }`}
                    >
                      {availabilityStatus.available ? (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      ) : (
                        <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                      )}
                      <span className="text-sm">{availabilityStatus.message}</span>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <DialogFooter>
              {user.hasSetUsername && (
                <Button variant="outline" onClick={() => setShowUsernameDialog(false)}>
                  Skip For Now
                </Button>
              )}
              <Button
                onClick={handleUsernameChange}
                disabled={
                  isUpdatingUsername ||
                  !canChangeUsername ||
                  !availabilityStatus?.available ||
                  nextUsername === user.username ||
                  !nextUsername
                }
              >
                {isUpdatingUsername ? "Updating..." : user.hasSetUsername ? "Update Username" : "Set Username"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <section className="container mx-auto px-4 pb-14 pt-16 md:pb-20 md:pt-24">
        <div className="glass-surface fade-up mx-auto max-w-5xl rounded-3xl p-7 text-center md:p-12">
          <p className="mb-4 inline-flex items-center rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1 text-sm text-cyan-900 shadow-sm">
            <Sparkles className="mr-2 h-4 w-4" />
            Be Simple but Outstanding
          </p>
          <h1 className="mx-auto max-w-3xl text-4xl font-bold tracking-tight text-slate-900 md:text-6xl">
            A Modern Link Portal For Teams, Creators, And Communities
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 md:text-lg">
            Portal is a focused service for collecting and publishing essential links in one trusted page. It keeps
            navigation clean, fast, and private when needed.
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
            {user ? (
              <>
                <Button asChild size="lg" className="h-11 rounded-xl bg-cyan-700 px-6 hover:bg-cyan-800">
                  <Link to="/create">
                    Create Your Portal <ArrowRight className="ml-2 h-4 w-4" />
                  </Link>
                </Button>
                  <Button asChild size="lg" variant="outline" className="h-11 rounded-xl">
                    <Link to="/my-portals">
                      <LayoutGrid className="mr-2 h-4 w-4" />
                      My Portals
                    </Link>
                  </Button>
              </>
            ) : (
              <Button size="lg" onClick={signInWithGoogle} className="h-11 rounded-xl bg-cyan-700 px-6 hover:bg-cyan-800">
                Sign Up With Google <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
            <Button asChild size="lg" variant="outline" className="h-11 rounded-xl border-cyan-200 bg-white/90 px-6 hover:bg-cyan-50">
              <Link to="/about">Learn More</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-16 md:pb-24">
        <div className="mb-5 fade-up text-center">
          <h2 className="text-2xl font-semibold text-slate-900 md:text-3xl">What You Get</h2>
          <p className="mt-2 text-slate-600">Designed with the same product mindset used across BSO websites.</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <article className="fade-up rounded-2xl border border-cyan-100 bg-white p-6 shadow-sm transition-transform hover:-translate-y-1">
            <Globe className="mb-3 h-6 w-6 text-cyan-700" />
            <h3 className="mb-2 text-lg font-semibold">Share Instantly</h3>
            <p className="text-sm text-slate-600">
              Publish your personal or team portal and share it with a simple URL.
            </p>
          </article>
          <article className="fade-up rounded-2xl border border-cyan-100 bg-white p-6 shadow-sm transition-transform hover:-translate-y-1 [animation-delay:70ms]">
            <Link2 className="mb-3 h-6 w-6 text-cyan-700" />
            <h3 className="mb-2 text-lg font-semibold">Curate Links</h3>
            <p className="text-sm text-slate-600">
              Add titles, descriptions, and icons to keep your resources organized and easy to scan.
            </p>
          </article>
          <article className="fade-up rounded-2xl border border-cyan-100 bg-white p-6 shadow-sm transition-transform hover:-translate-y-1 [animation-delay:140ms]">
            <Lock className="mb-3 h-6 w-6 text-cyan-700" />
            <h3 className="mb-2 text-lg font-semibold">Private By Choice</h3>
            <p className="text-sm text-slate-600">
              Protect selected portals with an access key when content should only be visible to invited users.
            </p>
          </article>
        </div>
      </section>

      <section className="container mx-auto px-4 pb-20">
        <div className="fade-up rounded-2xl border border-cyan-100 bg-gradient-to-r from-cyan-900 to-cyan-700 p-8 text-white md:flex md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-semibold">Start Building Your Portal Today</h2>
            <p className="mt-2 text-cyan-100">Fast setup, cleaner sharing flow, and secure account access via Google OAuth.</p>
          </div>

          <div className="mt-5 md:mt-0">
            {user ? (
              <Button asChild size="lg" variant="secondary" className="rounded-xl bg-white text-cyan-900 hover:bg-cyan-50">
                <Link to="/create">Go To Create</Link>
              </Button>
            ) : (
              <Button size="lg" variant="secondary" onClick={signInWithGoogle} className="rounded-xl bg-white text-cyan-900 hover:bg-cyan-50">
                Continue With Google
              </Button>
            )}
          </div>
        </div>
      </section>
    </main>
  )
}
