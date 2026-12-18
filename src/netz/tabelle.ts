// Bestenliste: Aufrufe an den Server. Das Gerät hat einen zufälligen Schlüssel (localStorage `zb-ich`), der Server kennt nur seinen Hash.
import { lies, schreib } from '../spiel/speicher';
import type { TagEingabe } from '../../shared/tag';
import type { Aussehen } from '../art/figure';
import type { MeineTruppe, TruppenStand, WeltErgebnis, WeltListe } from '../../shared/tabelle-typen';

export type { MeineTruppe, TruppenStand, WeltListe };

function geraeteSchluessel(): string {
  let k = lies('zb-ich');
  if (!k || k.length < 16) {
    k = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    schreib('zb-ich', k);
  }
  return k;
}

export interface Ich { name: string; aussehen: Aussehen; schal: [string, string] | null; truppe: string | null }

async function post<T>(was: string, ich: Ich, mehr: Record<string, unknown> = {}): Promise<T> {
  let r: Response;
  try {
    r = await fetch('/api/tabelle/' + was, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ich: geraeteSchluessel(), name: ich.name, aussehen: ich.aussehen, schal: ich.schal, truppe: ich.truppe, ...mehr }),
    });
  } catch { throw new Error('Kein Netz. Gleich nochmal.'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.fehler || 'Server gerade nicht erreichbar.'), { status: r.status });
  return j as T;
}

export type TagAntwortServer = WeltErgebnis & { punkte: number; antworten: Array<{ idx: number; etwa1von: number; punkte: number } | null> };
export const meldeTag = (ich: Ich, datum: string, antworten: TagEingabe[]) => post<TagAntwortServer>('tag', ich, { datum, antworten });
export const weltListe = (ich: Ich, art: 'heute' | 'ewig') => post<WeltListe>('welt', ich, { art });
export const truppeGruenden = (ich: Ich) => post<{ code: string }>('truppe-neu', ich);
export const truppeRein = (ich: Ich, code: string) => post<TruppenStand>('truppe-rein', { ...ich, truppe: code });
export const truppeStand = (ich: Ich) => post<TruppenStand>('truppe', ich);
export const truppeRaus = (ich: Ich) => post<{ ok: true }>('truppe-raus', ich);
export const vitrine = (ich: Ich) => post<{ welt: { serie: number; besteSerie: number; besterPlatz: number }; truppe: MeineTruppe | null }>('vitrine', ich);
