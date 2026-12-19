// Rendert einen Kurzfilm Bild für Bild (30 fps, 1080×1920) mit Spielton.
// Aufruf: node tools/tiktok/film.mjs <szene> <ziel.mp4> [nur Bilder bei t1,t2,… als PNG nach <ziel>-t.png]
// Braucht den Vite-Dev-Server auf 127.0.0.1:5173.
import { chromium } from 'playwright';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [szene, ziel, nur] = process.argv.slice(2);
const FPS = 30;
const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 })).newPage();
const fehler = [];
p.on('pageerror', (e) => fehler.push(String(e)));
await p.goto(`http://127.0.0.1:5173/tools/tiktok/film.html?szene=${szene}`);
await p.waitForFunction(() => window.fertig, null, { timeout: 30000 });
if (nur) {
  for (const t of nur.split(',').map(Number)) {
    await p.evaluate((t) => window.zeige(t), t);
    await p.evaluate(() => window.zeige(window._t ?? 0).then(() => 0)).catch(() => {});
    await p.evaluate((t) => window.zeige(t), t);
    await p.screenshot({ path: `${ziel}-${t}.png` });
  }
} else if (!process.env.NUR_TON) {
  const dir = mkdtempSync(join(process.env.TMPDIR || tmpdir(), 'film-'));
  const dauer = await p.evaluate(() => window.dauer);
  const n = Math.round(dauer * FPS);
  for (let i = 0; i < n; i++) {
    await p.evaluate((t) => window.zeige(t), i / FPS);
    await p.evaluate((t) => window.zeige(t), i / FPS); // zweimal: neu geladene Bilder sind dann sicher dekodiert
    await p.screenshot({ path: join(dir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 93 });
  }
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.jpg'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-preset', 'medium', ziel + '.bild.mp4']);
  rmSync(dir, { recursive: true });
}
if (!nur) {
  // Ton: offline gerendert, auf Spitze −1 dB gebracht (ohne Lautheits-Kompressor, damit der Knall knallt), dann mit dem Bild zusammen
  const wav = ziel + '.ton.wav';
  writeFileSync(wav, Buffer.from(await p.evaluate(() => window.ton()), 'base64'));
  const mess = spawnSync('ffmpeg', ['-hide_banner', '-i', wav, '-af', 'volumedetect', '-f', 'null', '-'], { encoding: 'utf8' }).stderr;
  const spitze = Number((/max_volume: (-?[\d.]+) dB/.exec(String(mess)) ?? [])[1] ?? 0);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', ziel + '.bild.mp4', '-i', wav, '-map', '0:v', '-map', '1:a', '-c:v', 'copy',
    '-af', `volume=${(-1 - spitze).toFixed(1)}dB`, '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', ziel]);
  rmSync(wav);
}
await b.close();
console.log(fehler.length ? 'Fehler: ' + fehler.join(' | ') : 'ok ' + ziel);
