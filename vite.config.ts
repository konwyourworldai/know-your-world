import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The app is served from https://<user>.github.io/know-your-world/ in production.
export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/know-your-world/' : '/',
  plugins: [react()],
}));
