/** Kleiner, reproduzierbarer Zufall (mulberry32) – Tests und Simulation brauchen feste Startwerte. */
export type Zufall = () => number;
export function zufall(seed: number): Zufall {
  return zufallAus({ a: seed >>> 0 });
}
/** Wie zufall(), aber der Zustand liegt im Objekt – lässt sich speichern (Server schläft zwischendurch). */
export function zufallAus(s: { a: number }): Zufall {
  return () => {
    s.a = (s.a + 0x6d2b79f5) >>> 0;
    let t = s.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const wahl = <T>(r: Zufall, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)];
export function mische<T>(r: Zufall, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
