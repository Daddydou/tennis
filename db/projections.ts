import 'server-only';
import { supabaseAdmin } from './server';
import { supabaseAnon } from './anon';
import { POIDS_SURFACE } from './elo';
import { surfacePourElo, type TournamentRow } from './queries';
import { chargerBlendProduction } from './cotesBlend';
import { simulerDepuis } from '@/lib/montecarlo';
import type { Match, Player } from '@/lib/types';

/** Nombre de simulations Monte Carlo (≈ 0,5 s sur un tableau de 128, cf. lib/montecarloTournoi.ts). */
const N_SIMULATIONS = 20000;
/** Graine fixe → projections reproductibles. */
const SEED = 42;

/**
 * Pseudo-tour sous lequel P(titre) est stockée dans `tn_projections`.
 *
 * `presence` s'arrête à la finale : la jouer y figure, la gagner non. On range
 * donc la probabilité de titre dans une ligne à part, ce qui évite d'ajouter
 * une colonne dédiée à chacune des lignes par tour. Ne fait jamais partie de
 * `tournament.rounds` : l'optimiseur ne la voit pas.
 */
export const ROUND_TITRE = 'TITRE';

export interface Projections {
  /** E[points | joueur pické au tour R]. */
  esperances: Record<string, Record<string, number>>;
  /** P(le joueur atteint ce tour), plus P(titre) sous la clé ROUND_TITRE. */
  presence: Record<string, Record<string, number>>;
}

/** Structures minimales du moteur (fournies par loadEngineData). */
export interface EngineInput {
  tournament: TournamentRow;
  matches: Match[];
  players: Record<string, Player>;
}

/**
 * Lance la simulation Monte Carlo À PARTIR DU TOUR `fromRound` (survivants
 * réels de ce tour, cf. simulerDepuis) et met le résultat en cache dans
 * tn_projections, indexé par (tournoi, from_round).
 *
 * Environ une demi-seconde sur un tableau de 128 : à l'import, ou au premier
 * affichage d'un tour. Une écriture ratée est journalisée mais ne fait pas
 * échouer l'appel : le résultat calculé reste bon, seul le cache manquera.
 *
 * BLEND ELO/COTES : la simulation est désormais nourrie par
 * `chargerBlendProduction` (db/cotesBlend.ts) — Elo seul par défaut,
 * mélangé 30 % Elo / 70 % cotes sur chaque duel pour lequel une cote
 * utilisable existe (appariée, capturée avant le coup d'envoi). Un tournoi
 * sans aucune cote en cache se comporte EXACTEMENT comme avant ce
 * branchement : c'est `creerBlendProduction` qui porte cette garantie, pas
 * un test ici.
 */
