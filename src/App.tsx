import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ErrorBoundary } from './components/ui/ErrorBoundary'
import { ChartSkeleton } from './components/ui/Skeleton'
import { AuthProvider, useAuthContext } from './components/AuthProvider'
import { ProtectedRoute } from './components/ProtectedRoute'
import { fetchActivities, fetchSimulations, fetchMembers, fetchAdmins, fetchObjections } from './api/client'
import { resolveEffectiveDates } from './lib/dateUtils'
import LoginPage from './pages/LoginPage'

// The dashboard shell (sidebar, charts, AI bubble) and the overview are only
// needed once someone is signed in. Loading them lazily keeps recharts and
// framer-motion off the login page's critical path.
const Shell = lazy(() => import('./components/layout/Shell').then((m) => ({ default: m.Shell })))
const OverviewPage = lazy(() => import('./pages/OverviewPage'))
const SimulationsPage = lazy(() => import('./pages/SimulationsPage'))
const CertificationPage = lazy(() => import('./pages/CertificationPage'))
const ConversationalPage = lazy(() => import('./pages/ConversationalPage'))
const LeaderboardPage = lazy(() => import('./pages/LeaderboardPage'))
const ActivitiesPage = lazy(() => import('./pages/ActivitiesPage'))
const OrganizationPage = lazy(() => import('./pages/OrganizationPage'))
const CoachingPage = lazy(() => import('./pages/CoachingPage'))
const BusinessLinesPage = lazy(() => import('./pages/BusinessLinesPage'))
const ReportsPage = lazy(() => import('./pages/ReportsPage'))
const SettingsPage = lazy(() => import('./pages/SettingsPage'))
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'))

const STALE = 5 * 60 * 1000
const GC    = 30 * 60 * 1000

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE,
      gcTime: GC,
      retry: 2,
      refetchOnWindowFocus: false,
    },
  },
})

// ─── localStorage cache persistence ──────────────────────────────────────────────────────
// Restores the previous session's API responses so the dashboard feels instant
// on every page load after the first. Fresh data fetches in the background.
// v10: certification rule = completion-only (CTO confirmed, no score threshold)
const CACHE_KEY = 'sanfer-qc-v10'

function restoreCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (!raw) return
    const saved: { ts: number; entries: [readonly unknown[], unknown][] } = JSON.parse(raw)
    // Always restore, no matter how old: stale data paints the UI instantly
    // and React Query (seeing the old updatedAt) refetches in the background.
    // An empty screen is never faster than yesterday's numbers.
    saved.entries.forEach(([key, data]) => {
      queryClient.setQueryData(key, data, { updatedAt: saved.ts })
    })
  } catch { /* corrupt cache — ignore */ }
}

// One oversized entry (a 12-month simulations payload is several MB) would
// overflow the ~5 MB localStorage quota and silently kill persistence for
// everything else — skip any entry bigger than this.
const MAX_PERSISTED_ENTRY_BYTES = 1_500_000

function saveCache() {
  try {
    const entries: [readonly unknown[], unknown][] = []
    for (const q of queryClient.getQueryCache().getAll()) {
      if (q.state.status !== 'success' || q.state.data === undefined) continue
      // simReport entries are per-session one-offs — persisting them bloats quota
      if (q.queryKey[0] === 'simReport') continue
      if (JSON.stringify(q.state.data).length > MAX_PERSISTED_ENTRY_BYTES) continue
      entries.push([q.queryKey, q.state.data])
    }
    if (!entries.length) return
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), entries }))
  } catch { /* localStorage quota — skip */ }
}

// Hydrate React Query cache from localStorage before anything renders
restoreCache()

// Persist to localStorage after queries succeed. Serialising the whole cache
// (several MB of simulations) is synchronous and used to run once per query
// result, stalling the main thread right as the first data arrived. Coalesce
// bursts into a single write shortly after the last update; flush on hide so
// nothing is lost when the tab closes.
let saveTimer: ReturnType<typeof setTimeout> | null = null
function scheduleSave() {
  if (saveTimer) clearTimeout(saveTimer)
  saveTimer = setTimeout(() => {
    saveTimer = null
    saveCache()
  }, 800)
}
function flushSave() {
  if (!saveTimer) return
  clearTimeout(saveTimer)
  saveTimer = null
  saveCache()
}
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === 'updated' && event.query.state.status === 'success') {
    scheduleSave()
  }
})
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushSave)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSave()
  })
}
// ──────────────────────────────────────────────────────────────────────────────

