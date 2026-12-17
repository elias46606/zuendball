import type { Frage, Namen } from './typen';
import { baueIndex, type Index } from './erkennen';
import { neuesSpiel, starteRunde, antworte, tick, naechsteRunde, lebende, type Zustand } from './runde';
import { botZug, type BotProfil } from './bots';
import { zufall, mische } from './zufall';

// Index je Frage nur einmal bauen (die Namensdatenbank ist groß, 1.000 Partien würden sonst ewig dauern)
const ixVorrat = new WeakMap<Frage, Index>();
const indexFuer = (f: Frage, namen: Namen) => ixVorrat.get(f) ?? ixVorrat.set(f, baueIndex(f, namen)).get(f)!;

/** Ganze Partie nur mit Bots, in virtueller Zeit. Für Tests: hängt nichts, wie lange dauert's? */
export function simuliere(fragen: Frage[], namen: Namen, anzahl: number, seed: number, maxRunden = 200) {
  const r = zufall(seed);
  const spieler = Array.from({ length: anzahl }, (_, i) => ({ id: 's' + i, name: 'S' + i }));
  const profile: BotProfil[] = spieler.map(() => ({ wissen: 0.3 + r() * 0.6, denken: 2500 + r() * 2500, tippen: 160 + r() * 80, patzer: 0.15 + r() * 0.15 }));
  // Fragen zyklisch – eine echte Partie hat genug Fragen
  const folge = Array.from({ length: maxRunden }, (_, i) => fragen[i % fragen.length].id);
  const ix = new Map<string, Index>(fragen.map((f) => [f.id, indexFuer(f, namen)]));
  const byId = new Map(fragen.map((f) => [f.id, f]));
  let z: Zustand = starteRunde(neuesSpiel(mische(r, spieler), folge), 0, r);
  let t = 0, schritte = 0, knalle = 0, leer = 0, paesse = 0;
  while (z.phase !== 'ende') {
    if (++schritte > 200000) throw new Error('hängt');
    if (z.phase === 'knall' || z.phase === 'leer') { t += 5000; z = naechsteRunde(z, t, r); continue; }
    const f = byId.get(z.fragen[z.runde - 1])!;
    const p = profile[Number(z.dran.slice(1))];
    let versuch = 0, erledigt = false;
    while (!erledigt) {
      const zug = botZug(f, namen, new Set(z.genannt.map((g) => g.idx)), p, r, versuch++);
      const bis = t + zug.denkzeit + zug.tippzeit;
      if (bis >= z.knallUm) { t = z.knallUm; const k = tick(z, t); z = k.z; knalle++; erledigt = true; break; }
      t = bis;
      const a = antworte(z, f, ix.get(f.id)!, z.dran, zug.text, t);
      if (a.e.art === 'pass') { z = a.z; paesse++; erledigt = true; }
      else if (a.e.art === 'leergespielt') { z = a.z; leer++; erledigt = true; }
      else if (a.e.art === 'fehler' && a.e.pruefung.art === 'mehrdeutig') {
        // Bot tippt auf den ersten offenen Kandidaten
        const offen = a.e.pruefung.kandidaten.find((i) => !z.genannt.some((g) => g.idx === i));
        if (offen !== undefined) { t += 600; const b = antworte(z, f, ix.get(f.id)!, z.dran, f.antworten[offen].name, t); if (b.e.art === 'pass' || b.e.art === 'leergespielt') { z = b.z; erledigt = true; } }
      }
    }
  }
  return { dauer: t, runden: z.runde, knalle, leer, paesse, uebrig: lebende(z).length };
}
