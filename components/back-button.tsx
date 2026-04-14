import { useEffect, useState } from "react"
import { useNavigate } from "@tanstack/react-router"
import { ArrowLeft } from "lucide-react"
import { Button } from "@/components/ui/button"

export function BackButton() {
  const navigate = useNavigate()
  const [canGoBack, setCanGoBack] = useState(false)

  useEffect(() => {
    // Check if there's a previous page in history
    setCanGoBack(window.history.length > 1)
  }, [])

  const handleClick = () => {
    if (canGoBack) {
      window.history.back()
    } else {
      navigate({ to: "/" })
    }
  }

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={handleClick}
    >
      <ArrowLeft className="h-5 w-5" />
    </Button>
  )
}
