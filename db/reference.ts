import 'server-only';
import { cache } from 'react';
import { loadEngineData } from './queries';
import { getProjections } from './projections';
import {
  construireReference,
  toursJoues,
  type Reference,
} from '@/lib/reference';
import type { Esperances } from '@/lib/optimizer';

export interface ReferenceAvecStatut extends Reference {
  /**
   * Tours déjà joués dont les espérances n'ont pas pu être calculées : absents
   * de `picks`/`total`, et signalés à l'écran plutôt que comptés pour zéro.
   */
  roundsManquants: string[];
}

/**
 * Score de référence d'un tournoi : ce qu'auraient rapporté les picks si l'on
 * avait suivi les recommandations de l'app à chaque tour (cf. lib/reference.ts).
 *
 * Les espérances viennent du MÊME cache que l'écran Picks (`tn_projections`,
 * indexé par from_round) : la référence ne recalcule rien de son côté et ne
 * peut donc pas diverger de ce que l'app affichait.
 *
 * `cache` (React) mémoïse l'appel pour la durée du rendu : l'écran Résultats
 * l'utilise à deux endroits (le total en tête, le détail tour par tour) sans
 * payer deux fois.
 *
 * Un tour sans cache est simulé ici même (≈ 0,5 s sur un tableau de 128) puis
 * gardé dans `tn_projections`. Une simulation qui échoue n'emporte pas l'écran :
 * son tour est seulement signalé manquant.
 */
export const chargerReference = cache(
  async (tournamentId: string): Promise<ReferenceAvecStatut | null> => {
    const engine = await loadEngineData(tournamentId);
    if (!engine) return null;

    const rounds = engine.tournament.rounds ?? [];
    const joues = toursJoues(engine.matches, rounds);

    const esperancesParTour: Record<string, Esperances> = {};
    const roundsManquants: string[] = [];
    await Promise.all(
      joues.map(async (round) => {
        try {
          esperancesParTour[round] = (await getProjections(engine, round)).esperances;
        } catch (e) {
          console.error(`Projections (${round}) :`, (e as Error).message);
          roundsManquants.push(round);
        }
      }),
    );
    roundsManquants.sort((a, b) => rounds.indexOf(a) - rounds.indexOf(b));

    const reference = construireReference(
      engine.matches,
      engine.players,
      rounds,
      esperancesParTour,
      (engine.tournament.best_of ?? 3) as 3 | 5,
      engine.tournament.start_date,
    );

    return { ...reference, roundsManquants };
  },
);
