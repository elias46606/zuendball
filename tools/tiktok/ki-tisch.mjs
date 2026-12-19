// Startbild fürs KI-Video „Bierzelt“: vier unserer Figuren hinter dem Biertisch vorm Vereinsheim, der Ball mit Lunte auf dem Tisch. 1080×1920.
// Aufruf: node tools/tiktok/ki-tisch.mjs <datei.png>  (Dev-Server muss laufen)
import { chromium } from 'playwright';
const ziel = process.argv[2];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
await p.goto('http://127.0.0.1:5173/lab-ball.html');
await p.evaluate(async () => {
  const { ballSVG } = await import('/src/art/ball.ts');
  const { figurSVG } = await import('/src/art/figure.ts');
  const { tischSVG } = await import('/src/art/tisch.ts');
  const { FIGUREN } = await import('/src/spiel/kader.ts');
  const u = (s) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  const OL = '#2b1b14';
  const krug = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 80" width="60" height="80">
    <path d="M44 28 h8 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-8" fill="none" stroke="${OL}" stroke-width="5"/>
    <rect x="6" y="18" width="40" height="58" rx="5" fill="#f2b632" stroke="${OL}" stroke-width="4"/>
    <path d="M14 30 v36 M26 30 v36 M38 30 v36" stroke="#fff6d0" stroke-opacity=".45" stroke-width="3"/>
    <path d="M4 22 q4 -14 14 -10 q6 -10 16 -4 q10 -6 14 6 q4 8 -4 10 h-36 q-6 0 -4 -2z" fill="#fffdf6" stroke="${OL}" stroke-width="4"/></svg>`;
  const leute = [[4, 62, 0.8], [1, 140, 0.6], [3, 222, -0.6], [5, 300, -0.8]];
  const figs = leute.map(([i, x, bl]) => `<img src="${u(figurSVG(FIGUREN[i], { pose: 'stehen', ansicht: 'vorne', stil: 'kreis', blick: bl }))}"
     style="position:absolute;width:134px;left:${x - 67}px;top:${432 - 134 * 172 / 128}px">`).join('');
  document.body.style.margin = '0';
  document.body.innerHTML = `<div style="position:fixed;inset:0;overflow:hidden;background:#3d5a2a">
    <div style="position:absolute;left:-150px;top:-120px;width:864px;height:1536px;background:url(/bg/a2.jpg) center/cover"></div>
    ${figs}
    <img src="${u(tischSVG())}" style="position:absolute;left:4px;top:404px;width:352px">
    <img src="${u(krug)}" style="position:absolute;left:22px;top:384px;width:44px">
    <img src="${u(krug)}" style="position:absolute;left:296px;top:386px;width:44px;transform:scaleX(-1)">
    <img src="${u(ballSVG({ nerv: 2, stil: 'kreis', lunte: 0.85, blick: 0, blickY: 0.2 }))}" style="position:absolute;left:128px;top:322px;width:104px;filter:drop-shadow(0 6px 4px rgba(0,0,0,.35))">
  </div>`;
});
await p.waitForTimeout(900);
await p.screenshot({ path: ziel });
await b.close();
