// Eigene Fragen (auch ohne Fußball), nur im Gerät gespeichert. Der Chef bringt sie in der Kabine ein.
import { lies, schreib } from '../spiel/speicher';
import { EIGENE_MAX, type EigeneFrage } from '../../shared/protokoll';
import { pruefeEigene } from '../../shared/eigene';

const SCHLUESSEL = 'zb-eigene';
/** Größte Nachricht, die der Server annimmt (Zeichen), mit etwas Luft */
const MAX_ZEICHEN = 110_000;

export function ladeEigene(): EigeneFrage[] {
  try {
    const roh = JSON.parse(lies(SCHLUESSEL) || '[]');
    return Array.isArray(roh) ? roh.map(pruefeEigene).filter((e): e is EigeneFrage => !!e).slice(0, EIGENE_MAX.fragen) : [];
  } catch { return []; }
}

export function speichereEigene(liste: EigeneFrage[]) {
  schreib(SCHLUESSEL, JSON.stringify(liste.slice(0, EIGENE_MAX.fragen)));
}

/** So viele Fragen, wie in eine Nachricht passen (sehr lange Listen werden gekürzt) */
export function zumSchicken(liste: EigeneFrage[]): EigeneFrage[] {
  const aus: EigeneFrage[] = [];
  let zeichen = 60;
  for (const f of liste) {
    zeichen += JSON.stringify(f).length + 1;
    if (zeichen > MAX_ZEICHEN) break;
    aus.push(f);
  }
  return aus;
}
