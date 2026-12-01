import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { fileURLToPath } from 'node:url';

// The configurator is its own little site, separate from the world (../src is never touched).
//   npx vite --config configurator/vite.config.js                     dev server
//   npx vite build --config configurator/vite.config.js               static site in configurator/dist
//   npx vite build --config configurator/vite.config.js --mode preview  one-file preview in configurator/dist-preview
const root = fileURLToPath(new URL('.', import.meta.url));
export default defineConfig(({ mode }) => ({
  root,
  base: './',
  plugins: mode === 'preview' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist', emptyOutDir: true },
}));
