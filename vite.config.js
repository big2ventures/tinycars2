import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` makes a normal static site in dist/.
// `npm run build:preview` inlines everything into one HTML file (used for quick shareable previews).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'preview' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
}));
