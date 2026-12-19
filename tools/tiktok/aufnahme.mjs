// Nimmt ein TikTok-Video auf: Vorspann (Frage), echte Übungsrunde mit Bots, Abspann. 1080×1920, 30 fps, ohne Ton.
// Nur Chromium (Bilder per CDP-Screencast; Playwrights eigene Videoaufnahme ignoriert die Pixeldichte).
// Aufruf: node tools/tiktok/aufnahme.mjs <frage-id> <ziel.mp4> "<Name1,Name2,…>" ["Zeile oben"]   (Dev-Server muss laufen)
// Der Spielteil läuft mit TEMPO (Standard 1,25) schneller als echt, damit es knapp bleibt.
// Die Namen tippt „ich“ der Reihe nach, wenn ich dran bin (Buchstabe für Buchstabe, wie ein Mensch).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [id, ziel, namenText, zeile] = process.argv.slice(2);
const namen = namenText.split(',');
const basis = process.env.BASIS || 'http://127.0.0.1:5173';
const fragen = JSON.parse(fs.readFileSync(new URL('../../data/fragen.json', import.meta.url)));
const frage = fragen.find((f) => f.id === id);
if (!frage) throw new Error('Frage fehlt: ' + id);
const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'tiktok-'));
const b = await chromium.launch();
const neu = async () => b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, hasTouch: true });

// Bilder direkt vom Browser (CDP-Screencast) in voller Pixeldichte; ein Bild je Änderung mit Zeitstempel.
async function filmen(ctx, p) {
  const cdp = await ctx.newCDPSession(p); const bilder = [];
  cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
    bilder.push({ t: metadata.timestamp, data }); await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1080, maxHeight: 1920, everyNthFrame: 1 });
  return {
    jetzt: () => Date.now() / 1000,
    // Ausschnitt [von, bis] (Sekunden, Uhrzeit) als mp4 schreiben
    async schneiden(name, von, bis, tempo = 1) {
      await cdp.send('Page.stopScreencast').catch(() => {});
      const ord = path.join(tmp, name); fs.mkdirSync(ord, { recursive: true });
      const nimm = bilder.filter((x, k) => x.t <= bis && (bilder[k + 1]?.t ?? Infinity) >= von);
      const zeilen = [];
      nimm.forEach((x, k) => {
        const f = path.join(ord, `${String(k).padStart(5, '0')}.jpg`); fs.writeFileSync(f, Buffer.from(x.data, 'base64'));
        const a = Math.max(x.t, von), e = Math.min(nimm[k + 1]?.t ?? bis, bis);
        zeilen.push(`file '${f}'`, `duration ${Math.max(0.001, e - a).toFixed(4)}`);
      });
      zeilen.push(`file '${path.join(ord, String(nimm.length - 1).padStart(5, '0') + '.jpg')}'`);
      fs.writeFileSync(path.join(ord, 'liste.txt'), zeilen.join('\n'));
      const aus = path.join(tmp, name + '.mp4');
      execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(ord, 'liste.txt'),
        '-vf', `setpts=PTS/${tempo},fps=30,scale=1080:1920:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-an', aus]);
      return aus;
    },
  };
}

async function karte(name, url, sekunden) {
  const ctx = await neu(); const p = await ctx.newPage();
  await p.goto('about:blank'); const film = await filmen(ctx, p);
  await p.goto(url); await p.waitForFunction(() => window.fertig);
  const von = film.jetzt();
  await p.waitForTimeout(sekunden * 1000 + 300);
  const aus = await film.schneiden(name, von, von + sekunden);
  await ctx.close(); return aus;
}
const vor = await karte('vor', `${basis}/tools/tiktok/karte.html?art=hook&frage=${encodeURIComponent(frage.text)}${zeile ? '&zeile=' + encodeURIComponent(zeile) : ''}`, 3.2);

// Spiel
const ctx = await neu(); const p = await ctx.newPage(); const fehler = [];
p.on('pageerror', (e) => fehler.push(e.message));
await p.goto(`${basis}/?frage=${id}&runden=1`, { waitUntil: 'networkidle' });
await p.waitForSelector('.name-blatt');
await p.fill('[data-name-feld]', 'Du'); await p.locator('.name-blatt button').first().click();
await p.locator('[data-ueben]').first().click();
const film = await filmen(ctx, p);
await p.waitForFunction(() => window.zb?.laeuft && window.zb.dran, null, { timeout: 30000 });
const spielStart = film.jetzt() - 0.3;
let i = 0;
while (await p.evaluate(() => window.zb.laeuft)) {
  const dran = await p.evaluate(() => window.zb.dran && window.zb.dran === window.zb.ich);
  if (dran && i < namen.length) {
    await p.waitForTimeout(500 + Math.random() * 500);
    const feld = p.locator('#antwort');
    try {
      await feld.pressSequentially(namen[i], { delay: 85 + Math.random() * 40, timeout: 8000 });
      await p.waitForTimeout(250);
      await feld.press('Enter');
    } catch { /* Knall mitten im Tippen: gehört dazu */ }
    i++;
    await p.waitForTimeout(700);
  } else await p.waitForTimeout(120);
}
// Ende zeigen
await p.waitForSelector('.ende:not([hidden])', { timeout: 15000 }).catch(() => fehler.push('kein Ende'));
await p.waitForTimeout(3200);
const spielEnde = film.jetzt();
const spiel = await film.schneiden('spiel', spielStart, spielEnde, Number(process.env.TEMPO || 1.25));
await ctx.close();
const nach = await karte('nach', `${basis}/tools/tiktok/karte.html?art=ende`, 3.5);
await b.close();

const teile = [vor, spiel, nach];
fs.writeFileSync(path.join(tmp, 'liste.txt'), teile.map((t) => `file '${t}'`).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(tmp, 'liste.txt'), '-c', 'copy', '-movflags', '+faststart', ziel]);
console.log(fehler.length ? 'FEHLER: ' + fehler.join(' | ') : 'fertig', ziel, `getippt ${i}/${namen.length}`, `Spiel ${(spielEnde - spielStart).toFixed(1)} s`);
