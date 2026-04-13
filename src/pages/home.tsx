import { Link } from "@tanstack/react-router"
import { ArrowRight, Globe, Link2, Lock, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/contexts/auth-context"

export function HomePage() {
  const { user, signInWithGoogle } = useAuth()

  return (
    <main className="brand-grid min-h-screen">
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
              <Button asChild size="lg" className="h-11 rounded-xl bg-cyan-700 px-6 hover:bg-cyan-800">
                <Link to="/create">
                  Create Your Portal <ArrowRight className="ml-2 h-4 w-4" />
                </Link>
              </Button>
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
