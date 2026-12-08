/**
 * LES HUIT JOUEURS DES NEXT GEN ATP FINALS 2026 — module PUR.
 *
 * Trois d'entre eux (Kumstát, Schwärzler, Basile) n'avaient jamais joué un tournoi de l'app : ils
 * n'existent pas dans `tn_players`. L'import d'un Masters (db/importMastersGT.ts) les crée à partir de
 * cette liste, avec l'identifiant ATP du joueur (même format que les autres lignes : « K0JH »).
 *
 * Noms écrits comme dans l'Elo maison (initiale + nom sans accent) pour que la correspondance d'Elo se
 * fasse par le nom, comme pour tous les joueurs.
 *
 * Alias Elo : « D. Blanch » désigne deux joueurs américains de l'Elo maison (Dali et Darwin) que ni le
 * pays ni les matchs ne départagent sans risque : on déclare explicitement Darwin (ligne de
 * `tn_elo_maison_alias`, mécanisme prévu pour les homonymes, voir docs/elo-maison.md).
 */

export interface JoueurConnu {
  /** Identifiant ATP, tel qu'il est dans `tn_players.id`. */
  id: string;
  name: string;
  country: string;
  /** Ligne de `tn_elo_maison` à forcer pour ce joueur (homonymes), sinon rien. */
  taSlug?: string;
}

export const JOUEURS_NEXT_GEN_2026: JoueurConnu[] = [
  { id: 'L0IL', name: 'M. Landaluce', country: 'ESP' },
  { id: 'K0O4', name: 'M. Kouame', country: 'FRA' },
  { id: 'S0UV', name: 'R. Sakamoto', country: 'JPN' },
  { id: 'C0NB', name: 'F. Cina', country: 'ITA' },
  { id: 'B0NO', name: 'D. Blanch', country: 'USA', taSlug: 'ATP:s210464' },
  { id: 'K0JH', name: 'J. Kumstat', country: 'CZE' },
  { id: 'S0WT', name: 'J. Schwaerzler', country: 'AUT' },
  { id: 'B0VX', name: 'P. Basile', country: 'ITA' },
];

/**
 * Joueurs connus d'un tournoi qui manquent dans la base : à créer. Un joueur est « présent » si son
 * identifiant existe déjà (on ne touche jamais à une ligne existante).
 */
export function joueursACreer(connus: JoueurConnu[], idsEnBase: ReadonlySet<string>): JoueurConnu[] {
  return connus.filter((j) => !idsEnBase.has(j.id));
}
