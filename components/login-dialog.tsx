"use client"

import { useState, useEffect } from "react"
import { LogOut, LogIn, User, Settings, LayoutGrid } from "lucide-react"
import { Link } from "@tanstack/react-router"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"

export function LoginDialog() {
  const { user, signInWithGoogle, logout, updateUsername, checkUsernameAvailability, isLoading } = useAuth()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
  const [nextUsername, setNextUsername] = useState("")
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false)
  const [isCheckingAvailability, setIsCheckingAvailability] = useState(false)
  const [availabilityStatus, setAvailabilityStatus] = useState<{ available: boolean; message: string } | null>(null)
  const [canChangeUsername, setCanChangeUsername] = useState(true)
  const [nextAllowedDate, setNextAllowedDate] = useState<string | null>(null)

  const onOpenUsernameDialog = () => {
    if (user) {
      setNextUsername(user.username)
      setAvailabilityStatus(null)
      setCanChangeUsername(true)
      setNextAllowedDate(null)
    }
  }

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
    }, 500) // Debounce 500ms to avoid too many API calls

    return () => clearTimeout(timer)
  }, [nextUsername, user?.username, checkUsernameAvailability])

  const onSubmitUsernameChange = async () => {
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
      // Check if it's a cooldown error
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
    setIsUsernameDialogOpen(false)
  }

  if (user) {
    return (
      <>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-2">
              {user.picture ? (
                <img src={user.picture} alt={user.name} className="h-5 w-5 rounded-full" />
              ) : (
                <User className="h-4 w-4" />
              )}
              {user.username}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem className="cursor-default">
              <div className="flex flex-col">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-xs text-muted-foreground">{user.email}</span>
              </div>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/my-portals" className="flex cursor-pointer items-center gap-2">
                <LayoutGrid className="h-4 w-4" />
                <span>My Portals</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link to="/profile" className="flex cursor-pointer items-center gap-2">
                <Settings className="h-4 w-4" />
                <span>My Profile</span>
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog open={isUsernameDialogOpen} onOpenChange={setIsUsernameDialogOpen}>
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Change Username</DialogTitle>
              <DialogDescription>
                {canChangeUsername
                  ? "Your username must be unique and can only be changed once every 15 days."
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
                <Label htmlFor="next-username">New username</Label>
                <Input
                  id="next-username"
                  value={nextUsername}
                  onChange={(event) => setNextUsername(event.target.value)}
                  placeholder="your_new_name"
                  disabled={!canChangeUsername}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Lowercase letters, numbers, underscores and hyphens only
                </p>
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
                        availabilityStatus.available
                          ? "bg-green-50 text-green-900"
                          : "bg-red-50 text-red-900"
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
              <Button variant="outline" onClick={() => setIsUsernameDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={onSubmitUsernameChange}
                disabled={
                  isUpdatingUsername ||
                  !canChangeUsername ||
                  !availabilityStatus?.available ||
                  nextUsername === user.username ||
                  !nextUsername
                }
              >
                {isUpdatingUsername ? "Updating..." : "Save"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    )
  }

  return (
    <Button variant="outline" size="sm" onClick={signInWithGoogle} disabled={isLoading}>
      <LogIn className="mr-2 h-4 w-4" />
      Continue with Google
    </Button>
  )
}
