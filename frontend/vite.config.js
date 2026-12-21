import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react()],
    server: {
      port: Number(env.PORT || 5173),
      // development: /api calls go to the backend (VITE_API_URL empty)
      proxy: { '/api': { target: env.API_PROXY_TARGET || 'http://localhost:4000', changeOrigin: false }, '/u/': { target: env.API_PROXY_TARGET || 'http://localhost:4000', changeOrigin: false } },   // /u/<token>: candidate upload page
    },
    preview: { port: 4173, proxy: { '/api': { target: env.API_PROXY_TARGET || 'http://localhost:4000' } } },
    build: { outDir: 'dist', emptyOutDir: true, chunkSizeWarningLimit: 900 },
  };
});
