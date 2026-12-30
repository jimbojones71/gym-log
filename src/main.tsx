import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startNextWorkout } from './db/activeWorkout'
import { db } from './db/schema'
import { seedOnFirstLaunch } from './db/seed'
import './index.css'
import { registerServiceWorker } from './pwa'
import { atHome, openOnLaunch } from './router'

/** Names the current step for the message in index.html, shown if startup gets stuck. */
function step(name: string) {
  document.getElementById('startup-step')!.textContent = name
}

/** Everything awaited here delays the first screen, so only wait for what it needs. */
async function boot() {
  step('opening storage')
  // The "Start next workout" shortcut opens the app with ?start=next. Remove it
  // from the address straight away, so a reload doesn't start another one.
  const startNext = new URLSearchParams(location.search).get('start') === 'next'
  if (startNext) history.replaceState(null, '', location.pathname)

  await seedOnFirstLaunch(db)
  if (startNext) await startNextWorkout()

  // After a crash or restart, go straight back into the workout in progress.
  if (atHome() && (await db.active.get('active'))) openOnLaunch('/workout')

  step('reading your workouts')
}

/** Asks Chrome not to evict the data. It may refuse until the app has been installed. */
async function protectStorage() {
  if (!(await navigator.storage?.persisted?.())) await navigator.storage?.persist?.()
}

registerServiceWorker()

// If boot fails, index.html shows the error.
void boot().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  protectStorage().catch(() => {})
})
