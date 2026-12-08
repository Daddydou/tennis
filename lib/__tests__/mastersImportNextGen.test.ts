// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { estTournoiNextGen, formatDuTournoi } from '../formatMatch';
import { construirePlanMasters, type JoueurBase, type JoueurPoolGT, type PicksGT, type TourGT } from '../mastersImport';
import { JOUEURS_NEXT_GEN_2026, joueursACreer } from '../nextGen2026';

/** Les huit des Next Gen 2026, dans l'ordre des positions Game Tracker (1-4 groupe A, 5-8 groupe B). */
const NOMS: [string, string][] = [
  ['Martin', 'LANDALUCE'], ['Moise', 'KOUAME'], ['Rei', 'SAKAMOTO'], ['Federico', 'CINA'],
  ['Darwin', 'BLANCH'], ['Jakub', 'KUMSTÁT'], ['Joel', 'SCHWÄRZLER'], ['Pierre', 'BASILE'],
];

function pool(positions: number[], paires: [number, number][]): JoueurPoolGT[] {
  return positions.map((p) => {
    const adv = paires.find(([a, b]) => a === p || b === p)!;
    const autre = adv[0] === p ? adv[1] : adv[0];
    return { position: p, prenom: NOMS[p - 1][0], nom: NOMS[p - 1][1], adversaires: [{ position: autre }] };
  });
}
const jour = (numero: number, haut: [number, number][], bas: [number, number][]): TourGT => ({
  numero,
  nom: `Poules · journée ${numero}`,
  pool: { haut: pool([1, 2, 3, 4], haut), bas: pool([5, 6, 7, 8], bas) },
});

const picksNextGen = (over: Partial<PicksGT> = {}): PicksGT => ({
  tournoi: { id: 'ng26', nom: 'Next Gen ATP Finals', tour: 'ATP', annee: 2026, type: 'NEXT_GEN', surface: 'INDOOR_HARD', drawSize: 8 },
  tourOuvert: jour(1, [[1, 4], [2, 3]], [[5, 8], [6, 7]]),
  toursAVenir: [
    jour(2, [[1, 3], [2, 4]], [[5, 7], [6, 8]]),
    jour(3, [[1, 2], [3, 4]], [[5, 6], [7, 8]]),
    { numero: 4, nom: 'Demi-finales' },
    { numero: 5, nom: 'Finale' },
  ],
  ...over,
});

/** Base de départ : seuls cinq joueurs existent déjà (Kumstát, Schwärzler, Basile manquent). */
const EN_BASE: JoueurBase[] = JOUEURS_NEXT_GEN_2026.filter((j) => !['K0JH', 'S0WT', 'B0VX'].includes(j.id)).map((j) => ({ id: j.id, name: j.name }));
const baseComplete = (): JoueurBase[] => [...EN_BASE, ...joueursACreer(JOUEURS_NEXT_GEN_2026, new Set(EN_BASE.map((j) => j.id))).map((j) => ({ id: j.id, name: j.name }))];

describe('estTournoiNextGen / formatDuTournoi', () => {
  it('reconnaît le nom du tournoi, avec ou sans tiret', () => {
    expect(estTournoiNextGen('Next Gen ATP Finals 2026')).toBe(true);
    expect(estTournoiNextGen('NextGen ATP Finals')).toBe(true);
    expect(estTournoiNextGen('Next-Gen Finals')).toBe(true);
    expect(estTournoiNextGen('ATP Finals 2026')).toBe(false);
    expect(estTournoiNextGen(null)).toBe(false);
    expect(estTournoiNextGen(undefined)).toBe(false);
  });

  it('seule la catégorie « nextgen » donne le format à 4 jeux', () => {
    expect(formatDuTournoi({ category: 'nextgen' })).toBe('nextgen');
    expect(formatDuTournoi({ category: 'finals' })).toBe('standard');
  });
});

describe('construirePlanMasters - Next Gen', () => {
  it('crée un tournoi « nextgen » en 5 manches, avec les joueurs à créer ajoutés à la base', () => {
    const r = construirePlanMasters(picksNextGen(), baseComplete());
    if (!r.ok) throw new Error(r.erreurs.join('\n'));
    expect(r.plan.tournoi).toMatchObject({ externalId: 'gt:ng26', category: 'nextgen', bestOf: 5, drawSize: 8, year: 2026, rounds: ['J1', 'J2', 'J3', 'SF', 'F'] });
    expect(r.plan.matchs).toHaveLength(15);
  });

  it('retrouve Kumstát et Schwärzler malgré les accents / le « ä » écrit « ae » dans la base', () => {
    const r = construirePlanMasters(picksNextGen(), baseComplete());
    if (!r.ok) throw new Error(r.erreurs.join('\n'));
    const ids = new Set(r.plan.matchs.flatMap((m) => [m.player1Id, m.player2Id]));
    expect(ids.has('K0JH')).toBe(true);
    expect(ids.has('S0WT')).toBe(true);
    expect(ids.has('B0NO')).toBe(true);
  });

  it('refuse les joueurs absents de la base (rien n\'est inventé)', () => {
    const r = construirePlanMasters(picksNextGen(), EN_BASE);
    expect(r.ok).toBe(false);
  });

  it('un ATP Finals ordinaire garde le format standard (3 sets)', () => {
    const p = picksNextGen({ tournoi: { id: 'atp26', nom: 'Nitto ATP Finals', tour: 'ATP', annee: 2026, type: 'FINALS', surface: 'INDOOR_HARD', drawSize: 8 } });
    const r = construirePlanMasters(p, baseComplete());
    if (!r.ok) throw new Error(r.erreurs.join('\n'));
    expect(r.plan.tournoi).toMatchObject({ category: 'finals', bestOf: 3 });
  });
});

describe('joueursACreer', () => {
  it('ne propose que les absents et ne touche jamais à un joueur présent', () => {
    const aCreer = joueursACreer(JOUEURS_NEXT_GEN_2026, new Set(EN_BASE.map((j) => j.id)));
    expect(aCreer.map((j) => j.id).sort()).toEqual(['B0VX', 'K0JH', 'S0WT']);
    expect(joueursACreer(JOUEURS_NEXT_GEN_2026, new Set(JOUEURS_NEXT_GEN_2026.map((j) => j.id)))).toEqual([]);
  });

  it('D. Blanch est le seul à porter un alias Elo (homonyme Darwin / Dali)', () => {
    expect(JOUEURS_NEXT_GEN_2026.filter((j) => j.taSlug).map((j) => [j.id, j.taSlug])).toEqual([['B0NO', 'ATP:s210464']]);
  });
});
