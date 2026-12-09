// SPDX-License-Identifier: MIT
import { defineConfig, loadEnv } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

/*
 * Modes:
 *   mock    pnpm dev          the in-browser mock controller, no hardware needed
 *   device  pnpm dev:device   a real controller: /api is proxied to DEVICE_URL from .env.local
 *   (production build)        the UI is served by the controller, so /api is the same origin
 */
export default defineConfig(({ mode }) => {
  let proxy: Record<string, { target: string; changeOrigin: boolean }> | undefined;
  if (mode === 'device') {
    const target = loadEnv(mode, '.', '').DEVICE_URL;
    if (!target) {
      throw new Error(
        'Set DEVICE_URL in apps/web/.env.local, for example DEVICE_URL=http://192.168.1.50',
      );
    }
    proxy = { '/api': { target, changeOrigin: true } };
  }

  return {
    plugins: [preact(), tailwindcss()],
    server: {
      // Listen on the network so the UI can be opened on a phone while developing.
      host: true,
      port: 5173,
      proxy,
    },
  };
});
