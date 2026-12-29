import type { SupabaseClient } from '@supabase/supabase-js';
import type { TournoiInterneFantasy } from '@/lib/gameTrackerFantasy';
import type { EngineInput } from './projections';

/**
 * De quoi retrouver notre tournoi dans la Fantasy de Game Tracker
 * (lib/gameTrackerFantasy.ts). LECTURE SEULE, client injecté (clé publique) :
 * ce branchement n'écrit rien dans notre base.
 */
export async function chargerInterneFantasy(
  lecture: SupabaseClient,
  { tournament, players }: Pick<EngineInput, 'tournament' | 'players'>,
): Promise<TournoiInterneFantasy> {
  const [lien, matchs] = await Promise.all([
    lecture.from('tn_bracket_externe_tournois').select('id, nom').eq('tournament_id_interne', tournament.id).limit(1),
    lecture
      .from('tn_matches')
      .select('round, position, player1_id, player2_id')
      .eq('tournament_id', tournament.id)
      .eq('round', tournament.rounds?.[0] ?? ''),
  ]);
  if (lien.error) throw new Error(`tn_bracket_externe_tournois : ${lien.error.message}`);
  if (matchs.error) throw new Error(`tn_matches : ${matchs.error.message}`);

  return {
    name: tournament.name,
    tour: tournament.tour,
    lien: lien.data[0] ? { id: lien.data[0].id, nom: lien.data[0].nom } : null,
    premierTour: matchs.data
      .filter((m) => m.position !== null)
      .map((m) => ({ round: m.round, position: m.position, player1Id: m.player1_id, player2Id: m.player2_id })),
    noms: new Map(Object.entries(players).map(([id, p]) => [id, p.name])),
  };
}
