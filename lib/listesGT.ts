/**
 * LES JOUEURS QUE GAME TRACKER ACCEPTE, tour par tour (module PUR).
 *
 * Avant les huitièmes, Game Tracker ne propose qu'une partie des joueurs de
 * chaque moitié ; un pick hors de sa liste est refusé. L'écran Picks ne doit
 * donc proposer que ceux-là. On suit la liste LUE chez eux, jamais une règle
 * devinée. Sans liste lue pour un tour, rien n'est filtré.
 */
import { poolParJoueur, type EtatGT, type PoolLocalGT } from './gameTrackerPicks';
import type { MatchInterne } from './bracketExternePont';

export interface ListesGT {
  /** Heure de la lecture (ISO). */
  lu: string;
  listes: PoolLocalGT[];
}

/** Les listes du tour ouvert et des tours à venir, en player_id internes. */
export function listesParTour(etat: EtatGT, rounds: string[], premierTour: MatchInterne[], noms: Map<string, string>): ListesGT {
  const listes = [etat.tourOuvert, ...etat.toursAVenir].flatMap((to) => {
    if (!to) return [];
    // Une liste incomplète (un côté vide) ne permet pas de filtrer : on l'ignore.
    const complete = to.picksAttendus === 1 ? to.pool.haut.length + to.pool.bas.length > 0 : to.pool.haut.length > 0 && to.pool.bas.length > 0;
    const liste = complete ? poolParJoueur(etat, rounds, premierTour, noms, to) : null;
    return liste ? [liste] : [];
  });
  return { lu: etat.maintenant, listes };
}

/**
 * Les listes encore fiables. Une liste lue alors que des matchs du tour
 * précédent restaient à jouer est périmée dès que ce tour commence chez nous :
 * un vainqueur surprise n'y figure pas. Il faut alors relire. Le premier tour
 * n'a pas de tour précédent : sa liste reste valable.
 */
export function listesFiables(listes: PoolLocalGT[], rounds: string[], r0: number): { listes: PoolLocalGT[]; perimee: boolean } {
  const fiables = listes.filter(
    (l) => !(rounds.indexOf(l.roundLocal) > 0 && rounds.indexOf(l.roundLocal) <= r0 && Object.values(l.parJoueur).some((j) => j.enAttente)),
  );
  return { listes: fiables, perimee: listes.some((l) => l.roundLocal === rounds[r0] && !fiables.includes(l)) };
}

/** Ce joueur est-il dans la liste de ce tour ? Vrai si aucune liste n'est connue pour ce tour. */
export function dansListe(listes: PoolLocalGT[], playerId: string, round: string): boolean {
  const l = listes.find((x) => x.roundLocal === round);
  return !l || l.parJoueur[playerId] !== undefined;
}

/** Peut-on le picker à ce tour ? Dans la liste ET pas déjà pické chez eux à un autre tour. */
export function accepteGT(listes: PoolLocalGT[], playerId: string, round: string): boolean {
  const l = listes.find((x) => x.roundLocal === round);
  return !l || l.parJoueur[playerId]?.dejaPicke === false;
}
