import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { sdkAlias } from '../../scripts/sdk-alias.mjs';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: sdkAlias },
  clearScreen: false,
  server: { host: '127.0.0.1', port: 1420, strictPort: true },
  build: { target: ['safari16.4', 'chrome105', 'firefox121'] },
});
