import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Build for publishing as a claude.ai artifact (npm run build:artifact):
// - React, ReactDOM and React Router come from pinned CDN UMD builds (globals), not the bundle
// - one classic script (iife) and relative asset paths, so the files work next to the page
// - routes live in memory (the artifact page cannot own the address bar)
// scripts/artifact-page.py then writes dist-artifact/page.html, the page that gets published.
export default defineConfig({
  base: './',
  plugins: [react({ jsxRuntime: 'classic' })],
  esbuild: { jsxInject: "import React from 'react'" },
  define: { 'import.meta.env.VITE_MEMORY_ROUTER': JSON.stringify('1') },
  build: {
    outDir: 'dist-artifact',
    emptyOutDir: true,
    modulePreload: false,
    assetsInlineLimit: 0,
    rollupOptions: {
      external: ['react', 'react-dom', 'react-dom/client', 'react-router-dom'],
      output: {
        format: 'iife',
        globals: {
          react: 'React',
          'react-dom': 'ReactDOM',
          'react-dom/client': 'ReactDOM',
          'react-router-dom': 'ReactRouterDOM',
        },
      },
    },
  },
});
