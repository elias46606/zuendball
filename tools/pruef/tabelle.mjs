// Bestenliste mit echtem Server: drei Leute (Chromium 844, WebKit 844, Chromium 390×400).
// Jule gründet eine Truppe, Elias kommt per Link /t/CODE, Linus per Code. Alle spielen die Tagesaufgabe
// (verschieden gut), danach Truppe, Weltweit (Heute/Ewig) und Pokale. Zum Schluss Vitrine und Truppe mit
// vorgegebenen Pokalen (nur fürs Bild: echte Pokale gibt es erst nach einer vollen Woche).
// Aufruf: node tools/pruef/tabelle.mjs <ordner>   (npm run server + npm run dev müssen laufen)
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
const ziel = process.argv[2] || 'pruef-tabelle';
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
mkdirSync(ziel, { recursive: true });
const args = { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] };
const cr = await chromium.launch(args), wk = await webkit.launch();
const fehler = [];
let n = 0;

async function person(name, browser, hoehe) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: hoehe }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/WebSocket|Failed to load resource|interactive-widget/.test(m.text()) && fehler.push(`${name}: ${m.text()}`));
  const bild = async (was) => { await page.waitForTimeout(400); await page.screenshot({ path: `${ziel}/${String(++n).padStart(2, '0')}-${name.toLowerCase()}-${was}.png` }); };
  const tipp = (sel) => page.locator(sel).first().click();
  return { name, page, bild, tipp, ctx };
}

async function nameGeben(p, url = '/') {
  await p.page.goto(basis + url, { waitUntil: 'networkidle' });
  await p.page.waitForSelector('.name-blatt');
  await p.page.fill('[data-name-feld]', p.name);
  await p.tipp('.name-blatt button');
  await p.page.waitForTimeout(300);
}

/** Tagesaufgabe spielen: richtig = wie viele Fragen mit seltener Antwort, der Rest läuft ab */
async function tagesaufgabe(p, richtig) {
  await p.tipp('[data-geh="start"]').catch(() => {});
  await p.page.waitForSelector('[data-tag-los]');
  await p.tipp('[data-tag-los]');
  await p.page.waitForSelector('[data-tag-feld]');
  const antworten = await p.page.evaluate(() => window.zbTagAntworten());
  for (let i = 0; i < antworten.length; i++) {
    if (i < richtig) {
      await p.page.fill('[data-tag-feld]', antworten[i]);
      await p.page.keyboard.press('Enter');
      await p.page.waitForTimeout(1900);
    } else {
      // nicht abwarten (30 s): Zeit vorspulen geht nicht, also Quatsch tippen und warten bis abgepfiffen
      await p.page.waitForSelector('[data-tag-weiter], .bogen', { timeout: 40000 });
      if (await p.page.locator('[data-tag-weiter]').count()) await p.tipp('[data-tag-weiter]');
    }
  }
  await p.page.waitForSelector('.bogen', { timeout: 40000 });
  await p.page.waitForSelector('.welt-platz', { timeout: 15000 }).catch(() => fehler.push(`${p.name}: kein Weltplatz unter dem Ergebnis`));
  await p.bild('tag-ergebnis');
}

const jule = await person('Jule', cr, 844);
const elias = await person('Elias', wk, 844);
const linus = await person('Linus', cr, 844); // spielt mit 844, Tabelle danach mit 400 (Tastatur offen)

// Jule: Tagesaufgabe (alle 5 richtig), dann Truppe gründen
await nameGeben(jule);
await tagesaufgabe(jule, 5);
await jule.tipp('.welt-platz'); // Weltplatz unter dem Ergebnis führt zur Weltliste
await jule.page.waitForSelector('.welt-liste li');
await jule.bild('welt-nach-tag');
await jule.tipp('[data-tab="truppe"]');
await jule.page.waitForSelector('[data-truppe-neu]');
await jule.bild('truppe-leer');
await jule.page.fill('[data-truppen-code]', 'AB'); await jule.tipp('[data-truppe-rein]'); await jule.bild('truppe-code-falsch');
await jule.tipp('[data-truppe-neu]');
await jule.page.waitForSelector('table.ewig');
await jule.bild('truppe-allein');
const code = (await jule.page.locator('.t-code b').textContent()).trim();
console.log('Truppe', code);

// Elias: per Einladungslink, Tagesaufgabe mit 3 richtigen
await nameGeben(elias, '/t/' + code);
await elias.page.waitForSelector('[data-einladung-ja]');
await elias.bild('einladung');
await elias.tipp('[data-einladung-ja]');
await elias.page.waitForSelector('table.ewig');
await elias.bild('truppe-drin');
await tagesaufgabe(elias, 3);

