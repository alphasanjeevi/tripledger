import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // WHY: '@/' lets us write import { cn } from '@/lib/utils'
      // instead of import { cn } from '../../lib/utils'
      // Absolute imports survive file moves and are easier to read.
      '@': path.resolve(__dirname, './src'),
    },
  },
})