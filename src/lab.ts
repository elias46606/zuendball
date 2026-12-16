import { figurSVG, wuerfeln, type Pose, type Stil, type Ansicht } from './art/figure';
const q = new URLSearchParams(location.search);
const stil = (q.get('stil') || 'kreis') as Stil;
let seed = Number(q.get('seed') || 7);
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const g = document.getElementById('g')!;
const posen: Pose[] = ['stehen', 'annehmen', 'passen', 'panik', 'jubeln', 'umfallen', 'bank'];
for (let i = 0; i < 4; i++) {
  const a = wuerfeln(rnd);
  for (const [pose, ansicht] of [...posen.map(p => [p, 'vorne']), ['stehen', 'hinten'], ['passen', 'hinten']] as Array<[Pose, Ansicht]>) {
    const d = document.createElement('div');
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(figurSVG(a, { pose, ansicht, stil, blick: 0.5 }));
    d.append(img, document.createTextNode(`${pose} ${ansicht} · ${a.haar}/${a.bart}/${a.statur}`));
    g.append(d);
  }
}
