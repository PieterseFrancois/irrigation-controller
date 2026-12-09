// SPDX-License-Identifier: MIT
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [preact(), tailwindcss()],
  server: {
    // Listen on the network so the UI can be opened on a phone while developing.
    host: true,
    port: 5173,
  },
});
