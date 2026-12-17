// Was es zu sammeln und auszuwählen gibt: Teile für die Figur, Spielerpass-Stufen, Sammelkarten, Vereine und Nationalteams.
// Vereinsfarben sind nur zwei Farben je Team (keine Wappen). Sammelkarten zeigen erfundene Kreisliga-Typen.
import type { Aussehen } from '../art/figure';

export type TeilArt = 'haar' | 'bart' | 'brille' | 'muster' | 'trikot' | 'schuhe';
export interface Teil { schluessel: string; art: TeilArt; wert: string; name: string }

const T = (art: TeilArt, wert: string, name: string): Teil => ({ schluessel: `${art}:${wert}`, art, wert, name });

/** Farben für Trikot und Hose. Kein Leibchen-Gelb (Signalfarbe). */
export const TRIKOTFARBEN: Array<{ farbe: string; name: string; frei: boolean }> = [
  { farbe: '#c62f2b', name: 'Rot', frei: true }, { farbe: '#1f5fbf', name: 'Blau', frei: true }, { farbe: '#1b8a4a', name: 'Grün', frei: true },
  { farbe: '#f4f4f0', name: 'Weiß', frei: true }, { farbe: '#1f2a44', name: 'Marine', frei: true }, { farbe: '#f2c230', name: 'Gelb', frei: true },
  { farbe: '#2b2b2f', name: 'Schwarz', frei: true }, { farbe: '#7a1f2b', name: 'Weinrot', frei: false }, { farbe: '#0f6e6a', name: 'Petrol', frei: false },
  { farbe: '#5d8fd6', name: 'Himmelblau', frei: false }, { farbe: '#e87722', name: 'Orange', frei: false },
];
export const SCHUHFARBEN: Array<{ farbe: string; name: string; frei: boolean }> = [
  { farbe: '#1d1d1f', name: 'Schwarz', frei: true }, { farbe: '#f4f4f0', name: 'Weiß', frei: true }, { farbe: '#e8455a', name: 'Rot', frei: true },
  { farbe: '#2b6fd6', name: 'Blau', frei: true }, { farbe: '#d9a52b', name: 'Gold', frei: false }, { farbe: '#ff7eb6', name: 'Pink', frei: false },
  { farbe: '#3fae5a', name: 'Grün', frei: false },
];

/** Alles, was erst freigeschaltet werden muss. */
export const TEILE: Teil[] = [
  T('haar', 'vokuhila', 'Vokuhila'), T('haar', 'iro', 'Iro'),
  T('bart', 'schnauzer', 'Schnauzer'), T('bart', 'vollbart', 'Vollbart'),
  T('brille', 'sport', 'Sportbrille'),
  T('muster', 'ringel', 'Ringeltrikot'), T('muster', 'schaerpe', 'Schärpe'), T('muster', 'haelfte', 'Halb und halb'),
  ...TRIKOTFARBEN.filter((f) => !f.frei).map((f) => T('trikot', f.farbe, `Trikot ${f.name}`)),
  ...SCHUHFARBEN.filter((f) => !f.frei).map((f) => T('schuhe', f.farbe, `Schuhe ${f.name}`)),
];
export const teil = (schluessel: string) => TEILE.find((t) => t.schluessel === schluessel);
export const istFreiVonAnfang = (art: TeilArt, wert: string) => !TEILE.some((t) => t.art === art && t.wert === wert);

// ---------- Spielerpass ----------

export const PUNKTE_JE_STUFE = 200;
export const MAX_STUFE = 30;
export const PASS_PUNKTE = { tagesaufgabe: 100, spielEnde: 50, steilpass: 10, doppelteKarte: 20 } as const;

export type Belohnung = { art: 'tuete'; legende?: boolean } | { art: 'teil'; schluessel: string };

