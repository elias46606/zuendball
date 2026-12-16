import type { Frage, Namen } from './logik/typen';
import fragenJson from '../data/fragen.json';
import namenJson from '../data/namen.json';

export const FRAGEN = fragenJson as unknown as Frage[];
export const NAMEN = namenJson as unknown as Namen;
export const frageNach = (id: string) => FRAGEN.find((f) => f.id === id)!;
