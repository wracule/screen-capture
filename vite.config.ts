import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  base: process.env.GITHUB_PAGES ? '/screen-capture/' : '/',
  plugins: [react()],
  define: {
    'process.env.NEXT_PUBLIC_VERCEL_TOOLBAR_OWNER_ID': JSON.stringify(process.env.VERCEL_ORG_ID ?? ''),
    'process.env.NEXT_PUBLIC_VERCEL_TOOLBAR_PROJECT_ID': JSON.stringify(process.env.VERCEL_PROJECT_ID ?? ''),
  },
  server: {
    port: 5176,
    strictPort: true,
    host: true,
    open: true,
  },
})
