// Klickt das Hauptmenü durch und macht Bilder. Aufruf: node tools/pruef/menue.mjs <ordner> [chromium|webkit] [basis]
// Dev-Server muss laufen (npm run dev), sonst basis angeben.
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
const ziel = process.argv[2] || 'pruef-menue';
const welcher = process.argv[3] || 'chromium';
const basis = process.argv[4] || 'http://127.0.0.1:5173';
mkdirSync(ziel, { recursive: true });
const b = await (welcher === 'webkit' ? webkit : chromium).launch(welcher === 'chromium' ? { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } : {});
const ctx = await b.newContext({ viewport: { width: 390, height: Number(process.env.HOEHE || 844) }, deviceScaleFactor: Number(process.env.DSF || 1) });
const page = await ctx.newPage();
const fehler = [];
page.on('pageerror', (e) => fehler.push(e.message));
page.on('console', (m) => m.type() === 'error' && !/WebSocket|api\/|Failed to load resource|interactive-widget/.test(m.text()) && fehler.push(m.text()));
let n = 0;
const bild = async (name) => { await page.waitForTimeout(350); await page.screenshot({ path: `${ziel}/${String(++n).padStart(2, '0')}-${name}.png` }); };
const tipp = (sel) => page.locator(sel).first().click();

await page.goto(basis + '/', { waitUntil: 'networkidle' });
await page.waitForSelector('.menue-wurzel:not([hidden]) .titel');
await page.waitForSelector('.name-blatt');
await bild('erstbesuch-name');
await page.fill('[data-name-feld]', 'Elias');
await tipp('.name-blatt button');
await bild('start');
// Spind, alle Reiter
await tipp('[data-geh="spind"]');
for (const r of ['Frisur', 'Gesicht', 'Trikot', 'Schuhe', 'Nummer', 'Fanschal']) { await tipp(`[data-reiter="${r}"]`); await bild('spind-' + r.toLowerCase()); }
await tipp('[data-reiter="Frisur"]'); await tipp('[data-setze="haar"][data-wert="locken"]');
await tipp('[data-zu]'); await bild('spind-gesperrt');
await tipp('[data-reiter="Fanschal"]'); await tipp('[data-team-wahl="verein"]'); await bild('team-blatt');
await page.fill('.tb-suche', 'frei'); await tipp('[data-team="scf"]');
await tipp('[data-team-wahl="land"]'); await tipp('[data-team="ger"]');
await bild('spind-fanschal-gewaehlt');
await tipp('[data-geh="start"]');
await bild('start-mit-verein');
// Pass
await tipp('[data-geh="pass"]'); await bild('pass');
await tipp('[data-zurueck]');
// Album + Tütchen
await tipp('[data-geh="album"]'); await bild('album-leer');
await tipp('[data-oeffne]'); await page.waitForTimeout(2200); await bild('tuete-offen');
await tipp('[data-einkleben]'); await bild('album-eins');
await tipp('[data-karte]'); await bild('karte-gross'); await page.mouse.click(10, 200);
await tipp('[data-geh="start"]');
// Tagesaufgabe: erste Frage richtig, zweite falsch, dann ablaufen lassen? (dauert) – wir beantworten alle
await tipp('[data-tag-los]');
await page.waitForSelector('[data-tag-feld]');
await bild('tag-frage');
await page.fill('[data-tag-feld]', 'Quatschname'); await page.keyboard.press('Enter'); await bild('tag-falsch');
const antworten = await page.evaluate(() => window.zbTagAntworten());
for (let i = 0; i < antworten.length; i++) {
  await page.fill('[data-tag-feld]', antworten[i]);
  if (i === 0) { await page.waitForTimeout(150); await bild('tag-vorschlaege'); }
  await page.keyboard.press('Enter');
  if (i === 0) await bild('tag-treffer');
  await page.waitForTimeout(1900);
}
await page.waitForSelector('.bogen'); await bild('tag-ergebnis');
await tipp('[data-zurueck]'); await bild('start-nach-tag');
// Üben: eigene Figur auf dem Platz
await tipp('[data-ueben]');
await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 });
await page.waitForTimeout(2500); await bild('ueben-platz');
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler', n, 'Bilder');
await b.close();
