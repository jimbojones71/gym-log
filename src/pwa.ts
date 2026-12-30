import { registerSW } from 'virtual:pwa-register'
import { db } from './db/schema'

/** Registers the service worker, which makes the app work offline and update itself. */
export function registerServiceWorker() {
  registerSW({
    immediate: true,
    // A new version has just been installed. Reload into it, unless a workout is
    // in progress: Chrome blocks vibration and sound after a reload until the
    // next tap, so a running rest timer would end silently. In that case the new
    // version simply shows up the next time the app opens.
    onNeedReload: async () => {
      if (!(await db.active.get('active'))) window.location.reload()
    },
    // Chrome only looks for a new version when the page loads, and an installed
    // app can stay open for days. So look whenever it comes back into view.
    onRegisteredSW: (_url, registration) => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) registration?.update().catch(() => {})
      })
    },
  })
}
