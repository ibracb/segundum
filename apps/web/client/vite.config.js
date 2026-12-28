import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The bundle is generated in ../public/app with fixed names so the HBS
// template (server/views/layouts/app.hbs) can link it without a manifest.
export default defineConfig({
  plugins: [react()],
  base: '/app/',
  build: {
    outDir: '../public/app',
    emptyOutDir: true,
    cssCodeSplit: false,
    rollupOptions: {
      input: 'src/main.jsx',
      output: {
        entryFileNames: 'account.js',
        chunkFileNames: 'chunk-[name].js',
        assetFileNames: 'account[extname]',
      },
    },
  },
  // In development (npm run client:dev) /api calls are sent to the Express server
  server: { proxy: { '/api': 'http://localhost:3000' } },
});
