// @vitest-environment node
/**
 * Brisbane (ATP 32, WTA 48), Hong Kong (ATP 28) et Auckland (WTA 32), janvier 2027 : du tableau de
 * l'API tennis jusqu'à l'envoi d'un pick chez Game Tracker. Tableaux fabriqués au format réel de
 * l'API (lib/extract/__tests__/fixtures), noms fictifs : on vérifie les TAILLES et les exemptions.
 */
import { describe, expect, it } from 'vitest';
import { metaTournoi } from '../calendrier';
import { convertirTableauApi, reidentifier, type JoueurApi, type MatchApi } from '../extract/matchstat';
import { candidatsLienGT, preparerEnvoi, type EtatGT, type JoueurPoolGT } from '../gameTrackerPicks';
import { baremeTournoi, compositionPour, famillePourCategorie } from '../fantasyRegles';
import { parseExtract, verifierExtraction } from '../parser';
import { pointsForfaitPour } from '../picksRegles';

const BYE: JoueurApi = { id: 3700, name: 'BYE', bye: true };
const TBA: JoueurApi = { id: 3700, name: 'TBA', tbd: true };
const lettres = (n: number) => String.fromCharCode(97 + Math.floor(n / 26), 97 + (n % 26));
const joueur = (pos: number): JoueurApi => ({ id: 100 + pos, name: `Prenom Nom${lettres(pos)}`, countryAcr: 'FRA' });
const ROUND_IDS: Record<number, number[]> = { 32: [4, 5, 9, 10, 12], 64: [4, 5, 6, 9, 10, 12] };

/** Tableau tout juste tiré : 1er tour connu, `exemptes` premiers matchs pairs exemptés, le reste à venir. */
function tableau(places: 32 | 64, exemptes: number): MatchApi[] {
  const out: MatchApi[] = [];
  const pas = exemptes ? places / 2 / exemptes : 0;
  const estExempte = (m: number) => exemptes > 0 && m % pas === 0;
  ROUND_IDS[places].forEach((roundId, r) => {
    const n = places / 2 ** (r + 1);
    for (let m = 0; m < n; m++) {
      const base = { roundId, draw: m + 1, result: '', date: null, matchId: `${roundId}${m}` };
      if (r === 0) {
        const bye = estExempte(m);
        out.push({ ...base, player1: joueur(2 * m + 1), player2: bye ? BYE : joueur(2 * m + 2), ...(bye ? { result: 'bye', isBye: true } : {}) });
      } else if (r === 1) {
        out.push({ ...base, player1: estExempte(2 * m) ? joueur(4 * m + 1) : TBA, player2: estExempte(2 * m + 1) ? joueur(4 * m + 3) : TBA });
      } else out.push({ ...base, player1: TBA, player2: TBA });
    }
  });
  return out;
}

const TOURNOIS = [
  { type: 'atp', nom: 'Brisbane International presented by ANZ - Brisbane', slug: 'brisbane', cat: 'ATP250', debut: '2027-01-04', places: 32, exemptes: 0 },
  { type: 'atp', nom: 'Bank of China Hong Kong Tennis Open - Hong Kong', slug: 'hong-kong', cat: 'ATP250', debut: '2027-01-04', places: 32, exemptes: 4 },
  { type: 'wta', nom: 'Brisbane International presented by ANZ - Brisbane', slug: 'brisbane', cat: 'WTA500', debut: '2027-01-03', places: 64, exemptes: 16 },
  { type: 'wta', nom: 'ASB Classic - Auckland', slug: 'auckland', cat: 'WTA250', debut: '2027-01-04', places: 32, exemptes: 0 },
] as const;

