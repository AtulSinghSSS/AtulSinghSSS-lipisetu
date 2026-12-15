import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

function injectSwPrecacheManifest() {
  return {
    name: 'lipisetu-sw-precache',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const swPath = path.join(distDir, 'sw.js');
      const assetsDir = path.join(distDir, 'assets');
      if (!fs.existsSync(swPath) || !fs.existsSync(assetsDir)) return;

      const assetFiles = fs
        .readdirSync(assetsDir)
        .sort()
        .map((file) => `  '/assets/${file}',`)
        .join('\n');

      const swContent = fs.readFileSync(swPath, 'utf8');
      fs.writeFileSync(
        swPath,
        swContent.replace('  /* __PRECACHE_ASSETS__ */', assetFiles),
        'utf8'
      );
    },
  };
}

export default defineConfig({
  plugins: [react(), injectSwPrecacheManifest()],
  server: {
    port: 5174,
    host: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom'],
          icons: ['lucide-react'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
  },
});
