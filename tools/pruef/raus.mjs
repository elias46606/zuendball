// Knopf „zurück ins Hauptmenü“ im Spiel: Übung starten, einmal tippen (fragt „Raus?“), warten (klappt zurück),
// Hinweis: In Playwright-WebKit löst tap() bei Knöpfen mit pointerdown-preventDefault (auch „Ton an“) keinen Klick aus, darum click().
// zweimal tippen → Hauptmenü, danach wieder üben. Bei 844 und 400 (Tastatur). Aufruf: node tools/pruef/raus.mjs <ordner> [chromium|webkit]
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ziel = process.argv[2] || 'pruef-raus'; const typ = process.argv[3] || 'chromium';
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
fs.mkdirSync(ziel, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch();
const fehler = [];
for (const H of [844, 400]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: H }, deviceScaleFactor: 2, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push(H + ' ' + e.message));
  await page.goto(`${basis}/?frage=cl-2627-ligaphase`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.name-blatt');
  await page.fill('[data-name-feld]', 'Elias'); await page.locator('.name-blatt button').first().click();
  await page.locator('[data-ueben]:visible').first().click();
  await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 });
  await page.waitForTimeout(1500);
  const k = page.locator('.raus-knopf');
  await page.screenshot({ path: `${ziel}/${typ}-${H}-1-spiel.png` });
  await k.click();
  const fokus = await page.evaluate(() => document.activeElement?.id);
  if (fokus !== 'antwort') fehler.push(`${H}: Eingabefeld hat nach dem ersten Tipp den Fokus verloren (${fokus})`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${ziel}/${typ}-${H}-2-raus-fragen.png` });
  if (!(await k.evaluate((e) => e.classList.contains('sicher')))) fehler.push(H + ': fragt nicht nach');
  await page.waitForTimeout(3300);
  if (await k.evaluate((e) => e.classList.contains('sicher'))) fehler.push(H + ': klappt nicht zurück');
  if (!(await page.evaluate(() => window.zb.laeuft))) fehler.push(H + ': Spiel lief nach einem Tipp nicht weiter');
  await k.click(); await page.waitForTimeout(400); await k.click();
  await page.waitForTimeout(800);
  const menue = await page.evaluate(() => { const m = document.querySelector('.menue-wurzel'); return !!m && getComputedStyle(m).display !== 'none' && !m.hidden && !!document.querySelector('[data-ueben]')?.offsetParent; });
  if (!menue) fehler.push(H + ': Hauptmenü nicht sichtbar');
  if (await page.evaluate(() => window.zb.laeuft)) fehler.push(H + ': Spiel läuft noch');
  await page.screenshot({ path: `${ziel}/${typ}-${H}-3-menue.png` });
  // Nochmal üben: geht wieder los
  await page.locator('[data-ueben]:visible').first().click();
  await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 }).catch(() => fehler.push(H + ': zweites Üben startet nicht'));
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${ziel}/${typ}-${H}-4-wieder.png` });
  await ctx.close();
}
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler');
await b.close();
