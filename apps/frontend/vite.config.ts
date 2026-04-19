import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  optimizeDeps: {
    // Exclude lucide-react from pre-bundling to bypass optimization errors in monorepos
    exclude: ['lucide-react'],
  },
  server: {
    fs: {
      // Allow serving files from the monorepo root
      allow: ['../..'],
    },
  },
})
