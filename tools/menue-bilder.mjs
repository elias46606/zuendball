// Rendert die Menü-Entwürfe (Etappe 4) nach docs/etappe4/ (390×844, Pixeldichte 2). Aufruf: node tools/menue-bilder.mjs
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const server = await createServer({ server: { port: 5198, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const ziel = process.argv[2] || 'docs/etappe4';
mkdirSync(ziel, { recursive: true });
const browser = await chromium.launch();
for (const s of (process.env.NUR || 'start,spind,team,tag,pass,tuete').split(',')) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR || 2) });
  const fehler = [];
  page.on('pageerror', e => fehler.push(e.message));
  page.on('console', m => m.type() === 'error' && fehler.push(m.text()));
  await page.goto(`http://127.0.0.1:5198/menue.html?s=${s}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.fertig === '1', { timeout: 30000 });
  await page.screenshot({ path: `${ziel}/menue-${s}.png` });
  console.log(fehler.length ? `FEHLER ${s}: ${fehler.join('; ')}` : `ok ${s}`);
  await page.close();
}
await browser.close(); await server.close();
