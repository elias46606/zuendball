// Mehrspieler-Test im Browser: A macht auf (Chromium), B kommt per Link (WebKit), C per Code (Chromium, 390×400 = Tastatur offen).
// Ein Bot dazu, Anpfiff, alle spielen; B lädt mitten im Spiel neu und kommt zurück. Bilder nach <ordner>.
// node tools/pruef/mehr.mjs <ordner> [basis-url]
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ORDNER = process.argv[2] ?? 'pruef-mehr';
const BASIS = process.argv[3] ?? 'http://127.0.0.1:8787';
fs.mkdirSync(ORDNER, { recursive: true });
const RATEN = ['Müller', 'Neuer', 'Lahm', 'Klose', 'Kroos', 'Özil', 'Götze', 'Hummels', 'Boateng', 'Schweinsteiger', 'Khedira', 'Schürrle', 'Mertesacker', 'Höwedes',
  'Brasilien', 'Frankreich', 'Argentinien', 'Japan', 'Spanien', 'Marokko', 'Kroatien', 'Ghana', 'Senegal', 'Bayern', 'Dortmund', 'Schalke', 'Nürnberg', 'Hamburg', 'Stuttgart', 'Bremen',
  'Gerd Müller', 'Lewandowski', 'Klaus Fischer', 'Kane', 'Messi', 'Ronaldo', 'Zidane', 'Beckenbauer', 'Matthäus', 'Sammer', 'Modrić', 'Benzema', 'Platini', 'Cruyff'];
const fehler = [];
let bild = 0;
const foto = async (p, name) => { await p.screenshot({ path: `${ORDNER}/${String(bild++).padStart(2, '0')}-${name}.png` }); };
async function neu(typ, name, hoehe) {
  const b = await (typ === 'webkit' ? webkit : chromium).launch(typ === 'chromium' ? { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const c = await b.newContext({ viewport: { width: 390, height: hoehe }, deviceScaleFactor: 1, hasTouch: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => fehler.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/interactive-widget/.test(m.text())) fehler.push(`${name} console: ${m.text()}`); });
  return { b, p, name, i: Math.floor(Math.random() * RATEN.length) };
}
const A = await neu('chromium', 'A', 844), B = await neu('webkit', 'B', 844), C = await neu('chromium', 'C', 400);
// A hat schon einen Namen und baut sich im Spind eine eigene Figur (Locken, Nummer 23); die soll bei B und C ankommen
await A.p.addInitScript(() => { if (!localStorage.getItem('zb-name')) localStorage.setItem('zb-name', 'Eli'); });
await A.p.goto(BASIS + '/');
await A.p.waitForSelector('[data-freunde]');
await A.p.click('[data-geh="spind"]');
await A.p.click('[data-setze="haar"][data-wert="locken"]');
await A.p.click('[data-reiter="Nummer"]');
await A.p.click('[data-setze="nummer"][data-wert="23"]');
await A.p.click('[data-geh="start"]');
await foto(A.p, 'A-start');
await A.p.click('[data-freunde]');
await A.p.waitForSelector('.kabine:not([hidden])');
const code = await A.p.textContent('.k-code');
console.log('Code', code);
await B.p.goto(`${BASIS}/r/${code}`);
await B.p.waitForSelector('.kabine-rein:not([hidden])');
await foto(B.p, 'B-einladung');
await B.p.fill('#spitzname', 'Mats');
await B.p.click('.kabine-rein');
await B.p.waitForSelector('.kabine:not([hidden])');
await B.p.click('.k-bereit');
await C.p.addInitScript(() => { if (!localStorage.getItem('zb-name')) localStorage.setItem('zb-name', 'Jo'); });
await C.p.goto(BASIS + '/');
await C.p.waitForSelector('[data-freunde]');
await C.p.fill('[data-code]', code.toLowerCase());
await C.p.click('[data-rein]');
await C.p.waitForSelector('.kabine:not([hidden])');
await C.p.click('.k-bereit');
await A.p.click('.bot-dazu');
await A.p.waitForTimeout(500);
await foto(A.p, 'A-kabine');
await foto(B.p, 'B-kabine');
await foto(C.p, 'C-kabine-tastatur');
await A.p.click('.anpfiff');
const alle = [A, B, C];
let neugeladen = false, fotos = { A: 0, B: 0, C: 0 };
const bis = Date.now() + 9 * 60_000;
const start = Date.now();
while (Date.now() < bis) {
  let fertig = 0;
  for (const s of alle) {
    const st = await s.p.evaluate(() => ({ dran: window.zb?.dran, ich: window.zb?.ich, laeuft: window.zb?.laeuft, ende: !document.querySelector('.ende').hidden, start: !document.querySelector('.start').hidden, bank: document.querySelector('#app').classList.contains('auf-bank') }));
    if (st.ende) { fertig++; continue; }
    if (st.start && s === B && neugeladen) {
      await foto(B.p, 'B-nach-neuladen');
      await B.p.click('.kabine-rein');
      continue;
    }
    // Wer beim Knall rausfliegt, hält den Ball noch bis zur nächsten Runde, sitzt aber schon auf der Bank
    if (st.laeuft && !st.bank && st.dran && st.dran === st.ich) {
      if (fotos[s.name] < 3) { await foto(s.p, `${s.name}-dran`); fotos[s.name]++; }
      if (!(await s.p.isVisible('#antwort'))) continue; // Knall kam zwischen Abfrage und Tippen
      const text = RATEN[s.i++ % RATEN.length];
      await s.p.fill('#antwort', text, { timeout: 3000 }).catch(() => {});
      await s.p.press('#antwort', 'Enter', { timeout: 3000 }).catch(() => {});
      await s.p.waitForTimeout(350);
    }
  }
  if (fertig === alle.length) break;
  if (!neugeladen && Date.now() - start > 25_000) {
    neugeladen = true;
    console.log('B lädt neu');
    await foto(A.p, 'A-vor-neuladen-B');
    await B.p.reload();
    await A.p.waitForTimeout(600);
    await foto(A.p, 'A-B-ist-weg');
  }
  await A.p.waitForTimeout(250);
}
for (const s of alle) await foto(s.p, `${s.name}-ende`);
const tab = await A.p.textContent('.tabelle');
console.log('Ende-Tabelle A:', tab?.replace(/\s+/g, ' '));
await A.p.click('.nochmal');
await A.p.waitForTimeout(800);
await foto(A.p, 'A-zurueck-kabine');
console.log('B auf Platz nach Neuladen:', await B.p.evaluate(() => window.zb.ich), '| A sieht Leute:', (await A.p.textContent('.k-leute'))?.replace(/\s+/g, ' '));
// Spielerpass: wer bis zum Ende dabei war, hat +50 (plus 10 je Steilpass)
for (const s of alle) {
  const pk = await s.p.evaluate(() => JSON.parse(localStorage.getItem('zb-profil') || '{}').punkte ?? 0);
  console.log(`${s.name} Pass-Punkte: ${pk}`);
  if (pk < 50) fehler.push(`${s.name}: Spiel zu Ende gab keine Pass-Punkte (${pk})`);
}
console.log(fehler.length ? 'FEHLER:\n' + fehler.join('\n') : 'keine Fehler');
for (const s of alle) await s.b.close();
