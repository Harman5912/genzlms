import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import * as path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@genz-lms/shared': path.resolve(__dirname, '../shared/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target:
          process.env.VITE_DEV_API_TARGET ||
          (process.env.VITE_USE_FIREBASE_EMULATORS === 'true'
            ? 'http://127.0.0.1:5001/genz-school-lms-demo/us-central1/api'
            : 'http://127.0.0.1:8080'),
        changeOrigin: true,
      },
    },
  },
});
