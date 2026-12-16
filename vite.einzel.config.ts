// Baut die Übungsrunde als eine einzige HTML-Datei (zum Ausprobieren ohne Server).
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  plugins: [viteSingleFile()],
  publicDir: false,
  build: { outDir: 'dist-einzel', emptyOutDir: true, rollupOptions: { input: 'index.html' } },
});
