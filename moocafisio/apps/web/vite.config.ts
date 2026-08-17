import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // `root` confina a varredura a este app; sem isso o vitest sobe a árvore e
  // roda a suíte do repositório legado.
  root: import.meta.dirname,
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:8787',
    },
  },
  test: {
    include: ['src/**/*.test.tsx'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test-setup.ts'],
  },
})
