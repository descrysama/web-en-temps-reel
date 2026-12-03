import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const SERVER_URL = process.env.BUZZER_SERVER ?? 'http://localhost:3001';

// En dev, Vite relaie /api (polling, long polling, SSE) et /ws (WebSocket) vers le serveur :
// le client et le serveur partagent la même origine, donc pas de CORS à gérer.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: SERVER_URL, changeOrigin: true },
      '/ws': { target: SERVER_URL, ws: true, changeOrigin: true },
    },
  },
});
