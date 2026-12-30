import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { startNextWorkout } from './db/activeWorkout'
import { db } from './db/schema'
import { seedOnFirstLaunch } from './db/seed'
import './index.css'
import { registerServiceWorker } from './pwa'
import { atHome, openOnLaunch } from './router'

async function boot() {
  // The "Start next workout" shortcut opens the app with ?start=next. Remove it
  // from the address straight away, so a reload doesn't start another one.
  const startNext = new URLSearchParams(location.search).get('start') === 'next'
  if (startNext) history.replaceState(null, '', location.pathname)

  await seedOnFirstLaunch(db)
  if (startNext) await startNextWorkout()

  // After a crash or restart, go straight back into the workout in progress.
  if (atHome() && (await db.active.get('active'))) openOnLaunch('/workout')

  // Asks Chrome not to evict the data. It may refuse until the app has been
  // installed, so keep asking until it says yes.
  if (!(await navigator.storage?.persisted?.())) void navigator.storage?.persist?.()
}

registerServiceWorker()

const root = document.getElementById('root')!
boot().then(
  () =>
    createRoot(root).render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  (error: unknown) => {
    root.style.padding = '1rem'
    root.textContent = `Gym Log could not open its storage. ${error}`
  },
)
