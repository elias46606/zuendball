// VAR und eigene Fragen mit zwei echten Leuten: A (Chromium 844) macht auf und hat eigene Fragen, B (WebKit 390×400) kommt per Link.
// A schaltet eigene Fragen in der Kabine dazu und wieder aus. Im Spiel nennt, wer dran ist, eine unbekannte Antwort; der andere tippt „Gilt!“.
// Prüft „per VAR“ und die gespeicherte Antwort unter /api/var. node tools/pruef/var.mjs <ordner> [basis]  (npm run server muss laufen)
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ORDNER = process.argv[2] ?? 'pruef-var';
const BASIS = process.argv[3] ?? 'http://127.0.0.1:8787';
fs.mkdirSync(ORDNER, { recursive: true });
const fehler = [];
const EIGENE = [{ text: 'Lehrer an unserer Schule', antworten: [['Herr Schmitt', 'Schmitt'], ['Frau Özdemir', 'Özdemir'], ['Herr Wagner']] },
  { text: 'Wer war schon mal mit auf Tour?', antworten: [['Jonas'], ['Malte'], ['Lea'], ['Tim', 'Timmi']] }];
async function neu(typ, name, hoehe) {
  const b = await (typ === 'webkit' ? webkit : chromium).launch(typ === 'chromium' ? { args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] } : {});
  const c = await b.newContext({ viewport: { width: 390, height: hoehe }, deviceScaleFactor: 2, hasTouch: true });
  const p = await c.newPage();
  p.on('pageerror', (e) => fehler.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error' && !/interactive-widget/.test(m.text())) fehler.push(`${name} console: ${m.text()}`); });
  return { b, p, name };
}
const foto = (s, n) => s.p.screenshot({ path: `${ORDNER}/${s.name}-${n}.png` });
const A = await neu('chromium', 'A', 844), B = await neu('webkit', 'B', 400);
await A.p.addInitScript((e) => { localStorage.setItem('zb-name', 'Eli'); localStorage.setItem('zb-eigene', JSON.stringify(e)); }, EIGENE);
await A.p.goto(BASIS + '/');
await A.p.click('[data-freunde]');
await A.p.waitForSelector('.kabine:not([hidden])');
const code = (await A.p.textContent('.k-code')).trim();
await B.p.goto(`${BASIS}/r/${code}`);
await B.p.fill('#spitzname', 'Mats');
await B.p.click('.kabine-rein');
await B.p.waitForSelector('.kabine:not([hidden])');
await B.p.click('.k-bereit');
await A.p.waitForSelector('.k-eigene [data-modus="mix"]');
await A.p.click('.k-eigene [data-modus="mix"]');
await B.p.waitForFunction(() => /eigenen Fragen/.test(document.querySelector('.k-eigene')?.textContent ?? ''));
await foto(A, '1-kabine-eigene');
await foto(B, '1-kabine-eigene');
const kabineB = await B.p.textContent('.k-eigene');
await A.p.click('.k-eigene [data-modus="aus"]');
await B.p.waitForFunction(() => document.querySelector('.k-eigene')?.hidden === true);
await A.p.click('.anpfiff');
const alle = [A, B];
const dran = (s) => s.p.evaluate(() => { const z = window.zb; return z.laeuft && z.dran === z.ich; });
const ergebnisse = [];
const bis = Date.now() + 4 * 60_000;
while (ergebnisse.length < 2 && Date.now() < bis) {
  for (const s of alle) {
    if (ergebnisse.some((e) => e.wer === s.name) || !(await dran(s))) continue;
    const anderer = s === A ? B : A;
    await s.p.fill('.eingabe input', s.name === 'A' ? 'Xqvbrz Plunkt' : 'Qwomp Strelitz');
    await s.p.press('.eingabe input', 'Enter');
    const da = await anderer.p.waitForSelector('.var-karte:not([hidden]) .gilt', { timeout: 4000 }).catch(() => null);
    if (!da) { await s.p.waitForTimeout(300); continue; }
    await foto(s, `2-var-eigene-antwort-${s.name}`);
    await foto(anderer, `2-var-abstimmen-${s.name}`);
    await anderer.p.click('.var-karte .gilt');
    await s.p.waitForTimeout(700);
    await foto(s, `3-nach-var-${s.name}`);
    await foto(anderer, `3-nach-var-${s.name}`);
    ergebnisse.push({ wer: s.name, meldung: await s.p.textContent('.meldung').catch(() => '') });
    await s.p.fill('.eingabe input', '');
    break;
  }
  await A.p.waitForTimeout(400);
}
await A.p.waitForTimeout(1500);
const liste = await (await fetch(BASIS + '/api/var')).json();
console.log(JSON.stringify({ code, kabineB, ergebnisse, varListe: liste.slice(0, 3), fehler }, null, 1));
await A.b.close(); await B.b.close();
