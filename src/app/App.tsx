import { Suspense, lazy } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { Shell } from './components/Shell'
import { Skeleton, ToastProvider } from './components/ui'
import { Dashboard } from './pages/Dashboard'
import { DeckDetail } from './pages/DeckDetail'
import { Decks } from './pages/Decks'
import { Gpa } from './pages/Gpa'
import { Import } from './pages/Import'
import { Quiz } from './pages/Quiz'
import { Study } from './pages/Study'

// Monaco is ~4 MB of JavaScript; it only loads when Practice is opened.
const Code = lazy(() => import('./pages/Code').then((module) => ({ default: module.Code })))

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, refetchOnWindowFocus: false, staleTime: 20_000 },
  },
})

export function App() {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Shell />}>
              <Route index element={<Dashboard />} />
              <Route path="decks" element={<Decks />} />
              <Route path="decks/:id" element={<DeckDetail />} />
              <Route path="import" element={<Import />} />
              <Route path="gpa" element={<Gpa />} />
              <Route
                path="code"
                element={
                  <Suspense
                    fallback={
                      <div className="space-y-2">
                        <Skeleton className="h-96" />
                        <p className="text-center text-[12px] text-faint">Loading the code editor…</p>
                      </div>
                    }
                  >
                    <Code />
                  </Suspense>
                }
              />
            </Route>
            {/* Study and quiz are focused full-screen flows. */}
            <Route path="study" element={<Study />} />
            <Route path="quiz" element={<Quiz />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