// Fire all API requests immediately at module load — before React renders anything.
// Combined with cache restore above: if cache is warm, components see data on
// first render; if cold, requests are already in-flight when components mount.
// The simulations key must match useSimulations' default-range key exactly.
// Skipped without a token: the server refuses these paths, so prefetching for a
// logged-out visitor would only produce 401s and bounce them off the login page.
const { from: defFrom, to: defTo } = resolveEffectiveDates(null, null)
if (localStorage.getItem('auth_token')) {
  queryClient.prefetchQuery({ queryKey: ['simulations', defFrom, defTo], queryFn: ({ signal }) => fetchSimulations(defFrom, defTo, signal), staleTime: STALE })
  queryClient.prefetchQuery({ queryKey: ['activities'],  queryFn: ({ signal }) => fetchActivities(signal),             staleTime: STALE })
  queryClient.prefetchQuery({ queryKey: ['members'],     queryFn: ({ signal }) => fetchMembers(signal),                staleTime: STALE })
  queryClient.prefetchQuery({ queryKey: ['admins'],      queryFn: ({ signal }) => fetchAdmins(signal),                 staleTime: STALE })
  queryClient.prefetchQuery({ queryKey: ['objections', defFrom, defTo], queryFn: ({ signal }) => fetchObjections(defFrom, defTo, signal), staleTime: STALE })
}

// Preload all lazy page chunks during browser idle time so navigations are instant.
// Data is already in-flight above; this races the chunk download against that.
const _preloadChunks = () => {
  import('./components/layout/Shell')
  import('./pages/OverviewPage')
  import('./pages/SimulationsPage')
  import('./pages/CertificationPage')
  import('./pages/ConversationalPage')
  import('./pages/LeaderboardPage')
  import('./pages/ActivitiesPage')
  import('./pages/OrganizationPage')
  import('./pages/CoachingPage')
  import('./pages/BusinessLinesPage')
  import('./pages/ReportsPage')
  import('./pages/SettingsPage')
}
// Only for signed-in visitors: on the login page these chunks are not needed
// and would compete with the login screen for bandwidth. Signed-in visitors
// start downloading the shell straight away, in parallel with the data
// requests above, so the lazy split adds no delay for them.
if (localStorage.getItem('auth_token')) {
  import('./components/layout/Shell')
  import('./pages/OverviewPage')
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(_preloadChunks, { timeout: 3000 })
  } else {
    setTimeout(_preloadChunks, 1000)
  }
}

function PageFallback() {
  return (
    <div className="p-6 space-y-4">
      <ChartSkeleton height={120} />
      <ChartSkeleton height={280} />
    </div>
  )
}

function ShellFallback() {
  return (
    <div className="p-6 space-y-4">
      <ChartSkeleton height={120} />
      <ChartSkeleton height={280} />
    </div>
  )
}

function AppRoutes() {
  const { isAuthenticated } = useAuthContext()

  return (
    <Routes>
      {!isAuthenticated ? (
        <>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<Navigate to="/login" replace />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </>
      ) : (
        <Route
          path="*"
          element={
            <Suspense fallback={<ShellFallback />}>
            <Shell>
              <ErrorBoundary>
                <Suspense fallback={<PageFallback />}>
                  <Routes>
                    <Route path="/" element={<OverviewPage />} />
                    <Route path="/simulations" element={<SimulationsPage />} />
                    <Route path="/certification" element={<CertificationPage />} />
                    <Route path="/conversational" element={<ConversationalPage />} />
                    <Route path="/leaderboard" element={<LeaderboardPage />} />
                    <Route path="/activities" element={<ActivitiesPage />} />
                    <Route path="/organization" element={<OrganizationPage />} />
                    <Route path="/coaching" element={<CoachingPage />} />
                    <Route path="/business-lines" element={<BusinessLinesPage />} />
                    <Route path="/reports" element={<ReportsPage />} />
                    <Route path="/settings" element={<SettingsPage />} />
                    <Route path="/signup" element={<Navigate to="/" replace />} />
                    <Route path="*" element={<NotFoundPage />} />
                  </Routes>
                </Suspense>
              </ErrorBoundary>
            </Shell>
            </Suspense>
          }
        />
      )}
    </Routes>
  )
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
