// Spielt eine Übungsrunde automatisch und macht Bildschirmfotos. Aufruf: node tools/pruef/spiel.mjs chromium|webkit 844|400 [sekunden] [ordner]
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const typ = process.argv[2] || 'chromium';
const H = Number(process.argv[3] || 844);
const dauer = Number(process.argv[4] || 50) * 1000;
const out = process.argv[5] || 'pruef-bilder';
fs.mkdirSync(out, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch(typ === 'webkit' ? {} : { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 390, height: H }, deviceScaleFactor: 1, hasTouch: true });
const fehler = [];
p.on('pageerror', (e) => fehler.push('PAGEERR ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') fehler.push(m.type() + ' ' + m.text()); });
await p.goto(process.env.URL || 'http://127.0.0.1:5173/');
await p.waitForTimeout(2500);
let n = 0;
const shot = async (t) => p.screenshot({ path: `${out}/${typ}-${H}-${String(n++).padStart(2, '0')}-${t}.png` });
await shot('start');
await p.fill('#spitzname', 'Elias');
await p.click('.bereit');
const versuche = ['Ballack', 'Müller', 'Schweinstaiga', 'Durm', 'Götze', 'Lahm', 'Hummels', 'Boateng', 'Özil', 'Klose', 'Kroos', 'Khedira', 'Podolski', 'Mertesacker', 'Bayern', 'Schalke', 'Borussia', 'Eintracht', 'Karlsruhe', 'Nürnberg'];
let i = 0, letzt = 0;
const t0 = Date.now();
while (Date.now() - t0 < dauer) {
  const z = await p.evaluate(() => ({ dran: window.zb.dran, laeuft: window.zb.laeuft, ich: window.zb.ich }));
  if (!z.laeuft && Date.now() - t0 > 3000) { await p.waitForTimeout(800); await shot('ende'); break; }
  if (z.dran && z.dran === z.ich) {
    await p.waitForTimeout(500);
    await p.fill('#antwort', versuche[i++ % versuche.length]);
    await p.waitForTimeout(200);
    await shot('ich-tippe');
    await p.press('#antwort', 'Enter');
    await p.waitForTimeout(150);
    await shot('nach-schuss');
    await p.waitForTimeout(500);
    const knopf = await p.$('.vorschlaege button');
    if (knopf && Math.random() < 0.7) { await knopf.click(); await p.waitForTimeout(300); await shot('wahl'); }
  } else {
    await p.waitForTimeout(250);
    const kt = await p.evaluate(() => document.querySelector('.knall-text').classList.contains('an'));
    if (kt && Date.now() - letzt > 900) { letzt = Date.now(); await shot('knall'); }
    else if (!process.env.NUR_KNALL && Date.now() - letzt > 1400) { letzt = Date.now(); await shot('lauf'); }
  }
}
await shot('schluss');
console.log(fehler.slice(0, 20).join('\n') || 'keine Fehler');
await b.close();
