// Nur für Standbilder: zeichnet eine iPhone-Tastatur (QWERTZ, hell), damit man sieht,
// wie viel Fläche im echten Spiel übrig bleibt. Im Spiel selbst kommt die echte Tastatur.
export function baueTastatur(el: HTMLElement) {
  const reihen = [
    ['q', 'w', 'e', 'r', 't', 'z', 'u', 'i', 'o', 'p', 'ü'],
    ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ö', 'ä'],
    ['⇧', 'y', 'x', 'c', 'v', 'b', 'n', 'm', '⌫'],
  ];
  el.innerHTML = `
    <div class="kb-url"><span class="kb-aa">AA</span><span class="kb-adresse">zuendball.de</span><span class="kb-rl">↻</span></div>
    <div class="kb-zubehoer"><span>⌃</span><span>⌄</span><b>Fertig</b></div>
    <div class="kb-vorschlag"><span>„Kram“</span><span>Kramer</span><span>Kramarić</span></div>
    ${reihen.map((r, i) => `<div class="kb-reihe r${i}">${r.map(k => `<span class="${k.length > 1 || k === '⇧' || k === '⌫' ? 'sonder' : ''}">${k}</span>`).join('')}</div>`).join('')}
    <div class="kb-reihe r3"><span class="sonder breit">123</span><span class="leer">Leerzeichen</span><span class="sonder breit blau">Senden</span></div>
    <div class="kb-fuss"><span>◍</span><span>🎙︎</span></div>
    <div class="kb-home"></div>`;
}
