// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { eNetGamesParSetGagneNextGen, formatDuTournoi, pMatchNextGen, REGLES_FORMAT, setTermineNextGen } from '../formatMatch';
import { scoreMatch, setTermine } from '../scoring';

describe('pMatchNextGen (conversion match normal -> Next Gen)', () => {
  it('à niveau égal, rien ne change', () => {
    expect(pMatchNextGen(0.5)).toBeCloseTo(0.5, 10);
  });

  it('points de référence du modèle (service à 64 %)', () => {
    expect(pMatchNextGen(0.8)).toBeCloseTo(0.787, 3);
    expect(pMatchNextGen(0.9)).toBeCloseTo(0.888, 3);
  });

  it('symétrique : p et 1-p donnent des résultats qui se complètent', () => {
    for (const p of [0.52, 0.61, 0.73, 0.88, 0.97]) expect(pMatchNextGen(p) + pMatchNextGen(1 - p)).toBeCloseTo(1, 10);
  });

  it('resserre légèrement vers 50 % mais garde l\'ordre (croissante)', () => {
    let prec = 0.5;
    for (let p = 0.51; p < 1; p += 0.01) {
      const c = pMatchNextGen(p);
      expect(c).toBeGreaterThanOrEqual(prec);
      expect(c).toBeLessThanOrEqual(p + 1e-9);
      expect(c).toBeGreaterThanOrEqual(p - 0.02);
      prec = c;
    }
  });

  it('bornes : 0 et 1 restent 0 et 1, valeurs hors bornes ramenées dedans', () => {
    expect(pMatchNextGen(0)).toBe(0);
    expect(pMatchNextGen(1)).toBe(1);
    expect(pMatchNextGen(1.4)).toBe(1);
    expect(pMatchNextGen(-0.2)).toBe(0);
  });
});

describe('eNetGamesParSetGagneNextGen', () => {
  it('reste entre 1 (4-3) et 4 (4-0), vers 1,9 à niveau égal et 2,3 pour un gros favori', () => {
    expect(eNetGamesParSetGagneNextGen(0.5)).toBeCloseTo(1.93, 1);
    expect(eNetGamesParSetGagneNextGen(0.8)).toBeCloseTo(2.27, 1);
    for (let p = 0; p <= 1; p += 0.05) {
      const e = eNetGamesParSetGagneNextGen(p);
      expect(e).toBeGreaterThan(1);
      expect(e).toBeLessThan(4);
    }
  });
});

describe('set terminé à 4 jeux', () => {
  it('4-0, 4-1, 4-2 et 4-3 (jeu décisif) sont terminés, dans les deux sens', () => {
    for (const bas of [0, 1, 2, 3]) {
      expect(setTermineNextGen(4, bas)).toBe(true);
      expect(setTermineNextGen(bas, 4)).toBe(true);
    }
  });

  it('un set entamé ne l\'est pas', () => {
    for (const [a, b] of [[0, 0], [2, 1], [3, 2], [3, 3], [4, 4], [5, 3]]) expect(setTermineNextGen(a, b)).toBe(false);
  });

  it('setTermine : le format normal est inchangé, le paramètre 4 bascule sur le format Next Gen', () => {
    expect(setTermine(6, 4)).toBe(true);
    expect(setTermine(7, 6)).toBe(true);
    expect(setTermine(4, 2)).toBe(false); // sur 6 jeux, 4-2 n'est pas fini
    expect(setTermine(4, 2, 4)).toBe(true);
    expect(setTermine(6, 4, 4)).toBe(false); // 6-4 n'existe pas à 4 jeux
  });
});

describe('scoreMatch avec des sets à 4 jeux', () => {
  it('victoire en 3 sets secs : 5 + écarts (2+3+1) + 3 sets d\'avance x 3', () => {
    const s = scoreMatch([{ for: 4, against: 2 }, { for: 4, against: 1 }, { for: 4, against: 3 }], true);
    expect(s).toEqual({ match: 5, netSets: 9, netGames: 6, total: 20 });
  });

  it('abandon : un set à 4-2 fini compte, un set à 1-2 interrompu ne compte pas (avec jeuxParSet = 4)', () => {
    const sets = [{ for: 4, against: 2 }, { for: 1, against: 2 }];
    const ng = scoreMatch(sets, true, 'retired', 5, 5, 4);
    expect(ng.netGames).toBe(2);
    expect(ng.netSets).toBe(3);
    // Sans le paramètre (sets de 6 jeux), 4-2 serait pris pour un set interrompu : ancien comportement conservé.
    expect(scoreMatch(sets, true, 'retired', 3).netGames).toBe(0);
  });
});

describe('règles de format', () => {
  it('standard = bo3 en 6 jeux ; nextgen = bo5 en 4 jeux', () => {
    expect(REGLES_FORMAT.standard).toEqual({ setsGagnants: 2, bestOf: 3, jeuxParSet: 6, margeMax: 6 });
    expect(REGLES_FORMAT.nextgen).toEqual({ setsGagnants: 3, bestOf: 5, jeuxParSet: 4, margeMax: 4 });
  });

  it('formatDuTournoi : seule la catégorie « nextgen » active le format', () => {
    expect(formatDuTournoi({ category: 'nextgen' })).toBe('nextgen');
    expect(formatDuTournoi({ category: 'finals' })).toBe('standard');
    expect(formatDuTournoi({ category: null })).toBe('standard');
    expect(formatDuTournoi(null)).toBe('standard');
  });
});
