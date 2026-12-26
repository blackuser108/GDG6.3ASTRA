import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Hồ sơ nằm trong localStorage, gắn với địa chỉ và cổng.
// Giữ cố định cổng để không "mất" hồ sơ khi Vite tự nhảy sang cổng khác.
const server = { port: 5173, strictPort: true }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server,
  preview: server,
  optimizeDeps: { entries: ['index.html'] },
})
