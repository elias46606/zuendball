// Spiel auf iPad-Maßen mit offener Bildschirmtastatur (sichtbare Höhe klein, Breite groß).
// Aufruf: node tools/pruef/ipad.mjs <ordner> [chromium|webkit]   (Dev-Server muss laufen). Meldet, was aus dem Bild ragt.
import { chromium, webkit } from 'playwright';
import fs from 'node:fs';
const ziel = process.argv[2] || 'pruef-ipad'; const typ = process.argv[3] || 'webkit';
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
const id = process.env.FRAGE || 'knvb-pokal-sieger';
fs.mkdirSync(ziel, { recursive: true });
const b = await (typ === 'webkit' ? webkit : chromium).launch();
const fehler = [];
// quer mit Tastatur (iPad Pro 11, iPad 10. Gen., iPad mini), hochkant mit Tastatur, quer ohne
const masse = (process.env.MASSE || '1194x300,1180x330,1133x290,834x760,1180x740').split(',').map((m) => m.split('x').map(Number));
for (const [W, H] of masse) {
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: false });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => fehler.push(`${W}x${H} ${e.message}`));
  await page.goto(`${basis}/?frage=${id}`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.name-blatt');
  await page.fill('[data-name-feld]', 'Elias'); await page.locator('.name-blatt button').first().click();
  await page.locator('[data-ueben]:visible').first().click();
  await page.waitForFunction(() => window.zb?.laeuft, null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  await page.fill('#antwort', 'Ajax', { timeout: 3000 }).catch(() => {});
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ziel}/${typ}-${W}x${H}.png` });
  const r = await page.evaluate(() => {
    const h = window.visualViewport?.height ?? innerHeight;
    const teile = ['.frage', '.frage-text', '#antwort', '.vorschlaege button', 'form button', '.raus-knopf'];
    return { h, liste: teile.map((s) => { const e = document.querySelector(s); if (!e || !e.offsetParent) return { s, fehlt: true }; const r = e.getBoundingClientRect(); return { s, oben: Math.round(r.top), unten: Math.round(r.bottom) }; }) };
  });
  for (const t of r.liste) if (!t.fehlt && (t.oben < 0 || t.unten > r.h)) fehler.push(`${W}x${H}: ${t.s} ${t.oben}–${t.unten} (sichtbar ${r.h})`);
  console.log(`${W}x${H}`, JSON.stringify(r.liste));
  await ctx.close();
}
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'keine Fehler');
await b.close();
