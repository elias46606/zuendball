import { ballSVG, funkeSVG } from './art/ball';
const g = document.getElementById('g')!;
for (const stil of ['kreis', 'sticker', 'blech'] as const) for (const nerv of [0, 1, 2, 3] as const) {
  const d = document.createElement('div'); const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(ballSVG({ nerv, stil, blick: -0.6, lunte: 1 - nerv * 0.25 }));
  img.style.width = '220px'; d.append(img, document.createTextNode(`${stil} nerv ${nerv}`)); g.append(d);
}
const f = new Image(); f.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(funkeSVG()); g.append(f);
