// En développement (npm run dev), les appels /api partent vers le serveur Node lancé à côté.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: { environment: 'jsdom' },
  server: {
    proxy: { '/api': 'http://localhost:3000' },
  },
});
