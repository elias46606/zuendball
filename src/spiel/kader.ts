// Die Leute auf dem Platz für die Übungsrunde. Ausgedachte Spitznamen, eigene Trikots.
import type { Aussehen } from '../art/figure';
import type { BotProfil } from '../../shared/logik/bots';

export const A = (x: Partial<Aussehen>): Aussehen => ({
  haut: 1, haar: 'kurz', haarFarbe: 1, bart: 'keiner', brille: 'keine', trikot: '#d8322f', trikot2: '#ffffff', muster: 'uni',
  hose: '#ffffff', stutzen: '#d8322f', stutzen2: '#ffffff', schuhe: '#1d1d1f', nummer: 7, statur: 'normal', groesse: 1, ...x,
});

export const ICH_AUSSEHEN = A({ trikot: '#c62f2b', trikot2: '#ffffff', muster: 'streifen', hose: '#1f2a44', stutzen: '#c62f2b', haar: 'kurz', haarFarbe: 2, nummer: 10, schuhe: '#e8455a' });

export interface BotDef { id: string; name: string; aussehen: Aussehen; profil: BotProfil }

export const BOTS: BotDef[] = [
  { id: 'linus', name: 'Linus', profil: { wissen: 0.55, denken: 2600, tippen: 150, patzer: 0.2 },
    aussehen: A({ trikot: '#1f5fbf', trikot2: '#ffffff', muster: 'uni', hose: '#ffffff', stutzen: '#1f5fbf', haut: 0, haar: 'locken', haarFarbe: 4, brille: 'rund', nummer: 4, statur: 'schmal', groesse: 0.96 }) },
  { id: 'jule', name: 'Jule', profil: { wissen: 0.8, denken: 3100, tippen: 130, patzer: 0.15 },
    aussehen: A({ trikot: '#f2c230', trikot2: '#1f2a44', muster: 'schaerpe', hose: '#1f2a44', stutzen: '#f2c230', stutzen2: '#1f2a44', haut: 2, haar: 'zopf', haarFarbe: 0, nummer: 8, groesse: 0.94, schuhe: '#f4f4f0' }) },
  { id: 'kofi', name: 'Kofi', profil: { wissen: 0.65, denken: 2200, tippen: 170, patzer: 0.25 },
    aussehen: A({ trikot: '#1b8a4a', trikot2: '#ffffff', muster: 'ringel', hose: '#ffffff', stutzen: '#1b8a4a', haut: 4, haar: 'iro', haarFarbe: 0, nummer: 9, statur: 'kraeftig', groesse: 1.06, schuhe: '#2b6fd6' }) },
];
