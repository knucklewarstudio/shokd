import react from '@vitejs/plugin-react'
import { base44 } from '@base44/vite-plugin'
import { defineConfig } from 'vite'

// GitHub Pages hosts this project at /shokd/. Base44 production remains at /.
const base = process.env.GITHUB_PAGES === 'true' ? '/shokd/' : '/'

export default defineConfig({
  base,
  plugins: [
    base44({
      // Support for legacy code that imports the base44 SDK with @/integrations, @/entities, etc.
      legacySDKImports: process.env.BASE44_LEGACY_SDK_IMPORTS === 'true',
      hmrNotifier: true,
      navigationNotifier: true,
      analyticsTracker: true,
      visualEditAgent: true
    }),
    react(),
  ]
})
