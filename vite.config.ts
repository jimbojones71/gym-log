import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// GitHub Pages serves a project site from /<repo name>/. The deploy workflow
// passes the real path in BASE_PATH; the fallback is used for local builds.
const base = process.env.BASE_PATH ?? '/gym-log/'

export default defineConfig({
  base,
  define: { __BUILD_TIME__: JSON.stringify(new Date().toISOString()) },
  plugins: [react(), tailwindcss()],
})
