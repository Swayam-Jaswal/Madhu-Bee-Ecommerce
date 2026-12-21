import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'preload-built-font',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          // Vite resolves this workspace dependency to its hashed asset during build.
          return html.replace(
            '</head>',
            '<link rel="preload" href="../node_modules/@fontsource-variable/fraunces/files/fraunces-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin></head>',
          );
        },
      },
    },
  ],
  envDir: '..', // one .env at the repo root; only VITE_* values reach the browser
  resolve: {
    alias: { '@': path.resolve(import.meta.dirname, 'src') },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': { target: 'http://localhost:4000', changeOrigin: false },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