describe.each(TOURNOIS)('$type $slug 2027', (t) => {
  const conv = convertirTableauApi(
    { singles: tableau(t.places, t.exemptes) },
    { type: t.type, nom: t.nom, annee: 2027, seasonId: 1, startDate: t.debut },
    new Date('2027-01-02T00:00:00Z'),
  );
  const extrait = parseExtract(reidentifier(conv, [], new Map()).extrait);
  const tour = t.type === 'wta' ? 'WTA' : 'ATP';

  it('tournoi reconnu : slug, surface, catégorie, date', () => {
    expect(extrait.tournament.slug).toBe(t.slug);
    expect(metaTournoi(t.slug, tour, 2027, t.places)).toMatchObject({ reconnu: true, surface: 'hard', categorie: t.cat, startDate: t.debut });
  });

  it('tableau complet, exemptions comprises', () => {
    expect(extrait.matches).toHaveLength(t.places - 1);
    expect(extrait.matches.filter((m) => m.status === 'bye')).toHaveLength(t.exemptes);
    expect(verifierExtraction(extrait).avertissements.filter((a) => /incoh|manqu/i.test(a))).toEqual([]);
  });

  it('règles : 4 joueurs de Fantasy (Top 20, 21-40, 41-70, 71+), forfait à 10', () => {
    const famille = famillePourCategorie(t.cat, t.places);
    expect(compositionPour(famille, { id: 'x', start_date: t.debut }).map((p) => p.rangMin)).toEqual([1, 21, 41, 71]);
    const bareme = baremeTournoi(famille, extrait.roundsFound.length);
    expect([bareme[0], bareme.at(-1)]).toEqual([1, 2]);
    expect(pointsForfaitPour({ start_date: t.debut, best_of: 3 })).toBe(10);
  });

  it('pick posé chez nous → bonne position chez Game Tracker', () => {
    const premier = extrait.roundsFound[0];
    const joues = extrait.matches.filter((m) => m.round === premier && m.status !== 'bye');
    const choix = [joues[0].players[1], joues.at(-1)!.players[1]];
    const posHaut = 2 * joues[0].position + 2;
    const posBas = 2 * joues.at(-1)!.position + 2;
    const pool = (position: number, nom: string): JoueurPoolGT => ({ position, prenom: 'P.', nom: nom.slice(3), enAttente: false, dejaPicke: false });
    const etat: EtatGT = {
      maintenant: '2027-01-02T00:00:00Z',
      tournoi: { id: 'gt', nom: t.nom, drawSize: t.places, statut: 'UPCOMING' },
      tourOuvert: {
        numero: 1, nom: 'Tour 1', lockAt: '2027-01-03T01:00:00Z', picksAttendus: 2,
        pool: { haut: [pool(posHaut, choix[0].name)], bas: [pool(posBas, choix[1].name)] },
        monPick: { haut: null, bas: null, etat: 'manquant' },
      },
      toursAVenir: [], dejaPickes: [], classement: [], tours: [],
    };
    const r = preparerEnvoi({
      etat,
      rounds: extrait.roundsFound,
      matchsPremierTour: extrait.matches
        .filter((m) => m.round === premier)
        .map((m) => ({ round: m.round, position: m.position, player1Id: m.players[0].id, player2Id: m.players[1].id })),
      noms: new Map(choix.map((p) => [p.id!, p.name])),
      picksLocaux: [
        { round: premier, half: 'top', playerId: choix[0].id! },
        { round: premier, half: 'bottom', playerId: choix[1].id! },
      ],
      maintenant: new Date('2027-01-02T00:00:00Z'),
    });
    expect(r).toMatchObject({ ok: true, tour: 1, roundLocal: premier, haut: posHaut, bas: posBas });
  });
});

it('Game Tracker : Brisbane ATP et Brisbane WTA ne se confondent pas à la liaison', () => {
  const gt = (id: string, nom: string, tour: string, drawSize: number) => ({ id, nom, tour, annee: 2027, drawSize, statut: 'UPCOMING' });
  const liste = [
    gt('a', 'ATP 250 Brisbane', 'ATP', 32), gt('b', 'ATP 250 Hong Kong', 'ATP', 32),
    gt('c', 'WTA 500 Brisbane', 'WTA', 64), gt('d', 'WTA 250 Auckland', 'WTA', 32),
  ] as Parameters<typeof candidatsLienGT>[1];
  const suggere = (name: string, tour: string, drawSize: number) =>
    candidatsLienGT({ name, tour, year: 2027, drawSize }, liste).filter((c) => c.suggere).map((c) => c.id);
  expect(suggere('Brisbane 2027', 'ATP', 32)).toEqual(['a']);
  expect(suggere('Hong Kong 2027', 'ATP', 32)).toEqual(['b']);
  expect(suggere('Brisbane 2027', 'WTA', 64)).toEqual(['c']);
  expect(suggere('Auckland 2027', 'WTA', 32)).toEqual(['d']);
});
