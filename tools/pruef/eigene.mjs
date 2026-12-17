// Eigene Fragen: Menü-Seite anlegen, ändern, damit üben. Bilder bei voller Höhe und mit Tastatur (HOEHE=400).
// node tools/pruef/eigene.mjs <ordner> [chromium|webkit]   (Dev-Server muss laufen)
import { chromium, webkit } from 'playwright';
import { mkdirSync } from 'node:fs';
const [ordner = 'pruef-eigene', typ = 'chromium'] = process.argv.slice(2);
const BASIS = process.env.URL || 'http://127.0.0.1:5173';
const H = Number(process.env.HOEHE || 844);
mkdirSync(ordner, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch();
const p = await b.newPage({ viewport: { width: 390, height: H }, deviceScaleFactor: 2 });
const fehler = [];
p.on('pageerror', (e) => fehler.push(e.message));
p.on('console', (m) => { if (m.type() === 'error' && !/api|502|Failed to load/.test(m.text())) fehler.push(m.text()); });
await p.addInitScript(() => { localStorage.setItem('zb-name', 'Eli'); });
await p.goto(BASIS + '/');
const bild = (n) => p.screenshot({ path: `${ordner}/${typ}-${H}-${n}.png` });
await p.click('[data-geh="eigene"]');
await p.waitForSelector('.s-eigene');
await bild('1-leer');
await p.click('[data-eigene-neu]');
await p.fill('[data-e-text]', 'Lehrer an unserer Schule');
await p.fill('[data-e-antw]', 'Herr Schmitt\nFrau Özdemir / Özdemir');
await bild('2-form-zuwenig');
await p.click('.e-speichern');
const stand = await p.textContent('[data-e-stand]');
await p.fill('[data-e-antw]', 'Herr Schmitt / Schmitt\nFrau Özdemir / Özdemir\nHerr Wagner / Wagner\nFrau Yilmaz / Yilmaz\nHerr Becker / Becker');
await bild('3-form');
await p.click('.e-speichern');
await p.waitForSelector('.eigene-liste');
await p.click('[data-eigene-neu]');
await p.fill('[data-e-text]', 'Wer war schon mal mit auf Tour?');
await p.fill('[data-e-antw]', 'Jonas\nMalte\nLea\nTim / Timmi');
await p.click('.e-speichern');
await p.waitForSelector('.eigene-liste li:nth-child(2)');
await bild('4-liste');
// ändern und zurück ohne Speichern
await p.click('[data-eigene-auf="1"]');
await p.click('[data-zurueck]');
const zahl = await p.locator('.eigene-liste li').count();
// üben
await p.click('[data-eigene-ueben]');
await p.waitForFunction(() => document.querySelector('.stufe')?.textContent === 'Eigene Frage', null, { timeout: 15000 });
await p.waitForTimeout(800);
const frage = await p.textContent('.frage-text');
await bild('5-spiel');
// Tippen: keine Vorschläge bei eigenen Fragen
await p.click('.weiter-tippen').catch(() => {});
await p.focus('.eingabe input');
await p.keyboard.type('Schmi');
await p.waitForTimeout(300);
const vorschlaege = await p.locator('.vorschlaege button').count();
await bild('6-tippen');
console.log(JSON.stringify({ stand, zahl, frage, vorschlaege, fehler }, null, 1));
await b.close();
