// Vor- und Abspann für TikTok-Videos (360×640 CSS-Pixel, aufgenommen mit 3facher Dichte = 1080×1920).
// /tools/tiktok/karte.html?art=hook&frage=…&zeile=…   oder   ?art=ende
import '@fontsource/atkinson-hyperlegible-next/800.css';
import '@fontsource/alfa-slab-one';
import { ballSVG } from '../../src/art/ball';

const q = new URLSearchParams(location.search);
const art = q.get('art') ?? 'hook';
const ball = (nerv: 0 | 1 | 2 | 3, lunte: number) =>
  'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ballSVG({ nerv, stil: 'kreis', lunte, blick: 0.3, blickY: -0.4 }));

const css = `
  :root { --ol: #2b1b14; --tafel: #1d4f30; --kreide: #f5e7b8; --rot: #c62f2b; }
  html, body { margin: 0; height: 100%; overflow: hidden; }
  body { position: relative; font-family: 'Atkinson Hyperlegible Next', sans-serif; color: var(--kreide); }
  .grund { position: absolute; inset: -20px; background: url(/bg/a.jpg) center/cover; filter: blur(3px) brightness(.62) saturate(.9); }
  .mitte { position: absolute; left: 22px; right: 22px; top: 118px; display: flex; flex-direction: column; align-items: center; gap: 18px; }
  .zeile { font: 400 31px/1.12 'Alfa Slab One', serif; text-align: center; -webkit-text-stroke: 1.4px var(--ol); text-shadow: 0 4px 0 var(--ol); }
  .tafel { background: var(--tafel); border: 4px solid var(--ol); border-radius: 10px; box-shadow: 0 5px 0 var(--ol), inset 0 0 0 3px #8a5a33;
           padding: 18px 18px 20px; font-weight: 800; font-size: 27px; line-height: 1.18; color: #fff8e6; }
  .ball { width: 150px; margin-top: 6px; filter: drop-shadow(0 10px 6px rgba(0,0,0,.4)); }
  .klein { font-weight: 800; font-size: 21px; text-align: center; line-height: 1.3; text-shadow: 0 2px 0 var(--ol); }
  .titel { font: 400 58px/1 'Alfa Slab One', serif; -webkit-text-stroke: 2px var(--ol); text-shadow: 0 6px 0 var(--ol); }
  .stempel { margin-top: 6px; font: 400 26px 'Alfa Slab One', serif; color: #fff; background: var(--rot); border: 3px solid var(--ol);
             border-radius: 10px; padding: 6px 16px 8px; box-shadow: 0 4px 0 var(--ol); transform: rotate(-3deg); }
  .rein { animation: rein .45s cubic-bezier(.2,1.4,.4,1) both; }
  .r2 { animation-delay: .25s; } .r3 { animation-delay: .5s; } .r4 { animation-delay: .8s; }
  @keyframes rein { from { transform: translateY(26px) scale(.8); opacity: 0; } }
  .zittern { animation: zittern .12s linear infinite; }
  @keyframes zittern { 50% { transform: translate(1.5px, -1px) rotate(1.5deg); } }
`;
const frage = q.get('frage') ?? '';
const zeile = q.get('zeile') ?? 'Wie viele kennst du, bevor es knallt?';
document.head.insertAdjacentHTML('beforeend', `<style>${css}</style>`);
document.body.innerHTML = art === 'ende'
  ? `<div class="grund"></div><div class="mitte" style="top:150px">
       <img class="ball rein zittern" style="width:170px" src="${ball(2, 0.45)}">
       <div class="titel rein r2">Zündball</div>
       <div class="klein rein r3">Das Fußball-Quiz mit Lunte.<br>Mit deinen Kumpels, im Browser, kostenlos.</div>
       <div class="stempel rein r4">Link in Bio</div></div>`
  : `<div class="grund"></div><div class="mitte">
       <div class="zeile rein">${zeile}</div>
       <div class="tafel rein r2">${frage}</div>
       <img class="ball rein r3 zittern" src="${ball(1, 0.9)}"></div>`;
document.fonts.ready.then(() => ((window as any).fertig = true));
