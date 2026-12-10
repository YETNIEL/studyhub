/**
 * App shell: sidebar navigation on desktop, thumb-reachable bottom nav on
 * mobile. Also surfaces offline state and the pending-sync count.
 */
import { NavLink, Outlet } from 'react-router'
import { BookOpen, Calculator, CloudOff, Code2, FileUp, LayoutDashboard, WifiOff } from 'lucide-react'
import { useOutboxSync, useOnline } from '../lib/offline'
import { useToast } from './ui'

const NAV = [
  { to: '/', label: 'Today', icon: LayoutDashboard, end: true },
  { to: '/decks', label: 'Decks', icon: BookOpen, end: false },
  { to: '/import', label: 'Import', icon: FileUp, end: false },
  { to: '/gpa', label: 'GPA', icon: Calculator, end: false },
  { to: '/code', label: 'Practice', icon: Code2, end: false },
]

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-tile bg-accent text-[15px] font-bold text-white">S</span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-semibold tracking-[-0.02em]">StudyHub</span>
          <span className="block text-[11px] text-faint">Built for SE students</span>
        </span>
      )}
    </div>
  )
}

export function Shell() {
  const online = useOnline()
  const toast = useToast()
  const pending = useOutboxSync((count) => toast(`Synced ${count} saved ${count === 1 ? 'update' : 'updates'}`))

  return (
    <div className="min-h-screen bg-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface/70 px-4 py-5 backdrop-blur lg:flex">
        <Brand />
        <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex h-10 items-center gap-2.5 rounded-control px-3 text-[13.5px] font-medium transition-colors ${
                  isActive ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-fg'
                }`
              }
            >
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-2 text-[12px] text-faint">
          {!online && (
            <p className="flex items-center gap-1.5 rounded-tile bg-warning-soft px-2 py-1.5 text-warning">
              <WifiOff className="size-3.5" /> Offline — saved locally
            </p>
          )}
          {pending > 0 && (
            <p className="flex items-center gap-1.5 rounded-tile bg-info-soft px-2 py-1.5 text-info">
              <CloudOff className="size-3.5" /> {pending} waiting to sync
            </p>
          )}
          <p>Data stays on this device.</p>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-line bg-bg/85 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        {!online && (
          <span className="flex items-center gap-1.5 rounded-tile bg-warning-soft px-2 py-1 text-[12px] font-medium text-warning">
            <WifiOff className="size-3.5" /> Offline
          </span>
        )}
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10 lg:pl-68 lg:pr-8">
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden"
        aria-label="Main"
      >
        {NAV.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium ${isActive ? 'text-accent' : 'text-muted'}`
            }
          >
            <Icon className="size-5" />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
