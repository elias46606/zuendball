// Text vergleichbar machen. Beide Seiten (Eingabe und Antwortliste) laufen durch dieselbe Funktion,
// deshalb darf "ae → a" auch "Boateng" zu "boatng" machen: es passiert überall gleich.
export function norm(s: string): string {
  return String(s)
    .toLowerCase()
    .replace(/ß/g, 'ss').replace(/ø/g, 'o').replace(/ł/g, 'l').replace(/đ/g, 'd').replace(/ı/g, 'i').replace(/æ/g, 'a').replace(/œ/g, 'o')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/([aou])e/g, '$1')
    .replace(/[’'`´.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const kompakt = (s: string) => norm(s).replace(/ /g, '');

// Füllwörter in Vereinsnamen: "1. FC Köln" → "koln"
export const FUELL = new Set('fc sc sv vfb vfl vfr tsg tsv ssv spvgg spvg sg bv bsc kfc fsv msv sk afc cf ac as us ud ca ssc rcd ev e v 1 04 05 07 08 09 1860 1889 1893 96 98 90 92 46'.split(' '));
export const kern = (s: string) => norm(s).split(' ').filter((w) => !FUELL.has(w)).join('');

// Namenszusätze, die zum Nachnamen gehören: "van Basten", "Di Stéfano"
const PARTIKEL = new Set('van von de di da dos der den du le la del'.split(' '));

/** Mögliche Kurzformen eines Personennamens: Nachname, ggf. mit Partikel. */
export function nachnamen(name: string): string[] {
  const w = norm(name).split(' ').filter(Boolean);
  if (w.length < 2) return [];
  const aus = [w[w.length - 1]];
  for (let i = w.length - 2; i >= 1; i--) {
    if (!PARTIKEL.has(w[i])) break;
    aus.push(w.slice(i).join(''));
  }
  // Doppelnamen mit Bindestrich: "Rummenigge" aus "Karl-Heinz Rummenigge" ist schon drin;
  // "Schürrle" etc. ebenso. Bei zwei Nachnamen ohne Partikel ("Ron-Robert Zieler") reicht der letzte.
  return aus;
}

/** Damerau-Levenshtein (benachbarte Vertauschung zählt 1), bricht ab, wenn > max. */
export function dist(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return 99;
  let p: number[] | null = null;
  let v = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const u = [i];
    let zeileMin = i;
    for (let j = 1; j <= b.length; j++) {
      u[j] = Math.min(v[j] + 1, u[j - 1] + 1, v[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) u[j] = Math.min(u[j], p[j - 2] + 1);
      if (u[j] < zeileMin) zeileMin = u[j];
    }
    if (zeileMin > max) return 99;
    p = v;
    v = u;
  }
  return v[b.length] > max ? 99 : v[b.length];
}

/** Wie viele Tippfehler bei dieser Länge noch durchgehen. */
export const toleranz = (n: number) => (n > 7 ? 2 : n > 4 ? 1 : 0);
