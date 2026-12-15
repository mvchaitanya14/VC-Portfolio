import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { portfolioData } from './plugins/portfolioData';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // Where portfolio.json + resume live. Same folder the Django API reads.
  const dataDir = path.resolve(__dirname, env.PORTFOLIO_DATA_DIR ?? '../data');
  const apiTarget = env.VITE_DEV_API_TARGET ?? 'http://localhost:8000';

  return {
    // Relative base lets the static build be hosted under any sub-path (e.g. GitHub Pages /repo/).
    base: env.VITE_BASE_PATH ?? '/',
    plugins: [react(), portfolioData({ dataDir })],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
      },
    },
    build: {
      target: 'es2020',
      sourcemap: true,
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom'],
          },
        },
      },
    },
  };
});
