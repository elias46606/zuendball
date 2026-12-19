// Startbild fürs KI-Video: unser Lederball (nerv 1, volle Lunte) groß auf dem Look-A-Platz, 1080×1920.
// Aufruf: node tools/tiktok-start.mjs <datei.png>  (Dev-Server muss laufen)
import { chromium } from 'playwright';
const ziel = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:5173/lab-ball.html');
await p.evaluate(async () => {
  const { ballSVG } = await import('/src/art/ball.ts');
  const svg = ballSVG({ nerv: 1, stil: 'kreis', lunte: 1, blick: 0.2, blickY: -0.3 });
  document.body.innerHTML = `<div style="position:fixed;inset:0;background:url(/bg/a.jpg) center/cover"></div>
    <img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}" style="position:fixed;left:58%;top:54%;width:300px;transform:translate(-50%,-50%);filter:drop-shadow(0 18px 10px rgba(0,0,0,.35))">`;
  document.body.style.margin = '0';
});
await p.waitForTimeout(800);
await p.screenshot({ path: ziel });
await b.close();
