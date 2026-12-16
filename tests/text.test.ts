import { describe, it, expect } from 'vitest';
import { norm, kompakt, dist, nachnamen, kern } from '../shared/logik/text';

describe('norm', () => {
  it('ignoriert Akzente, Groß/klein, ß und Umlaut-Schreibweisen', () => {
    expect(norm('Müller')).toBe(norm('Mueller'));
    expect(norm('Özil')).toBe(norm('Oezil'));
    expect(norm('Großkreutz')).toBe(norm('Grosskreutz'));
    expect(norm('Modrić')).toBe('modric');
    expect(norm('Højbjerg')).toBe('hojbjerg');
    expect(kompakt('Ron-Robert Zieler')).toBe('ronrobertzieler');
  });
});

describe('dist', () => {
  it('zählt Vertauschungen als einen Fehler', () => {
    expect(dist('schweinsteiger', 'schwiensteiger', 2)).toBe(1);
    expect(dist('neuer', 'nuer', 1)).toBe(1);
    expect(dist('abc', 'xyz', 1)).toBe(99);
  });
});

describe('nachnamen', () => {
  it('nimmt den Nachnamen, auch mit Partikel', () => {
    expect(nachnamen('Thomas Müller')).toEqual(['muller']);
    expect(nachnamen('Marco van Basten')).toEqual(['basten', 'vanbasten']);
    expect(nachnamen('Ronaldinho')).toEqual([]);
  });
  it('kern streicht Füllwörter aus Vereinsnamen', () => {
    expect(kern('1. FC Köln')).toBe('koln');
    expect(kern('FC Schalke 04')).toBe('schalke');
  });
});