const PASS_TEILE: Record<number, string> = {
  3: 'haar:vokuhila', 6: 'bart:schnauzer', 9: 'muster:ringel', 12: 'brille:sport', 15: 'muster:schaerpe',
  18: 'trikot:#7a1f2b', 21: 'bart:vollbart', 24: 'muster:haelfte', 27: 'haar:iro', 30: 'schuhe:#d9a52b',
};
/** Belohnung für das Erreichen einer Stufe (2 … 30). */
export function belohnungFuer(stufe: number): Belohnung | undefined {
  if (stufe < 2 || stufe > MAX_STUFE) return undefined;
  if (PASS_TEILE[stufe]) return { art: 'teil', schluessel: PASS_TEILE[stufe] };
  return { art: 'tuete', legende: stufe % 10 === 0 };
}
export const passStufeFuer = (schluessel: string) => Number(Object.entries(PASS_TEILE).find(([, s]) => s === schluessel)?.[0]) || undefined;
/** Teile, die es nur in Tütchen gibt. */
export const TUETEN_TEILE = TEILE.filter((t) => !passStufeFuer(t.schluessel)).map((t) => t.schluessel);

// ---------- Sammelkarten ----------

export type KartenStufe = 'kreisliga' | 'bezirksliga' | 'landesliga' | 'legende';
export const KARTEN_STUFEN: Record<KartenStufe, { name: string; gewicht: number }> = {
  kreisliga: { name: 'Kreisliga', gewicht: 62 }, bezirksliga: { name: 'Bezirksliga', gewicht: 26 },
  landesliga: { name: 'Landesliga', gewicht: 9 }, legende: { name: 'Legende', gewicht: 3 },
};
export interface Karte { nr: number; name: string; rolle: string; satz: string; stufe: KartenStufe; a: Partial<Aussehen> }

