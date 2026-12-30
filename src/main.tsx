import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { db } from './db/schema'
import { seedOnFirstLaunch } from './db/seed'
import './index.css'

async function boot() {
  await seedOnFirstLaunch(db)
  // Asks Chrome not to evict the data. It may refuse until the app has been
  // installed, so keep asking until it says yes.
  if (!(await navigator.storage?.persisted?.())) void navigator.storage?.persist?.()
}

boot().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
})
