import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const secHeaders = {
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

export default defineConfig({
  plugins: [react()],
  build: { sourcemap: false },
  server: {
    port: 5173,
    headers: secHeaders,
    proxy: { '/api': { target: 'http://localhost:5000', changeOrigin: false } },
  },
  preview: {
    headers: secHeaders,
  },
});
