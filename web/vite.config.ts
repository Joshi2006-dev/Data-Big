import path from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: { '/rest/v1': { target: 'http://localhost:3100', rewrite: p => p.replace('/rest/v1', '') } },
  },
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
})
