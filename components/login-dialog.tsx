"use client"

import { useState } from "react"
import { LogIn, LogOut, User } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "@/components/ui/use-toast"

export function LoginDialog() {
  const { user, signInWithGoogle, logout, updateUsername, isLoading } = useAuth()
  const [isUsernameDialogOpen, setIsUsernameDialogOpen] = useState(false)
  const [nextUsername, setNextUsername] = useState("")
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false)

  const onOpenUsernameDialog = () => {
    if (user) {
      setNextUsername(user.username)
      setIsUsernameDialogOpen(true)
    }
  }

  const onSubmitUsernameChange = async () => {
    const normalizedUsername = nextUsername.toLowerCase().trim().replace(/[^a-z0-9_-]/g, "")

    if (!normalizedUsername) {
      toast({ title: "Invalid username", description: "Please provide a valid username.", variant: "destructive" })
      return
    }

    setIsUpdatingUsername(true)
    const result = await updateUsername(normalizedUsername)
    setIsUpdatingUsername(false)

    if (!result.ok) {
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
          <DropdownMenuContent align="end">
            <DropdownMenuItem className="cursor-default">
              <div className="flex flex-col">
                <span className="text-sm font-medium">{user.name}</span>
                <span className="text-xs text-muted-foreground">{user.email}</span>
              </div>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenUsernameDialog} className="cursor-pointer">
              Change username
            </DropdownMenuItem>
            <DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive">
              <LogOut className="mr-2 h-4 w-4" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <Dialog open={isUsernameDialogOpen} onOpenChange={setIsUsernameDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Change Username</DialogTitle>
              <DialogDescription>
                Your username must be unique and can only be changed once every 15 days.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label htmlFor="next-username">New username</Label>
              <Input
                id="next-username"
                value={nextUsername}
                onChange={(event) => setNextUsername(event.target.value)}
                placeholder="your_new_name"
              />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsUsernameDialogOpen(false)}>
                Cancel
              </Button>
              <Button onClick={onSubmitUsernameChange} disabled={isUpdatingUsername}>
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

