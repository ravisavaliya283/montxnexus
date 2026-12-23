import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import {fileURLToPath} from 'node:url'
export default defineConfig({
  plugins:[react(),tailwind()],resolve:{alias:{'@':fileURLToPath(new URL('.',import.meta.url))}},
  build:{outDir:'dist',chunkSizeWarningLimit:650,rollupOptions:{input:{app:'index.html',reference:'theme.html'}}},
  server:{allowedHosts:['terminal.local'],fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**']}}
})
