import { useSyncExternalStore } from 'react'

// A tiny hash router. Hash URLs need no server rewrites on GitHub Pages, and
// every screen is a real history entry, so Android's back gesture just works.

const listeners = new Set<() => void>()
const emit = () => listeners.forEach((listener) => listener())
window.addEventListener('popstate', emit)
window.addEventListener('hashchange', emit)

const currentPath = () => window.location.hash.slice(1) || '/'
/** How many screens are below this one. Home, when opened normally, is 0. */
const depth = (): number => window.history.state?.depth ?? 0

function write(method: 'pushState' | 'replaceState', path: string, newDepth: number) {
  window.history[method]({ depth: newDepth }, '', `#${path}`)
  emit()
}

export const navigate = (path: string) => write('pushState', path, depth() + 1)
export const replace = (path: string) => write('replaceState', path, depth())

export function back() {
  if (depth() > 0) window.history.back()
  else replace('/')
}

export function goHome() {
  if (depth() > 0) window.history.go(-depth())
  else replace('/')
}

/** Bottom tabs sit directly on top of home, so going back from any tab lands there. */
export function goTab(path: string) {
  if (path === currentPath()) return
  if (path === '/') goHome()
  else if (depth() === 0) navigate(path)
  else replace(path)
}

/** Opens a screen when the app launches, with home underneath it. */
export function openOnLaunch(path: string) {
  write('replaceState', '/', 0)
  navigate(path)
}

export const atHome = () => currentPath() === '/'

export function usePath(): string {
  return useSyncExternalStore((listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
  }, currentPath)
}
