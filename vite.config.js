import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Deployed into public_html/sample on cPanel, so all asset URLs must be
// prefixed with /sample/. Override with VITE_BASE if the path ever changes.
// https://vite.dev/config/
export default defineConfig({
  base: process.env.VITE_BASE ?? '/sample/',
  plugins: [react()],
  define: {
    // Lets the page show which build is actually live — handy for confirming
    // a deploy landed rather than being served from cache.
    __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
  },
})
