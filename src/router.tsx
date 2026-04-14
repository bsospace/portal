import { Suspense, lazy } from "react"
import { Link, Outlet, createRootRoute, createRoute, createRouter } from "@tanstack/react-router"
import { Header } from "@/components/header"
import { Toaster } from "@/components/ui/toaster"
import { AuthProvider } from "@/contexts/auth-context"

const HomePage = lazy(async () => {
  const module = await import("@/src/pages/home")
  return { default: module.HomePage }
})

const CreatePortalPage = lazy(async () => {
  const module = await import("@/src/pages/create")
  return { default: module.CreatePortalPage }
})

const PortalPage = lazy(async () => {
  const module = await import("@/src/pages/portal")
  return { default: module.PortalPage }
})

const PortalAnalyticsPage = lazy(async () => {
  const module = await import("@/src/pages/portal-analytics")
  return { default: module.PortalAnalyticsPage }
})

const MyPortalsPage = lazy(async () => {
  const module = await import("@/src/pages/my-portals")
  return { default: module.MyPortalsPage }
})

const ProfilePage = lazy(async () => {
  const module = await import("@/src/pages/profile")
  return { default: module.ProfilePage }
})

const AboutPage = lazy(async () => {
  const module = await import("@/src/pages/about")
  return { default: module.AboutPage }
})

const PrivacyPage = lazy(async () => {
  const module = await import("@/src/pages/privacy")
  return { default: module.PrivacyPage }
})

const TermsPage = lazy(async () => {
  const module = await import("@/src/pages/terms")
  return { default: module.TermsPage }
})

function RouteLoader() {
  return (
    <div className="container mx-auto py-12">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
    </div>
  )
}

function withSuspense(Component: () => JSX.Element) {
  return function SuspendedRouteComponent() {
    return (
      <Suspense fallback={<RouteLoader />}>
        <Component />
      </Suspense>
    )
  }
}

function AppLayout() {
  return (
    <AuthProvider>
      <div className="flex min-h-screen flex-col justify-between">
        <div>
          <Header />
          <Outlet />
        </div>

        <footer className="border-t border-border/60 bg-white/70 py-8 backdrop-blur">
          <div className="container mx-auto flex flex-col items-center justify-between gap-4 px-4 md:flex-row">
            <p className="text-center text-sm text-slate-600 md:text-left">
              &copy; {new Date().getFullYear()} Portal by BSO. Be Simple but Outstanding.
            </p>
            <div className="flex gap-4">
              <Link to="/about" className="text-sm text-slate-600 transition-colors hover:text-cyan-700 hover:underline">
                About
              </Link>
              <Link to="/privacy" className="text-sm text-slate-600 transition-colors hover:text-cyan-700 hover:underline">
                Privacy
              </Link>
              <Link to="/terms" className="text-sm text-slate-600 transition-colors hover:text-cyan-700 hover:underline">
                Terms
              </Link>
            </div>
          </div>
        </footer>
      </div>

      <Toaster />
    </AuthProvider>
  )
}

function NotFoundPage() {
  return (
    <main className="container mx-auto py-12">
      <h1 className="mb-2 text-2xl font-bold">Page not found</h1>
      <Link to="/" className="text-primary underline">
        Return home
      </Link>
    </main>
  )
}

const rootRoute = createRootRoute({
  component: AppLayout,
  notFoundComponent: NotFoundPage,
})

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/",
  component: withSuspense(HomePage),
})

const createRoutePage = createRoute({
  getParentRoute: () => rootRoute,
  path: "/create",
  component: withSuspense(CreatePortalPage),
})

const aboutRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/about",
  component: withSuspense(AboutPage),
})

const privacyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/privacy",
  component: withSuspense(PrivacyPage),
})

const termsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/terms",
  component: withSuspense(TermsPage),
})

const portalRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$username/$portalName",
  component: withSuspense(PortalPage),
})

const portalAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/$username/$portalName/analytics",
  component: withSuspense(PortalAnalyticsPage),
})

const myPortalsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/my-portals",
  component: withSuspense(MyPortalsPage),
})

const profileRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: "/profile",
  component: withSuspense(ProfilePage),
})

const routeTree = rootRoute.addChildren([
  indexRoute,
  createRoutePage,
  myPortalsRoute,
  profileRoute,
  aboutRoute,
  privacyRoute,
  termsRoute,
  portalRoute,
  portalAnalyticsRoute,
])

export const router = createRouter({
  routeTree,
})

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
