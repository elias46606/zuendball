// Startseite mit Server (Mit Freunden spielen, Code) in drei Höhen: 844, 667 (kleines iPhone), 400 (Tastatur offen, Code-Feld)
// Aufruf: node tools/pruef/menue-start.mjs <ordner> [chromium|webkit] [basis]   (npm run dev + npm run server müssen laufen)
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
const [ordner = 'pruef-start', welcher = 'chromium', basis = 'http://127.0.0.1:5173/'] = process.argv.slice(2);
mkdirSync(ordner, { recursive: true });
const b = await (welcher === 'webkit' ? webkit : chromium).launch();
const fehler = [];
for (const h of [844, 667, 400]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push(String(e)));
  await page.addInitScript(() => localStorage.setItem('zb-name', 'Elias'));
  await page.goto(basis);
  await page.waitForSelector('[data-freunde]', { timeout: 15000 });
  if (h === 400) await page.locator('[data-code]').focus();
  await page.waitForTimeout(400);
  // Alles Wichtige muss im Bild sein
  for (const sel of ['[data-freunde]', '[data-code]', '[data-rein]', h === 400 ? null : '.leiste'].filter(Boolean)) {
    const r = await page.locator(sel).first().boundingBox();
    if (!r || r.y < 0 || r.y + r.height > h + 1) fehler.push(`${h}: ${sel} nicht ganz sichtbar (${r && Math.round(r.y)}–${r && Math.round(r.y + r.height)})`);
  }
  await page.screenshot({ path: `${ordner}/start-${h}.png` });
  await ctx.close();
}
await b.close();
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler');
