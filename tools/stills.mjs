// Rendert die Standbilder aus Etappe 1 nach docs/etappe1/ (390×844, Pixeldichte 2).
// Aufruf: npm run stills   (startet Vite selbst)
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const server = await createServer({ server: { port: 5199, host: '127.0.0.1' }, logLevel: 'error' });
await server.listen();
const base = 'http://127.0.0.1:5199';
mkdirSync('docs/etappe1', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
for (const look of ['a', 'b', 'c']) for (const kb of ['0', '1']) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const fehler = [];
  page.on('pageerror', e => fehler.push(e.message));
  await page.goto(`${base}/stills.html?look=${look}&kb=${kb}`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => document.body.dataset.fertig === '1', { timeout: 30000 });
  const datei = `docs/etappe1/look-${look}${kb === '1' ? '-tastatur' : ''}.png`;
  await page.screenshot({ path: datei });
  console.log(fehler.length ? `FEHLER ${datei}: ${fehler.join('; ')}` : `ok ${datei}`);
  await page.close();
}
await browser.close();
await server.close();
