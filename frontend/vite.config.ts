import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const serverUrl = process.env.SERVER_URL || 'http://127.0.0.1:5000';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ['maplibre-gl'],
  },
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: serverUrl,
        changeOrigin: true,
      },
      '/emergency': {
        target: serverUrl,
        changeOrigin: true,
      },
    },
  },
});
