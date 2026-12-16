import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// The Vite app lives in scene/ so the static GitHub Pages site at the
// repo root (index.html, float-lab/) is left as it is.
export default defineConfig({
  root: 'scene',
  base: './',
  plugins: [react()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
})
