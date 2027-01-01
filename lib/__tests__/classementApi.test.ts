import { describe, expect, it } from 'vitest';
import { lireClassementApi } from '../classementApi';

// Forme d'une ligne : documentation de l'API (ranking/singles), relevée le 2027-01-01.
const ligne = (position: number, id = 1000 + position) => ({
  id: 4514060100 + position,
  date: '2026-12-28T00:00:00.000Z',
  point: 11000 - position,
  position,
  player: { id, name: `Joueur ${position}`, countryAcr: 'FRA', country: { name: 'France', acronym: 'FRA' } },
});
const page = (n: number) => ({ data: Array.from({ length: n }, (_, i) => ligne(i + 1)), pageNo: 1, pageSize: n, hasNextPage: true });

describe('lireClassementApi', () => {
  it('rang par identifiant de joueur, et date de publication', () => {
    const c = lireClassementApi(page(500));
    expect(c.date).toBe('2026-12-28');
    expect(c.rangs['1001']).toBe(1);
    expect(c.rangs['1500']).toBe(500);
  });
  it('refuse une réponse tronquée, vide ou illisible', () => {
    expect(() => lireClassementApi(page(10))).toThrow('10 joueur(s) seulement');
    expect(() => lireClassementApi({ data: [] })).toThrow();
    expect(() => lireClassementApi({ message: 'quota' })).toThrow('réponse illisible');
    expect(() => lireClassementApi(null)).toThrow();
  });
});
