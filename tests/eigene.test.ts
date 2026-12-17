import { describe, expect, it } from 'vitest';
import { zumSchicken } from '../src/profil/eigene';
import { EIGENE_MAX } from '../shared/protokoll';
import { zerlegeAntworten, pruefeEigene } from '../shared/eigene';

describe('eigene Fragen im Gerät', () => {
  it('zerlegt eine Antwort je Zeile, Schreibweisen mit /', () => {
    expect(zerlegeAntworten('Herr Schmitt / Schmitt\n\n  Lea \nTim/Timmi/')).toEqual([['Herr Schmitt', 'Schmitt'], ['Lea'], ['Tim', 'Timmi']]);
  });
  it('kürzt sehr lange Listen so, dass die Nachricht unter die Grenze des Servers passt', () => {
    // Lange, verschiedene Antworten aus Buchstaben (Ziffern zählen beim Vergleichen nicht)
    const wort = (n: number) => Array.from({ length: 4 }, (_, j) => String.fromCharCode(97 + Math.floor(n / 26 ** j) % 26)).join('');
    const frage = (i: number) => pruefeEigene({ text: `Frage Nummer ${i}`, antworten: Array.from({ length: EIGENE_MAX.antworten }, (_, k) => [wort(i * 1000 + k).repeat(9)]) })!;
    expect(frage(0).antworten.length).toBe(EIGENE_MAX.antworten);
    const alle = Array.from({ length: EIGENE_MAX.fragen }, (_, i) => frage(i));
    const geschickt = zumSchicken(alle);
    expect(geschickt.length).toBeGreaterThan(0);
    expect(geschickt.length).toBeLessThan(alle.length);
    expect(JSON.stringify({ t: 'eigene', fragen: geschickt, modus: 'mix' }).length).toBeLessThan(120_000);
    const klein = [frage(1)].map((f) => ({ ...f, antworten: f.antworten.slice(0, 5) }));
    expect(zumSchicken(klein)).toEqual(klein);
  });
});
