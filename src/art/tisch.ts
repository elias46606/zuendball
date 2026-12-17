// Biertisch vom Vereinsheim mit Wachstischdecke (rot-weiß kariert): darauf jubelt der Sieger.
// Gezeichnet wie die Figuren: kräftiger Umriss, flache Farben.
const OL = '#2b1b14';
export const TISCH = { w: 320, h: 170, platteY: 14 }; // platteY: Höhe der Tischoberfläche im Bild (dort stehen die Füße)

export function tischSVG(): string {
  const links = 10, rechts = 310, oben = 22, unten = 68, hem = 9, g = 15;
  // Umriss des Behangs: oben gerade, unten Zickzack (von rechts nach links)
  const pkt: string[] = [`${links},${oben}`, `${rechts},${oben}`, `${rechts},${unten}`];
  for (let x = rechts; x > links; x -= 14) pkt.push(`${Math.max(links, x - 7)},${unten + hem}`, `${Math.max(links, x - 14)},${unten}`);
  const umriss = `M${pkt.join(' L')} Z`;
  const karos: string[] = [];
  for (let x = links; x < rechts; x += g) for (let y = oben; y < unten + hem; y += g) {
    if (((x - links) / g + (y - oben) / g) % 2 === 0) karos.push(`<rect x="${x}" y="${y}" width="${g}" height="${g}"/>`);
  }
  const bein = (x1: number, x2: number, x3: number) =>
    `<path d="M${x1} 66 L${x2} 162 M${x1} 66 L${x3} 162" stroke="#7a4b22" stroke-width="11"/><path d="M${x1} 66 L${x2} 162 M${x1} 66 L${x3} 162"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${TISCH.w} ${TISCH.h}" width="${TISCH.w}" height="${TISCH.h}">
  <defs><clipPath id="d"><path d="${umriss}"/></clipPath></defs>
  <g stroke="${OL}" stroke-width="5" stroke-linecap="round" fill="none">${bein(62, 40, 86)}${bein(258, 234, 282)}</g>
  <path d="M24 6 H296 L${rechts} ${oben} H${links} Z" fill="#f3ece0" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
  <g fill="#c62f2b" opacity=".85"><path d="M60 8 h14 l-3 12 h-14 Z M120 8 h14 l-1 12 h-14 Z M180 8 h14 l1 12 h-14 Z M240 8 h14 l3 12 h-14 Z"/></g>
  <g clip-path="url(#d)"><rect x="0" y="0" width="${TISCH.w}" height="${TISCH.h}" fill="#f3ece0"/><g fill="#c62f2b">${karos.join('')}</g>
    <rect x="0" y="${oben}" width="${TISCH.w}" height="9" fill="${OL}" opacity=".14"/></g>
  <path d="${umriss}" fill="none" stroke="${OL}" stroke-width="5" stroke-linejoin="round"/>
</svg>`;
}
