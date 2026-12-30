import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { back, goTab, usePath } from '../router'
import { Button } from './controls'
import { BarbellIcon, HistoryIcon, ListIcon, SettingsIcon } from './icons'
import { ToastHost } from './toast'

const TABS = [
  { path: '/', label: 'Workout', Icon: BarbellIcon },
  { path: '/routines', label: 'Routines', Icon: ListIcon },
  { path: '/history', label: 'History', Icon: HistoryIcon },
  { path: '/settings', label: 'Settings', Icon: SettingsIcon },
]

function Tabs() {
  const path = usePath()
  return (
    <nav className="flex">
      {TABS.map(({ path: to, label, Icon }) => (
        <button
          key={to}
          type="button"
          aria-current={path === to ? 'page' : undefined}
          onClick={() => goTab(to)}
          className={`flex min-h-16 flex-1 flex-col items-center justify-center gap-0.5 text-sm font-semibold ${path === to ? 'text-white' : 'text-muted'}`}
        >
          <span className={`rounded-full px-4 py-0.5 ${path === to ? 'bg-raised' : ''}`}>
            <Icon />
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}

/** Where each screen was scrolled to, so going back to a long list doesn't lose your place. */
const scrollPositions = new Map<string, number>()

/**
 * The frame every screen shares: content that scrolls, and a block anchored at
 * the bottom within thumb reach. Top-level screens get the tabs there; the rest
 * get a Back button.
 */
export function Screen({
  title,
  children,
  actions,
  tabs,
}: {
  title: ReactNode
  children: ReactNode
  /** Main actions, shown above the tabs or beside Back. */
  actions?: ReactNode
  tabs?: boolean
}) {
  const path = usePath()
  const scroller = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const element = scroller.current!
    element.scrollTop = scrollPositions.get(path) ?? 0
    return () => void scrollPositions.set(path, element.scrollTop)
    // Only when the screen opens and closes.
  }, [])

  return (
    <div className="flex h-dvh flex-col pt-safe">
      <main ref={scroller} className="min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-4 pb-6">
        <h1 className="pt-6 pb-4 text-3xl font-bold break-words">{title}</h1>
        {children}
      </main>
      <div className="relative border-t border-line bg-black">
        <ToastHost />
        {tabs ? (
          <div className="pb-[env(safe-area-inset-bottom)]">
            {actions && <div className="px-4 pt-3">{actions}</div>}
            <Tabs />
          </div>
        ) : (
          <div className="flex gap-3 px-4 pt-3 pb-safe">
            <Button look="outline" className="min-h-14 flex-1" onClick={back}>
              Back
            </Button>
            {actions}
          </div>
        )}
      </div>
    </div>
  )
}
