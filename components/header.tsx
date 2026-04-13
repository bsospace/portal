import { Link } from "@tanstack/react-router"
import { LoginDialog } from "@/components/login-dialog"

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/80 backdrop-blur">
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        <Link to="/" className="group flex items-center gap-2">
          <span className="font-brand text-lg font-semibold text-slate-900">Portal</span>
          <span className="rounded-full bg-cyan-100 px-2 py-0.5 text-[11px] font-medium text-cyan-800 transition-colors group-hover:bg-cyan-200">
            by BSO
          </span>
        </Link>
        <LoginDialog />
      </div>
    </header>
  )
}

