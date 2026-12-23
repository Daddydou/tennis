// @vitest-environment node
/**
 * Poules des Next Gen ATP Finals : sets à 4 jeux (4-0 à 4-3), meilleur des 5.
 * Règle officielle : 1) matchs gagnés, 2) matchs joués, 3) confrontation directe, puis, à trois ex æquo,
 * % de sets, % de jeux, classement ATP. `classementPoule` couvre tout sauf le dernier recours (classement ATP) :
 * une égalité parfaite reste visible comme égalité (`qualifies` renvoie null) au lieu d'être tranchée au hasard.
 */
import { describe, expect, it } from 'vitest';
import { classementPoule, qualifies, type MatchPoule } from '../masters';

const J = ['A', 'B', 'C', 'D'];
const s = (...paires: [number, number][]) => paires.map(([g1, g2]) => ({ g1, g2 }));

describe('classement de poule avec des sets à 4 jeux', () => {
  it('trois ex æquo : départagés au % de sets sur leurs matchs entre eux', () => {
    const matchs: MatchPoule[] = [
      { player1Id: 'A', player2Id: 'B', winnerId: 'A', sets: s([4, 0], [4, 0], [4, 0]) }, // A 3-0 B
      { player1Id: 'B', player2Id: 'C', winnerId: 'B', sets: s([4, 2], [4, 2], [2, 4], [4, 3]) }, // B 3-1 C
      { player1Id: 'C', player2Id: 'A', winnerId: 'C', sets: s([4, 3], [2, 4], [4, 3], [1, 4], [4, 2]) }, // C 3-2 A
      { player1Id: 'A', player2Id: 'D', winnerId: 'A', sets: s([4, 1], [4, 1], [4, 1]) },
      { player1Id: 'B', player2Id: 'D', winnerId: 'B', sets: s([4, 1], [4, 1], [4, 1]) },
      { player1Id: 'C', player2Id: 'D', winnerId: 'C', sets: s([4, 1], [4, 1], [4, 1]) },
    ];
    const l = classementPoule(J, matchs);
    expect(l.map((x) => [x.playerId, x.rang, x.victoires])).toEqual([
      ['A', 1, 2], // 5 sets gagnés / 3 perdus entre eux : 62,5 %
      ['C', 2, 2], // 4 / 5 : 44,4 %
      ['B', 3, 2], // 3 / 4 : 42,9 %
      ['D', 4, 0],
    ]);
    expect(qualifies(J, matchs)).toEqual(['A', 'C']);
  });

  it('égalité parfaite à trois (mêmes sets, mêmes jeux) : pas de départage deviné, pas de qualifiés', () => {
    const trois = s([4, 0], [4, 0], [4, 0]);
    const matchs: MatchPoule[] = [
      { player1Id: 'A', player2Id: 'B', winnerId: 'A', sets: trois },
      { player1Id: 'B', player2Id: 'C', winnerId: 'B', sets: trois },
      { player1Id: 'C', player2Id: 'A', winnerId: 'C', sets: trois },
      { player1Id: 'A', player2Id: 'D', winnerId: 'A', sets: trois },
      { player1Id: 'B', player2Id: 'D', winnerId: 'B', sets: trois },
      { player1Id: 'C', player2Id: 'D', winnerId: 'C', sets: trois },
    ];
    const l = classementPoule(J, matchs);
    expect(l.slice(0, 3).every((x) => x.rang === 1 && x.egalite)).toBe(true);
    expect(qualifies(J, matchs)).toBeNull();
  });

  it('deux ex æquo : la confrontation directe tranche, quels que soient les jeux', () => {
    const matchs: MatchPoule[] = [
      { player1Id: 'A', player2Id: 'B', winnerId: 'B', sets: s([4, 3], [3, 4], [4, 3], [3, 4], [3, 4]) }, // B bat A de justesse
      { player1Id: 'A', player2Id: 'C', winnerId: 'A', sets: s([4, 0], [4, 0], [4, 0]) },
      { player1Id: 'A', player2Id: 'D', winnerId: 'A', sets: s([4, 0], [4, 0], [4, 0]) },
      { player1Id: 'B', player2Id: 'C', winnerId: 'C', sets: s([4, 0], [4, 0], [4, 0]) },
      { player1Id: 'B', player2Id: 'D', winnerId: 'B', sets: s([4, 3], [4, 3], [4, 3]) },
      { player1Id: 'C', player2Id: 'D', winnerId: 'D', sets: s([4, 0], [4, 0], [4, 0]) },
    ];
    // A : 2 victoires, B : 2, C : 1, D : 1 ; B bat A en direct, D bat C en direct.
    const l = classementPoule(J, matchs);
    expect(l.map((x) => x.playerId)).toEqual(['B', 'A', 'D', 'C']);
  });
});
