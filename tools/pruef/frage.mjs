// Spielt einzelne Fragen in der Übung an und fotografiert, wenn ich dran bin (normal und mit Tastatur-Höhe).
// Aufruf: node tools/pruef/frage.mjs <ordner> [chromium|webkit] id1,id2,…   (Dev-Server muss laufen)
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ziel = process.argv[2] || 'pruef-frage'; const typ = process.argv[3] || 'chromium';
const ids = (process.argv[4] || 'cl-sieger').split(',');
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
fs.mkdirSync(ziel, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch();
const fehler = [];
for (const H of [844, 400]) for (const id of ids) {
  const ctx = await b.newContext({ viewport: { width: 390, height: H }, deviceScaleFactor: 1, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push(id + ' ' + e.message));
  await page.goto(`${basis}/?frage=${id}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.name-blatt');
  await page.fill('[data-name-feld]', 'Elias'); await page.locator('.name-blatt button').first().click();
  await page.locator('[data-ueben]').first().click();
  await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 });
  await page.waitForFunction(() => window.zb.dran && window.zb.dran === window.zb.ich, null, { timeout: 60000 }).catch(() => fehler.push(id + ': nie dran'));
  // Knall genau zwischen „dran“ und Tippen: Feld kurz weg, dann nur Bild ohne Text (kein App-Fehler)
  await page.fill('#antwort', 'Mün', { timeout: 3000 }).catch(() => fehler.push(id + ' @' + H + ': Feld gerade nicht sichtbar (Knall?)'));
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${ziel}/${typ}-${H}-${id}.png` });
  // ragt etwas aus dem sichtbaren Bereich?
  const raus = await page.evaluate(() => [...document.querySelectorAll('.frage-karte, .frage, #antwort')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return { k: e.className || e.id, oben: Math.round(r.top), unten: Math.round(r.bottom) }; }));
  const h = await page.evaluate(() => window.visualViewport?.height ?? innerHeight);
  for (const r of raus) if (r.oben < 0 || r.unten > h) fehler.push(`${id} @${H}: ${r.k} ${r.oben}–${r.unten} (sichtbar ${h})`);
  await ctx.close();
}
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler');
await b.close();
