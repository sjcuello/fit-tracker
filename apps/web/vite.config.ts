import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  server: {
    // Loopback only: the development login has no password (ADR 0008).
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Same origin for the browser, so the API needs no CORS.
    proxy: { '/v1': 'http://127.0.0.1:3000' },
  },
});
