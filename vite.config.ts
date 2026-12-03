import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// npm run build:pages builds for GitHub Pages, under /rika-stupido/ (see .env.pages).
export default defineConfig(({ mode }) => ({
  base: mode === 'pages' ? '/rika-stupido/' : '/',
  plugins: [react()],
  server: { port: 1996, strictPort: true },
  preview: { port: 1996, strictPort: true },
}));
