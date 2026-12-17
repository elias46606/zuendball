import { defineConfig } from 'vite';
export default defineConfig({
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
  build: { rollupOptions: { input: { main: 'index.html', lab: 'lab.html', labBall: 'lab-ball.html', stills: 'stills.html', menue: 'menue.html' } } },
});