const K = (nr: number, stufe: KartenStufe, name: string, rolle: string, satz: string, a: Partial<Aussehen>): Karte => ({ nr, name, rolle, satz, stufe, a });
export const KARTEN: Karte[] = [
  K(1, 'legende', 'Die Wucht', 'Mittelstürmerin, 2. Mannschaft', 'Hat das Tornetz zweimal kaputtgeschossen. Einmal beim Aufwärmen.', { haar: 'zopf', haarFarbe: 4, haut: 3, trikot: '#c62f2b', trikot2: '#f5e7b8', muster: 'schaerpe', statur: 'kraeftig', nummer: 9 }),
  K(2, 'legende', 'Opa Heinz', 'Gründungsmitglied', 'Seit 1961 bei jedem Heimspiel. Bei zweien hat er selbst gespielt, mit 70.', { haar: 'glatze', haarFarbe: 5, bart: 'schnauzer', brille: 'rund', trikot: '#1f2a44', trikot2: '#f4f4f0', statur: 'schmal', nummer: 1 }),
  K(3, 'legende', 'Der Kaiser vom Sportplatz', 'Libero a. D.', 'Hat 1994 einen Elfmeter gehalten. Erzählt es jeden Sonntag, jedes Mal weiter links.', { haar: 'scheitel', haarFarbe: 3, trikot: '#f4f4f0', trikot2: '#1f2a44', muster: 'haelfte', nummer: 5 }),
  K(4, 'legende', 'Schiri Gabi', 'Schiedsrichterin', 'Pfeift seit 30 Jahren. Hat noch keine Diskussion verloren.', { haar: 'locken', haarFarbe: 5, haut: 1, trikot: '#2b2b2f', trikot2: '#2b2b2f', nummer: 0 }),
  K(5, 'landesliga', 'Turbo', 'Rechtsaußen', 'Schneller als der Ball. Leider auch schneller als die Seitenlinie.', { haar: 'iro', haut: 4, trikot: '#1f5fbf', trikot2: '#f4f4f0', muster: 'streifen', statur: 'schmal', nummer: 7 }),
  K(6, 'landesliga', 'Die Mauer', 'Innenverteidiger', 'Lässt keinen durch. Auch nicht in der Schlange am Grill.', { haar: 'kurz', bart: 'vollbart', haut: 2, trikot: '#7a1f2b', trikot2: '#e9d9b0', statur: 'kraeftig', nummer: 4 }),
  K(7, 'landesliga', 'Trainer Uschi', 'Spielertrainerin', 'Wechselt sich selbst nie aus. Begründung: keine Zeit.', { haar: 'kurz', haarFarbe: 3, haut: 0, trikot: '#1b8a4a', trikot2: '#f4f4f0', muster: 'ringel', nummer: 6 }),
  K(8, 'landesliga', 'Bomber Bernd', 'Mittelstürmer', 'Trifft aus jeder Lage. Außer aus der Nähe.', { haar: 'vokuhila', haarFarbe: 1, bart: 'schnauzer', trikot: '#c62f2b', trikot2: '#f4f4f0', statur: 'kraeftig', nummer: 9 }),
  K(9, 'landesliga', 'Lucky Luca', 'Torwart', 'Hält alles, was auf ihn zufliegt. Das meiste mit dem Gesicht.', { haar: 'locken', haarFarbe: 0, haut: 2, trikot: '#e87722', trikot2: '#1d1d1f', nummer: 1 }),
  K(10, 'landesliga', 'Ayla', 'Zehnerin', 'Sieht Pässe, die noch keiner gesehen hat. Ihre Mitspieler auch nicht.', { haar: 'zopf', haarFarbe: 0, haut: 3, trikot: '#0f6e6a', trikot2: '#f5e7b8', muster: 'haelfte', nummer: 10 }),
  K(11, 'landesliga', 'Der Professor', 'Sechser', 'Erklärt in der Halbzeit die Raumdeckung. Mit Bierdeckeln.', { haar: 'scheitel', haarFarbe: 2, brille: 'rund', trikot: '#5d8fd6', trikot2: '#f4f4f0', statur: 'schmal', nummer: 6 }),
  K(12, 'landesliga', 'Kapitän Kowalski', 'Kapitän', 'Trägt die Binde seit 2009. Die Binde ist inzwischen grau.', { haar: 'kurz', haarFarbe: 5, bart: 'stoppel', trikot: '#1f2a44', trikot2: '#c62f2b', muster: 'schaerpe', nummer: 8 }),
  K(13, 'bezirksliga', 'Kalle Wendt', 'Ewiger Libero', 'Spielt seit 31 Jahren Libero. Die Position gibt es seit 20 nicht mehr.', { haar: 'vokuhila', haarFarbe: 3, bart: 'stoppel', trikot: '#f4f4f0', trikot2: '#1f2a44', muster: 'haelfte', nummer: 5 }),
  K(14, 'bezirksliga', 'Jupp vom Grill', 'Bratwurst-Beauftragter', 'Wendet die Würste im Takt der Fangesänge. Es gibt keine Fangesänge.', { haar: 'glatze', bart: 'vollbart', trikot: '#f4f4f0', trikot2: '#f4f4f0', statur: 'kraeftig', nummer: 0 }),
  K(15, 'bezirksliga', 'Svenja', 'Linksverteidigerin', 'Flankt mit links, schimpft mit rechts.', { haar: 'zopf', haarFarbe: 3, haut: 0, trikot: '#1f5fbf', trikot2: '#f4f4f0', muster: 'streifen', nummer: 3 }),
  K(16, 'bezirksliga', 'Der Zeugwart', 'Zeugwart', 'Weiß, wo jedes Trikot ist. Außer der Sieben. Die ist seit 2015 weg.', { haar: 'kurz', haarFarbe: 5, brille: 'rund', trikot: '#1f2a44', trikot2: '#1f2a44', nummer: 0 }),
  K(17, 'bezirksliga', 'Paule', 'Joker', 'Kommt immer in der 85. Minute. Auch zum Training.', { haar: 'locken', haarFarbe: 2, trikot: '#c62f2b', trikot2: '#f4f4f0', nummer: 17 }),
  K(18, 'bezirksliga', 'Mama Rosi', 'Kassenwartin', 'Verkauft Kuchen, Kaffee und Aufstellungen. Letzteres inoffiziell.', { haar: 'locken', haarFarbe: 4, haut: 2, trikot: '#7a1f2b', trikot2: '#7a1f2b', statur: 'kraeftig', nummer: 0 }),
  K(19, 'bezirksliga', 'Tackling-Tiedemann', 'Abräumer', 'Grätscht nach allem, was rollt. Der Platzwart passt jetzt auf seinen Kreidewagen auf.', { haar: 'kurz', bart: 'stoppel', haut: 1, trikot: '#2b2b2f', trikot2: '#c62f2b', muster: 'schaerpe', statur: 'kraeftig', nummer: 6 }),
  K(20, 'bezirksliga', 'Fritzi', 'Torhüterin', 'Sagt jedes Mal die Ecke an. Hält trotzdem.', { haar: 'zopf', haarFarbe: 1, haut: 4, trikot: '#3fae5a', trikot2: '#1d1d1f', nummer: 1 }),
  K(21, 'bezirksliga', 'Der Linienrichter', 'Vereinslinienrichter', 'Hebt die Fahne mit Gefühl. Das Gefühl hat einen Lieblingsverein.', { haar: 'scheitel', haarFarbe: 1, bart: 'schnauzer', trikot: '#2b2b2f', trikot2: '#2b2b2f', nummer: 0 }),
  K(22, 'bezirksliga', 'Ole', 'Wandspieler', 'Lässt Bälle prallen. Und Pässe. Und Gespräche.', { haar: 'kurz', haarFarbe: 3, trikot: '#1b8a4a', trikot2: '#f4f4f0', statur: 'kraeftig', nummer: 11 }),
  K(23, 'bezirksliga', 'Hanne', 'Physiotherapeutin', 'Hat Eisspray für alles. Auch für gebrochene Herzen nach dem Derby.', { haar: 'kurz', haarFarbe: 4, haut: 0, trikot: '#f4f4f0', trikot2: '#c62f2b', nummer: 0 }),
  K(24, 'bezirksliga', 'Die Zwillinge', 'Doppelsechs', 'Keiner weiß, wer wer ist. Bei Gelben Karten ein Vorteil.', { haar: 'locken', haarFarbe: 0, haut: 3, trikot: '#e87722', trikot2: '#1f2a44', nummer: 66 }),
  K(25, 'kreisliga', 'Horst', 'Platzwart seit 1987', 'Kreidet die Linien nach Gefühl. Das Gefühl ist schief.', { haar: 'glatze', bart: 'schnauzer', trikot: '#5d6b52', trikot2: '#5d6b52', hose: '#3a4a35', statur: 'kraeftig', nummer: 0 }),
  K(26, 'kreisliga', 'Klaus vom Vorstand', 'Vorsitzender', 'Hält vor jedem Spiel eine Rede. Das Spiel fängt trotzdem an. Meistens pünktlich.', { haar: 'scheitel', haarFarbe: 5, brille: 'rund', trikot: '#1f2a44', trikot2: '#f4f4f0', nummer: 0 }),
  K(27, 'kreisliga', 'Der Balljunge', 'Balljunge, 11 Jahre', 'Bringt den Ball schnell zurück, wenn wir hinten liegen. Sonst sucht er lange.', { haar: 'kurz', haarFarbe: 3, trikot: '#c62f2b', trikot2: '#f4f4f0', statur: 'schmal', nummer: 0 }),
  K(28, 'kreisliga', 'Elke', 'Wirtin im Vereinsheim', 'Zapft schneller, als der Schiri nachspielen lässt.', { haar: 'locken', haarFarbe: 2, trikot: '#f4f4f0', trikot2: '#f4f4f0', nummer: 0 }),
  K(29, 'kreisliga', 'Bank-Benny', 'Ersatzspieler', 'Sitzt seit drei Jahren auf der Bank. Hat sie inzwischen selbst gestrichen.', { haar: 'kurz', haarFarbe: 1, haut: 2, trikot: '#1f5fbf', trikot2: '#f4f4f0', nummer: 22 }),
  K(30, 'kreisliga', 'Der Busfahrer', 'Fahrer zum Auswärtsspiel', 'Kennt jeden Feldweg im Kreis. Den richtigen selten.', { haar: 'kurz', haarFarbe: 0, bart: 'vollbart', trikot: '#1f2a44', trikot2: '#1f2a44', statur: 'kraeftig', nummer: 0 }),
  K(31, 'kreisliga', 'Der Fotograf', 'Vereinsfotograf', 'Hat 4000 Fotos vom Saisonfinale. Auf keinem ist der Ball.', { haar: 'locken', haarFarbe: 1, brille: 'rund', haut: 4, trikot: '#2b2b2f', trikot2: '#2b2b2f', nummer: 0 }),
  K(32, 'kreisliga', 'Tante Inge', 'Trikotwäscherin', 'Wäscht alles bei 60 Grad. Deshalb spielen alle in XS.', { haar: 'locken', haarFarbe: 5, brille: 'rund', trikot: '#5d8fd6', trikot2: '#f4f4f0', nummer: 0 }),
  K(33, 'kreisliga', 'Der Neue', 'Neuzugang aus der A-Jugend', 'Hat noch keinen Spitznamen. Das ändert sich nach dem ersten Eigentor.', { haar: 'scheitel', haarFarbe: 0, haut: 5, trikot: '#c62f2b', trikot2: '#f4f4f0', muster: 'streifen', statur: 'schmal', nummer: 31 }),
  K(34, 'kreisliga', 'Hütchen-Hugo', 'Co-Trainer', 'Stellt seit 20 Jahren Hütchen auf. Ist glücklich dabei.', { haar: 'glatze', bart: 'stoppel', trikot: '#e87722', trikot2: '#e87722', nummer: 0 }),
  K(35, 'kreisliga', 'Fan-Frieda', 'Fanclub, einziges Mitglied', 'Hat eine Trommel und viel Ausdauer.', { haar: 'zopf', haarFarbe: 5, haut: 1, trikot: '#c62f2b', trikot2: '#f4f4f0', muster: 'ringel', nummer: 12 }),
  K(36, 'kreisliga', 'Der Stadionsprecher', 'Stadionsprecher', 'Sagt die Aufstellung an. Mit Spitznamen, die nur er kennt.', { haar: 'scheitel', haarFarbe: 2, bart: 'schnauzer', trikot: '#f4f4f0', trikot2: '#1f2a44', nummer: 0 }),
  K(37, 'kreisliga', 'Lena', 'Torjägerin, Damen', 'Schießt nur mit dem Spann. Den Innenrist hält sie für ein Gerücht.', { haar: 'zopf', haarFarbe: 2, haut: 2, trikot: '#1b8a4a', trikot2: '#f4f4f0', muster: 'streifen', nummer: 9 }),
  K(38, 'kreisliga', 'Günni', 'Schiri-Beobachter', 'Schreibt alles auf. Was, weiß keiner.', { haar: 'glatze', brille: 'rund', trikot: '#2b2b2f', trikot2: '#2b2b2f', statur: 'schmal', nummer: 0 }),
  K(39, 'kreisliga', 'Das Maskottchen', 'steckt im Fuchskostüm', 'Schwitzt für den Verein. Vor allem im August.', { haar: 'iro', haarFarbe: 4, trikot: '#e87722', trikot2: '#f4f4f0', statur: 'kraeftig', nummer: 0 }),
  K(40, 'kreisliga', 'Mathe-Max', 'Statistiker', 'Führt eine Tabelle über alle Tabellen. Wir stehen auf Platz neun.', { haar: 'kurz', haarFarbe: 0, brille: 'sport', haut: 3, trikot: '#0f6e6a', trikot2: '#f4f4f0', statur: 'schmal', nummer: 0 }),
];

