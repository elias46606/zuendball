// Zehn Leute auf dem Platz (du + 9 Bots), Bilder bei 390×844 und 390×400. node tools/pruef/zehn.mjs <ordner> [basis]
import { chromium } from 'playwright';
import fs from 'node:fs';
const ORDNER = process.argv[2] ?? 'pruef-zehn', BASIS = process.argv[3] ?? 'http://127.0.0.1:8787';
fs.mkdirSync(ORDNER, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const fehler = [];
for (const h of [844, 400]) {
  const p = await (await b.newContext({ viewport: { width: 390, height: h }, deviceScaleFactor: 1, hasTouch: true })).newPage();
  p.on('pageerror', (e) => fehler.push(e.message));
  await p.goto(BASIS + '/');
  await p.waitForSelector('.online-wahl:not([hidden])');
  await p.fill('#spitzname', 'Eli');
  await p.click('.aufmachen');
  await p.waitForSelector('.kabine:not([hidden])');
  for (let i = 0; i < 9; i++) { await p.click('.bot-dazu'); await p.waitForTimeout(120); }
  await p.waitForTimeout(300);
  await p.screenshot({ path: `${ORDNER}/${h}-kabine.png` });
  await p.click('.anpfiff');
  for (let i = 0; i < 6; i++) { await p.waitForTimeout(2500); await p.screenshot({ path: `${ORDNER}/${h}-spiel-${i}.png` }); }
}
console.log(fehler.length ? 'FEHLER ' + fehler.join('\n') : 'keine Fehler');
await b.close();