export async function computeAndStoreProjections(
  { tournament, matches, players }: EngineInput,
  fromRound: string,
): Promise<Projections> {
  const rounds = tournament.rounds ?? [];
  const bestOf = (tournament.best_of ?? 3) as 3 | 5;
  const surface = surfacePourElo(tournament.surface);
  const { probabiliteMatch } = await chargerBlendProduction(tournament.id);

  // `POIDS_SURFACE` plutôt qu'un 0.6 en dur : c'est ici que se calculent les
  // projections de production, donc l'endroit où la constante doit faire foi.
  // Écrite en clair, elle laissait la valeur affichée par l'écran Picks
  // (`eloEffectifResolu`, qui l'importe) diverger de celle simulée.
  const mc = simulerDepuis(
    matches,
    players,
    rounds,
    fromRound,
    N_SIMULATIONS,
    bestOf,
    surface,
    POIDS_SURFACE,
    SEED,
    undefined,
    probabiliteMatch,
  );

  // On ne garde que les lignes utiles : présence > 0 (couvre aussi
  // e_points > 0, puisqu'il faut être présent pour marquer).
  const rows: {
    tournament_id: string;
    from_round: string;
    player_id: string;
    round: string;
    e_points: number;
    p_reach: number;
  }[] = [];
  for (const id of Object.keys(mc.presence)) {
    for (const round of rounds) {
      const p = mc.presence[id]?.[round] ?? 0;
      if (p <= 0) continue;
      rows.push({
        tournament_id: tournament.id,
        from_round: fromRound,
        player_id: id,
        round,
        e_points: mc.esperances[id]?.[round] ?? 0,
        p_reach: p,
      });
    }

    // P(titre), hors énumération des tours (cf. ROUND_TITRE).
    const titre = mc.titres[id] ?? 0;
    if (titre > 0) {
      rows.push({
        tournament_id: tournament.id,
        from_round: fromRound,
        player_id: id,
        round: ROUND_TITRE,
        e_points: 0,
        p_reach: titre,
      });
    }
  }

  try {
    const sb = supabaseAdmin();
    const { error: eSuppression } = await sb
      .from('tn_projections')
      .delete()
      .eq('tournament_id', tournament.id)
      .eq('from_round', fromRound);
    if (eSuppression) throw new Error(eSuppression.message);
    if (rows.length) {
      // `upsert` : deux écrans ouverts en même temps sur un cache vide écrivent
      // les mêmes lignes (graine fixe), sans se gêner.
      const { error } = await sb
        .from('tn_projections')
        .upsert(rows, { onConflict: 'tournament_id,from_round,player_id,round' });
      if (error) throw new Error(error.message);
    }
  } catch (e) {
    console.error(`Projections non mises en cache (${tournament.id}, ${fromRound}) :`, (e as Error).message);
  }

  // `mc.presence` s'arrête aux tours ; on y greffe P(titre) pour que la valeur
  // renvoyée soit identique à ce que relira `lireCache`. Sans ça, un appelant
  // tombant sur un cache vide recevrait des probabilités de titre absentes.
  const presence: Projections['presence'] = {};
  for (const id of Object.keys(mc.presence)) {
    presence[id] = { ...mc.presence[id], [ROUND_TITRE]: mc.titres[id] ?? 0 };
  }

  return { esperances: mc.esperances, presence };
}

/** Supprime tout le cache de projections d'un tournoi (tous les from_round). */
export async function invaliderProjections(tournamentId: string): Promise<void> {
  const sb = supabaseAdmin();
  await sb.from('tn_projections').delete().eq('tournament_id', tournamentId);
}

function lireCache(
  rows: { player_id: string; round: string; e_points: number | null; p_reach: number | null }[],
): Projections {
  const esperances: Record<string, Record<string, number>> = {};
  const presence: Record<string, Record<string, number>> = {};
  for (const r of rows) {
    (esperances[r.player_id] ??= {})[r.round] = Number(r.e_points ?? 0);
    (presence[r.player_id] ??= {})[r.round] = Number(r.p_reach ?? 0);
  }
  return { esperances, presence };
}

/**
 * Lit UNIQUEMENT le cache `tn_projections` (tournoi, from_round) — ne lance
 * JAMAIS de simulation. `null` si le cache est absent ou périmé (antérieur à
 * l'ajout de P(titre), cf. `getProjections`).
 *
 * Les écrans passent par `getProjections`, qui calcule ce qui manque.
 */
export async function projectionsEnCache(
  tournamentId: string,
  fromRound: string,
): Promise<Projections | null> {
  const sb = supabaseAnon();
  const { data, error } = await sb
    .from('tn_projections')
    .select('player_id, round, e_points, p_reach')
    .eq('tournament_id', tournamentId)
    .eq('from_round', fromRound);
  if (error) throw new Error(error.message);

  const complet = data?.some((r) => r.round === ROUND_TITRE);
  if (data && data.length > 0 && complet) return lireCache(data);
  return null;
}

/**
 * Projections Monte Carlo pour un tour de départ donné.
 * Lit le cache tn_projections (tournoi, from_round) ; s'il est vide (import
 * récent, ou premier affichage de ce tour), relance la simulation depuis ce
 * tour et le repeuple.
 */
export async function getProjections(
  engine: EngineInput,
  fromRound: string,
): Promise<Projections> {
  const depuisCache = await projectionsEnCache(engine.tournament.id, fromRound);
  if (depuisCache) return depuisCache;
  return computeAndStoreProjections(engine, fromRound);
}
