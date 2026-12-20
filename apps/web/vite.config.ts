import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // Loopback only: the development login has no password (ADR 0008). In the container,
    // Compose publishes the port on the loopback.
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // The tailnet name (ADR 0011); Vite refuses any other name, against DNS rebinding.
    allowedHosts: process.env['PUBLIC_HOST'] ? [process.env['PUBLIC_HOST']] : [],
    // Same origin for the browser, so the API needs no CORS.
    proxy: {
      '/v1': {
        target: process.env['API_URL'] ?? 'http://127.0.0.1:3000',
        // Keeps the Host of the browser: the development login checks it.
        changeOrigin: false,
      },
    },
  },
});
