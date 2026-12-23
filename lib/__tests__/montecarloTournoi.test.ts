import { describe, expect, it } from 'vitest';
import { pVictoire } from '@/lib/elo';
import { creerRandom, simulerDepuis, simulerMatch, simulerTournoi } from '@/lib/montecarloTournoi';
import type { Match, MatchPlayer, Player } from '@/lib/types';

const ROUNDS = ['R16', 'QF', 'SF', 'F'];
const N = 400;

const joueur = (i: number): Player => ({
  id: `j${i}`, tour: 'ATP', name: `J${i}`, country: null, rank: i, seed: null, half: i <= 8 ? 'top' : 'bottom',
  eloOverall: 2100 - 35 * i, eloHard: 2080 - 30 * i, eloClay: 2050 - 40 * ((i * 7) % 16), eloGrass: 2000,
});
const players = Object.fromEntries(Array.from({ length: 16 }, (_, k) => [`j${k + 1}`, joueur(k + 1)]));
const place = (id: string | null): MatchPlayer => ({
  id, name: id ?? 'BYE', seed: null, country: null, isBye: id === null, winner: false, sets: [],
});
const match = (round: string, position: number, a: string | null, b: string | null): Match => ({
  matchId: `${round}${position}`, round, roundLabel: round, position, half: 'top', status: 'scheduled', players: [place(a), place(b)],
});
/** Tirage de 16 places, dont deux byes. */
const TIRAGE = Array.from({ length: 8 }, (_, k) =>
  match('R16', k, `j${k + 1}`, k === 0 || k === 5 ? null : `j${16 - k}`),
);

/** La version lisible de la boucle : un match simulé à la fois, sans rien réutiliser. */
function naif(bestOf: 3 | 5, surface: 'hard' | 'clay', seed: number) {
  const rnd = creerRandom(seed);
  const elo = (id: string) => 0.6 * (surface === 'clay' ? players[id].eloClay : players[id].eloHard) + (1 - 0.6) * players[id].eloOverall;
  const pts: Record<string, Record<string, number>> = {};
  const titres: Record<string, number> = {};
  for (let s = 0; s < N; s++) {
    let grille = TIRAGE.flatMap((m) => m.players.map((p) => p.id));
    for (const round of ROUNDS) {
      const suivante: (string | null)[] = [];
      for (let i = 0; i < grille.length; i += 2) {
        const [a, b] = [grille[i], grille[i + 1]];
        if (a === null || b === null) {
          suivante.push(a ?? b);
          continue;
        }
        const r = simulerMatch(elo(a), elo(b), bestOf, rnd);
        (pts[a] ??= {})[round] = (pts[a][round] ?? 0) + r.ptsA;
        (pts[b] ??= {})[round] = (pts[b][round] ?? 0) + r.ptsB;
        suivante.push(r.gagnantEstA ? a : b);
      }
      grille = suivante;
    }
    titres[grille[0]!] = (titres[grille[0]!] ?? 0) + 1;
  }
  return { pts, titres };
}

describe('simulerTournoi', () => {
  it.each([[3, 'hard', 42], [5, 'clay', 7]] as const)(
    'identique, au bit près, à une boucle naïve (bo%i, %s)',
    (bestOf, surface, seed) => {
      const mc = simulerTournoi(TIRAGE, players, ROUNDS, N, bestOf, surface, 0.6, seed);
      const ref = naif(bestOf, surface, seed);
      for (const id of Object.keys(mc.titres)) {
        expect(mc.titres[id]).toBe((ref.titres[id] ?? 0) / N);
        for (const r of ROUNDS) expect(mc.esperances[id][r]).toBe((ref.pts[id]?.[r] ?? 0) / N);
      }
    },
  );

  it('présence : tout le monde au 1er tour, 8, 4 puis 2 ensuite, un seul titre', () => {
    const mc = simulerTournoi(TIRAGE, players, ROUNDS, N, 3, 'hard');
    const somme = (r: string) => Object.values(mc.presence).reduce((s, p) => s + p[r], 0);
    expect(ROUNDS.map((r) => Math.round(somme(r) * 1e6) / 1e6)).toEqual([14, 8, 4, 2]);
    expect(Object.values(mc.titres).reduce((s, x) => s + x, 0)).toBeCloseTo(1, 9);
  });

  it('un bye passe sans marquer de points', () => {
    const mc = simulerTournoi(TIRAGE, players, ROUNDS, N, 3, 'hard');
    expect(mc.presence.j1.QF).toBe(1);
    expect(mc.esperances.j1.R16).toBe(0);
    expect(mc.esperances.j1.QF).toBeGreaterThan(0);
  });

  it('une issue imposée (probabilité 0 ou 1) l’est vraiment, dans les deux sens', () => {
    const impose = (a: string, b: string, p: number) => (a === 'j2' ? 0 : b === 'j2' ? 1 : p);
    const mc = simulerTournoi(TIRAGE, players, ROUNDS, 5000, 3, 'hard', 0.6, 42, undefined, impose);
    expect(mc.presence.j2.QF).toBe(0);
    expect(mc.presence.j15.QF).toBe(1);
  });
});

describe('simulerDepuis', () => {
  it('ne garde que les survivants réels du tour de départ', () => {
    const quarts = [match('QF', 0, 'j1', 'j15'), match('QF', 1, 'j3', 'j4'), match('QF', 2, 'j5', 'j6'), match('QF', 3, 'j7', 'j8')];
    const mc = simulerDepuis([...TIRAGE, ...quarts], players, ROUNDS, 'QF', N, 3, 'hard');
    expect(Object.keys(mc.titres).sort()).toEqual(['j1', 'j15', 'j3', 'j4', 'j5', 'j6', 'j7', 'j8']);
    expect(mc.presence.j15).toEqual({ QF: 1, SF: expect.any(Number), F: expect.any(Number) });
  });
});

describe('simulerMatch', () => {
  it('la fréquence de victoire suit la probabilité Elo', () => {
    const rnd = creerRandom(1);
    let v = 0;
    for (let i = 0; i < 20000; i++) if (simulerMatch(2000, 1900, 3, rnd).gagnantEstA) v++;
    expect(Math.abs(v / 20000 - pVictoire(2000, 1900))).toBeLessThan(0.015);
  });
});