// ---------- Vereine und Nationalteams (nur Name und zwei Farben) ----------

export interface Team { id: string; name: string; f1: string; f2: string; gruppe: string }
const V = (gruppe: string) => (id: string, name: string, f1: string, f2: string): Team => ({ id, name, f1, f2, gruppe });
const bl = V('Bundesliga'), zl = V('2. Bundesliga'), dl = V('3. Liga und Tradition'), eu = V('Europa');
export const VEREINE: Team[] = [
  bl('fcb', 'FC Bayern München', '#dc052d', '#ffffff'), bl('b04', 'Bayer 04 Leverkusen', '#e32221', '#1d1d1f'), bl('sge', 'Eintracht Frankfurt', '#1d1d1f', '#e1000f'),
  bl('bvb', 'Borussia Dortmund', '#f7c600', '#1d1d1f'), bl('scf', 'SC Freiburg', '#c8102e', '#1d1d1f'), bl('m05', '1. FSV Mainz 05', '#c3141e', '#ffffff'),
  bl('rbl', 'RB Leipzig', '#ffffff', '#dd0741'), bl('svw', 'SV Werder Bremen', '#1d9053', '#ffffff'), bl('vfb', 'VfB Stuttgart', '#ffffff', '#e32219'),
  bl('bmg', 'Borussia Mönchengladbach', '#ffffff', '#1d1d1f'), bl('wob', 'VfL Wolfsburg', '#65b32e', '#ffffff'), bl('fca', 'FC Augsburg', '#ba3733', '#ffffff'),
  bl('fcu', '1. FC Union Berlin', '#eb1923', '#ffffff'), bl('stp', 'FC St. Pauli', '#624839', '#ffffff'), bl('tsg', 'TSG Hoffenheim', '#1c63b7', '#ffffff'),
  bl('fch', '1. FC Heidenheim', '#e2001a', '#003b79'), bl('koe', '1. FC Köln', '#ffffff', '#ed1c24'), bl('hsv', 'Hamburger SV', '#ffffff', '#0a3f86'),
  zl('s04', 'FC Schalke 04', '#004d9d', '#ffffff'), zl('bsc', 'Hertha BSC', '#005ca9', '#ffffff'), zl('fck', '1. FC Kaiserslautern', '#e1001a', '#ffffff'),
  zl('h96', 'Hannover 96', '#d0021b', '#1d1d1f'), zl('fcn', '1. FC Nürnberg', '#8b1d2c', '#1d1d1f'), zl('f95', 'Fortuna Düsseldorf', '#e2001a', '#ffffff'),
  zl('ksc', 'Karlsruher SC', '#00519e', '#ffffff'), zl('scp', 'SC Paderborn 07', '#0d3b7a', '#1d1d1f'), zl('d98', 'SV Darmstadt 98', '#004e9f', '#ffffff'),
  zl('sve', 'SV Elversberg', '#1d1d1f', '#ffffff'), zl('fcm', '1. FC Magdeburg', '#0b4ea2', '#ffffff'), zl('ebs', 'Eintracht Braunschweig', '#f2c230', '#0e3b85'),
  zl('sgf', 'SpVgg Greuther Fürth', '#1b8a4a', '#ffffff'), zl('boc', 'VfL Bochum', '#005ba4', '#ffffff'), zl('ksv', 'Holstein Kiel', '#1d4f9e', '#ffffff'),
  zl('dsc', 'Arminia Bielefeld', '#005ca9', '#ffffff'), zl('sgd', 'Dynamo Dresden', '#f2c230', '#1d1d1f'), zl('scm', 'Preußen Münster', '#1b8a4a', '#ffffff'),
  dl('tsv', 'TSV 1860 München', '#6cace4', '#ffffff'), dl('msv', 'MSV Duisburg', '#0055a5', '#ffffff'), dl('rwe', 'Rot-Weiss Essen', '#e30613', '#ffffff'),
  dl('aac', 'Alemannia Aachen', '#f2c230', '#1d1d1f'), dl('fce', 'Energie Cottbus', '#e30613', '#ffffff'), dl('fch2', 'Hansa Rostock', '#005ca9', '#ffffff'),
  dl('svw2', 'SV Waldhof Mannheim', '#005ca9', '#1d1d1f'), dl('fcs', '1. FC Saarbrücken', '#005ca9', '#1d1d1f'), dl('osn', 'VfL Osnabrück', '#5c2d91', '#ffffff'),
  dl('aue', 'FC Erzgebirge Aue', '#5c2d91', '#ffffff'), dl('ofc', 'Kickers Offenbach', '#e30613', '#ffffff'), dl('wsv', 'Wuppertaler SV', '#e30613', '#f2c230'),
  eu('rma', 'Real Madrid', '#ffffff', '#febe10'), eu('fcbar', 'FC Barcelona', '#a50044', '#004d98'), eu('atm', 'Atlético Madrid', '#cb3524', '#ffffff'),
  eu('mu', 'Manchester United', '#da291c', '#ffffff'), eu('mci', 'Manchester City', '#6cabdd', '#ffffff'), eu('lfc', 'FC Liverpool', '#c8102e', '#ffffff'),
  eu('afc', 'FC Arsenal', '#ef0107', '#ffffff'), eu('cfc', 'FC Chelsea', '#034694', '#ffffff'), eu('tot', 'Tottenham Hotspur', '#ffffff', '#132257'),
  eu('juv', 'Juventus Turin', '#1d1d1f', '#ffffff'), eu('acm', 'AC Mailand', '#fb090b', '#1d1d1f'), eu('int', 'Inter Mailand', '#0068a8', '#1d1d1f'),
  eu('nap', 'SSC Neapel', '#12a0d7', '#ffffff'), eu('rom', 'AS Rom', '#8e1f2f', '#f0bc42'), eu('psg', 'Paris Saint-Germain', '#004170', '#da291c'),
  eu('aja', 'Ajax Amsterdam', '#ffffff', '#d2122e'), eu('slb', 'Benfica Lissabon', '#e83030', '#ffffff'), eu('fcp', 'FC Porto', '#00428c', '#ffffff'),
  eu('cel', 'Celtic Glasgow', '#018749', '#ffffff'), eu('gal', 'Galatasaray', '#a90432', '#fdb912'), eu('fen', 'Fenerbahçe', '#163962', '#f2c230'),
  eu('bjk', 'Beşiktaş', '#1d1d1f', '#ffffff'),
];
const N = V('Nationalteams');
export const LAENDER: Team[] = [
  N('ger', 'Deutschland', '#f4f4f0', '#1d1d1f'), N('aut', 'Österreich', '#ed2939', '#ffffff'), N('sui', 'Schweiz', '#d52b1e', '#ffffff'),
  N('ned', 'Niederlande', '#f36c21', '#ffffff'), N('bel', 'Belgien', '#e30613', '#1d1d1f'), N('fra', 'Frankreich', '#002654', '#ffffff'),
  N('eng', 'England', '#ffffff', '#cf081f'), N('sco', 'Schottland', '#003078', '#ffffff'), N('wal', 'Wales', '#c8102e', '#ffffff'),
  N('irl', 'Irland', '#169b62', '#ffffff'), N('esp', 'Spanien', '#c60b1e', '#f2c230'), N('por', 'Portugal', '#a6192e', '#046a38'),
  N('ita', 'Italien', '#1a5bb5', '#ffffff'), N('cro', 'Kroatien', '#ffffff', '#e30613'), N('srb', 'Serbien', '#c6363c', '#ffffff'),
  N('den', 'Dänemark', '#c8102e', '#ffffff'), N('swe', 'Schweden', '#f2c230', '#006aa7'), N('nor', 'Norwegen', '#ba0c2f', '#ffffff'),
  N('pol', 'Polen', '#ffffff', '#dc143c'), N('cze', 'Tschechien', '#d7141a', '#ffffff'), N('ukr', 'Ukraine', '#f2c230', '#0057b7'),
  N('tur', 'Türkei', '#e30a17', '#ffffff'), N('gre', 'Griechenland', '#0d5eaf', '#ffffff'), N('hun', 'Ungarn', '#ce2939', '#ffffff'),
  N('bra', 'Brasilien', '#f2c230', '#1b8a4a'), N('arg', 'Argentinien', '#75aadb', '#ffffff'), N('uru', 'Uruguay', '#55b4e5', '#1d1d1f'),
  N('col', 'Kolumbien', '#f2c230', '#003893'), N('mex', 'Mexiko', '#006847', '#ffffff'), N('usa', 'USA', '#ffffff', '#1f2a44'),
  N('can', 'Kanada', '#d52b1e', '#ffffff'), N('jpn', 'Japan', '#1f3a93', '#ffffff'), N('kor', 'Südkorea', '#c60c30', '#ffffff'),
  N('aus', 'Australien', '#f2c230', '#1b8a4a'), N('mar', 'Marokko', '#c1272d', '#006233'), N('sen', 'Senegal', '#ffffff', '#00853f'),
  N('nga', 'Nigeria', '#008751', '#ffffff'), N('gha', 'Ghana', '#ffffff', '#1d1d1f'), N('cmr', 'Kamerun', '#007a5e', '#ce1126'),
  N('civ', 'Elfenbeinküste', '#f77f00', '#ffffff'), N('egy', 'Ägypten', '#c8102e', '#ffffff'), N('isl', 'Island', '#02529c', '#ffffff'),
];
export const teamNach = (id: string | null | undefined) => (id ? [...VEREINE, ...LAENDER].find((t) => t.id === id) : undefined);
