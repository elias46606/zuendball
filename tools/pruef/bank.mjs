// Übung mit einem Herz, ohne zu antworten: auf die Bank, tippen, reagieren, Abpfiff mit Spielbericht und Teilen-Bild.
// Aufruf: node tools/pruef/bank.mjs <ordner> [chromium|webkit]   (Dev-Server muss laufen; HOEHE=400 für Tastatur-Höhe)
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ziel = process.argv[2] || 'pruef-bank'; const typ = process.argv[3] || 'chromium';
const H = Number(process.env.HOEHE || 844);
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
fs.mkdirSync(ziel, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch();
const ctx = await b.newContext({ viewport: { width: 390, height: H }, deviceScaleFactor: 2, hasTouch: true, acceptDownloads: true });
const page = await ctx.newPage();
const fehler = [];
page.on('pageerror', (e) => fehler.push('PAGEERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') fehler.push(m.text()); });
let n = 0;
const shot = (t) => page.screenshot({ path: `${ziel}/${typ}-${H}-${String(n++).padStart(2, '0')}-${t}.png` });
await page.goto(`${basis}/?herzen=1&runden=${process.env.RUNDEN || 7}`, { waitUntil: 'networkidle' });
await page.waitForSelector('.name-blatt');
await page.fill('[data-name-feld]', 'Elias'); await page.locator('.name-blatt button').first().click();
await page.locator('[data-ueben]').first().click();
await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 });
// Nie antworten: Wenn der Ball bei mir knallt, sitze ich auf der Bank
await page.waitForSelector('#app.auf-bank', { timeout: 240000 }).catch(() => fehler.push('nie auf der Bank'));
await page.waitForTimeout(3500);
await shot('bank');
const tipp = page.locator('.bank-tipps button').first();
if (await tipp.count()) { await tipp.click(); await page.waitForTimeout(400); }
await page.locator('.bank-reaktionen button').nth(1).click();
await page.waitForTimeout(300);
await shot('bank-tipp-reaktion');
// Bis zum Abpfiff, zwischendurch die Bank fotografieren
const t0 = Date.now();
let letzt = 0;
while (await page.evaluate(() => window.zb.laeuft) && Date.now() - t0 < 300000) {
  await page.waitForTimeout(1000);
  const tipps = page.locator('.bank-tipps button:not(.gewaehlt)');
  if (await page.locator('.bank-tipps button.gewaehlt').count() === 0 && await tipps.count()) await tipps.first().click().catch(() => {});
  if (Date.now() - letzt > 25000) { letzt = Date.now(); await shot('lauf'); }
}
await page.waitForTimeout(2500);
await shot('ende');
await page.evaluate(() => { document.querySelector('.ende').scrollTop = 9999; });
await page.waitForTimeout(400);
await shot('ende-unten');
const dl = page.waitForEvent('download', { timeout: 15000 }).catch(() => null);
await page.locator('.bericht-teilen').click();
const d = await dl;
if (d) await d.saveAs(`${ziel}/${typ}-bericht.png`); else fehler.push('kein Bild zum Teilen');
await page.waitForTimeout(400);
await shot('nach-teilen');
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler');
await b.close();
