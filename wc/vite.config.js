import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  publicDir: '../public',
  resolve: {
    tsconfigPaths: true,
  },
  build: {
    watch: false,
    rollupOptions: {
      watch: false,
      treeshake: false,
      preserveEntrySignatures: 'exports-only',
      output: {
        dynamicImportInCjs: false,
      },
    },
  },
});
