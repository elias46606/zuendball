// Prüft eine vom Handy geschickte Figur. Alles, was nicht passt, fällt weg (dann bekommt der Platz die Standardfigur).
import type { Aussehen } from '../src/art/figure';

export const HAARE = ['kurz', 'glatze', 'locken', 'vokuhila', 'zopf', 'iro', 'scheitel'] as const;
export const BAERTE = ['keiner', 'stoppel', 'schnauzer', 'vollbart'] as const;
export const BRILLEN = ['keine', 'rund', 'sport'] as const;
export const MUSTER = ['uni', 'streifen', 'ringel', 'schaerpe', 'haelfte'] as const;
export const STATUREN = ['schmal', 'normal', 'kraeftig'] as const;

const FARBE = /^#[0-9a-f]{6}$/i;

/** Grünstichiges Hellgelb ist die Signalfarbe („du bist dran“) und darf auf keinem Trikot landen. */
export function istSignalNah(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  if (d < 0.25 || l < 0.4) return false;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  return h >= 58 && h <= 95;
}

export function pruefeAussehen(x: unknown): Aussehen | undefined {
  if (!x || typeof x !== 'object') return undefined;
  const a = x as Record<string, unknown>;
  const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
  const aus = <T extends readonly string[]>(v: unknown, l: T): v is T[number] => typeof v === 'string' && (l as readonly string[]).includes(v);
  const farbe = (v: unknown) => typeof v === 'string' && FARBE.test(v) && !istSignalNah(v);
  if (!int(a.haut, 0, 5) || !int(a.haarFarbe, 0, 5) || !int(a.nummer, 0, 99)) return undefined;
  if (!aus(a.haar, HAARE) || !aus(a.bart, BAERTE) || !aus(a.brille, BRILLEN) || !aus(a.muster, MUSTER) || !aus(a.statur, STATUREN)) return undefined;
  for (const k of ['trikot', 'trikot2', 'hose', 'stutzen', 'stutzen2', 'schuhe']) if (!farbe(a[k])) return undefined;
  const groesse = typeof a.groesse === 'number' && a.groesse >= 0.9 && a.groesse <= 1.1 ? a.groesse : 1;
  return {
    haut: a.haut as number, haar: a.haar, haarFarbe: a.haarFarbe as number, bart: a.bart, brille: a.brille,
    trikot: a.trikot as string, trikot2: a.trikot2 as string, muster: a.muster, hose: a.hose as string,
    stutzen: a.stutzen as string, stutzen2: a.stutzen2 as string, schuhe: a.schuhe as string,
    nummer: a.nummer as number, statur: a.statur, groesse,
  };
}
