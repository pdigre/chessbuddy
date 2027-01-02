import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import angular from '@analogjs/vite-plugin-angular';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  publicDir: '../public',
  resolve: {
    mainFields: ['module'],
  },
  plugins: [
    angular({
      tsconfig: resolve(import.meta.dirname, 'tsconfig.app.json'),
    }),
    tailwindcss(),
  ],
  build: {
    target: ['es2022'],
    watch: false,
    rollupOptions: {
      watch: false,
    },
  },
});