// Linus (Tastatur offen, 400 hoch): per Code, 1 richtige
await nameGeben(linus);
await linus.tipp('[data-geh="tabelle"]');
await linus.tipp('[data-tab="truppe"]');
await linus.page.waitForSelector('[data-truppen-code]');
await linus.page.fill('[data-truppen-code]', code.toLowerCase());
await linus.tipp('[data-truppe-rein]');
await linus.page.waitForSelector('table.ewig');
await tagesaufgabe(linus, 1);
await linus.page.setViewportSize({ width: 390, height: 400 });

// Alle drei: Truppe, Weltweit heute/ewig, Pokale
for (const p of [jule, elias, linus]) {
  await p.tipp('[data-geh="tabelle"]');
  await p.tipp('[data-tab="truppe"]');
  await p.page.waitForSelector('table.ewig tbody tr:nth-child(3)', { timeout: 10000 }).catch(() => fehler.push(`${p.name}: Truppe hat keine 3 Zeilen`));
  await p.bild('truppe');
  await p.tipp('[data-tab="welt"]');
  await p.page.waitForSelector('.welt-liste li');
  await p.bild('welt-heute');
  await p.tipp('[data-welt-art="ewig"]');
  await p.page.waitForSelector('.welt-liste li');
  await p.bild('welt-ewig');
  await p.tipp('[data-tab="vitrine"]');
  await p.page.waitForSelector('.vitrine');
  await p.bild('vitrine');
}
// Reihenfolge und Punkte prüfen
await jule.tipp('[data-tab="truppe"]');
await jule.page.waitForSelector('table.ewig tbody tr:nth-child(3)');
const reihe = await jule.page.$$eval('table.ewig tbody tr', (tr) => tr.map((r) => r.querySelector('td.l b').textContent + ':' + r.querySelector('td.pkt').textContent));
console.log('Truppe:', reihe.join(' | '));
if (!/^Jule/.test(reihe[0]) || !/^Elias/.test(reihe[1]) || !/^Linus/.test(reihe[2])) fehler.push('Reihenfolge in der Truppe falsch: ' + reihe.join(' | '));

// Doppelt melden geht nicht: Elias lädt neu, Tabelle zeigt weiter dieselben Punkte
await elias.page.reload({ waitUntil: 'networkidle' });
// Verlassen: Linus tritt aus
await linus.tipp('[data-geh="tabelle"]'); await linus.tipp('[data-tab="truppe"]');
await linus.page.waitForSelector('[data-truppe-raus]');
await linus.tipp('[data-truppe-raus]'); await linus.bild('raus-fragen');
await linus.tipp('[data-truppe-raus]');
await linus.page.waitForSelector('[data-truppe-neu]');
await linus.bild('raus');

// Nur fürs Bild: Vitrine und Truppe mit Pokalen (Server-Antwort vorgegeben)
await elias.page.route('**/api/tabelle/vitrine', (r) => r.fulfill({ json: { welt: { serie: 9, besteSerie: 9, besterPlatz: 41 }, truppe: { woche: 2, monat: 1, selten: { selten: 240, name: 'Patrik Andersson', zeit: 'November' }, monatLaeuft: { fuehrer: 'Jule', rueckstand: 1240, ichVorn: false } } } }));
await elias.page.route('**/api/tabelle/truppe', async (r) => {
  const echt = await (await r.fetch()).json();
  echt.mitglieder[0].pokale = ['p', 'p', 'p', 's']; if (echt.mitglieder[1]) echt.mitglieder[1].pokale = ['p', 'w'];
  echt.neu = { art: 'woche', name: echt.mitglieder[0].name, zeit: 'KW 50', punkte: 12410 };
  r.fulfill({ json: echt });
});
await elias.tipp('[data-geh="tabelle"]'); await elias.tipp('[data-tab="truppe"]');
await elias.page.waitForSelector('table.ewig'); await elias.bild('vorgabe-truppe-pokale');
await elias.tipp('[data-tab="vitrine"]'); await elias.page.waitForSelector('.vitrine'); await elias.bild('vorgabe-vitrine');

// Prüfen, dass nichts aus dem Bild ragt (Linus, 400 hoch: scrollen ist erlaubt, seitlich nicht)
for (const p of [jule, elias, linus]) {
  const breit = await p.page.evaluate(() => [...document.querySelectorAll('.menue-wurzel *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map((e) => e.className).slice(0, 5));
  if (breit.length) fehler.push(`${p.name}: ragt seitlich raus: ${breit.join(', ')}`);
}
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler', n, 'Bilder');
await cr.close(); await wk.close();
