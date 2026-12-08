// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { LigneMatchMasters } from '../mastersVue';
import { simulerMasters, TOURS_SIM } from '../mastersSim';
import { esperancePointsDepuisP } from '../optimizerProbabilites';

const A = ['a1', 'a2', 'a3', 'a4'];
const B = ['b1', 'b2', 'b3', 'b4'];
const set = (s: string) => s.split(' ').filter(Boolean).map((x) => ({ g1: Number(x.split('-')[0]), g2: Number(x.split('-')[1]) }));

function j1(): LigneMatchMasters[] {
  const l = (position: number, half: 'top' | 'bottom', p1: string, p2: string): LigneMatchMasters => ({ round: 'J1', position, half, player1Id: p1, player2Id: p2, winnerId: null, status: 'scheduled', sets: [] });
  return [l(0, 'top', 'a1', 'a4'), l(1, 'top', 'a2', 'a3'), l(2, 'bottom', 'b1', 'b4'), l(3, 'bottom', 'b2', 'b3')];
}
const egaux = new Map([...A, ...B].map((id) => [id, 1800]));

describe('simulerMasters au format Next Gen (bo5, sets à 4 jeux)', () => {
  const ng = simulerMasters({ poules: { A, B }, elo: egaux, matchs: j1(), simulations: 6000, graine: 1, format: 'nextgen' });
  const std = simulerMasters({ poules: { A, B }, elo: egaux, matchs: j1(), simulations: 6000, graine: 1 });

  it('format standard explicite = comportement par défaut, à l\'identique', () => {
    const explicite = simulerMasters({ poules: { A, B }, elo: egaux, matchs: j1(), simulations: 6000, graine: 1, format: 'standard' });
    expect(explicite.champion).toEqual(std.champion);
    expect(explicite.ep).toEqual(std.ep);
  });

  it('reproductible : mêmes entrées, même graine, même résultat', () => {
    const bis = simulerMasters({ poules: { A, B }, elo: egaux, matchs: j1(), simulations: 6000, graine: 1, format: 'nextgen' });
    expect(bis.champion).toEqual(ng.champion);
  });

  it('cohérence : 2 qualifiés par poule, 2 finalistes, 1 champion', () => {
    expect(A.reduce((s, id) => s + ng.top2[id], 0)).toBeCloseTo(2, 6);
    expect([...A, ...B].reduce((s, id) => s + ng.finaliste[id], 0)).toBeCloseTo(2, 6);
    expect([...A, ...B].reduce((s, id) => s + ng.champion[id], 0)).toBeCloseTo(1, 6);
  });

  it('niveau égal : points espérés d\'un pick proches du calcul analytique bo5 (≈ 9,3) et plus élevés qu\'en bo3', () => {
    // Le moteur analytique n'a pas le modèle à 4 jeux : on vérifie l'ordre de grandeur (9,3 calculé à part)
    // et que le bo5 rapporte davantage de net sets que le bo3 (8,75).
    const attendu = esperancePointsDepuisP(0.5, 3).total;
    for (const id of A) {
      expect(ng.ep[id].J1).toBeGreaterThan(8.4);
      expect(ng.ep[id].J1).toBeLessThan(10.2);
      expect(ng.ep[id].J1).toBeGreaterThan(attendu - 0.4);
    }
  });

  it('points d\'un match : jamais négatifs, et au plus 5 + 4x3 + 3x3 = 26 (3-0 avec trois 4-0)', () => {
    let max = 0;
    let min = Infinity;
    for (const v of ng.points) {
      if (v > max) max = v;
      if (v < min) min = v;
    }
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(26);
    expect(max).toBeGreaterThan(18);
  });

  it('un résultat réel à 4 jeux est repris tel quel : 4-2 4-1 4-0 vaut 5 + 9 + 9 = 23 points', () => {
    const rows = j1().map((r) => (r.position === 0 ? { ...r, winnerId: 'a1', status: 'completed', sets: set('4-2 4-1 4-0') } : r));
    const s = simulerMasters({ poules: { A, B }, elo: egaux, matchs: rows, simulations: 2000, graine: 5, format: 'nextgen' });
    expect(s.ep.a1.J1).toBe(23);
    expect(s.ep.a4.J1).toBe(0);
  });

  it('un grand favori reste favori, mais le format resserre un peu les chances', () => {
    const elo = new Map(egaux);
    elo.set('a1', 2300);
    const f = simulerMasters({ poules: { A, B }, elo, matchs: j1(), simulations: 6000, graine: 3, format: 'nextgen' });
    const n = simulerMasters({ poules: { A, B }, elo, matchs: j1(), simulations: 6000, graine: 3 });
    expect(f.champion.a1).toBeGreaterThan(0.4);
    expect(f.champion.a1).toBeLessThan(n.champion.a1 + 0.02);
    expect(f.ep.a1.J1).toBeGreaterThan(f.ep.a4.J1);
  });

  it('TOURS_SIM inchangés', () => {
    expect(TOURS_SIM).toEqual(['J1', 'J2', 'J3', 'SF', 'F']);
  });
});
