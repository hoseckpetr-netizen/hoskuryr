import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Aplikace běží na GitHub Pages v podadrese /hoskuryr/
export default defineConfig({
  base: '/hoskuryr/',
  plugins: [react()],
  define: { __BUILD__: JSON.stringify(new Date().toISOString()) },
})
