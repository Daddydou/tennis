'use server';

import { sessionValide } from '@/auth/garde';
import { supabaseAnon } from '@/db/anon';
import { getFantasy } from '@/db/fantasy';
import { chargerInterneFantasy } from '@/db/gameTrackerFantasy';
import { loadEngineData } from '@/db/queries';
import {
  evenementsProbables,
  trouverNotreTournoi,
  vueFantasyGT,
  type VueFantasyGT,
} from '@/lib/gameTrackerFantasy';
import { detailEnCopie, evenementsEnCopie } from './copieFantasyGT';

/**
 * Lit la Fantasy TENNIS de Game Tracker pour l'écran Fantasy d'un tournoi.
 * GET seulement chez eux, aucune écriture de nos picks ni de nos résultats.
 * Toujours déclenchée par un bouton, jamais à l'affichage de la page (la doc
 * de l'API le demande), et servie par une copie de 15 minutes (copieFantasyGT.ts).
 *
 * Server Action = POST : la garde de session est ici, pas dans le proxy.
 */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Détails d'événements lus au plus pour retrouver notre tournoi (limite : 60 requêtes/minute). */
const MAX_ESSAIS = 3;

export type LectureFantasyGT =
  | {
      ok: true;
      evenements: { id: string; nom: string; etat: string }[];
      /** L'événement affiché, ou null si aucun ne contient notre tournoi. */
      vue: VueFantasyGT | null;
      /** Quand ces données ont été lues chez Game Tracker (la copie peut avoir 15 minutes). */
      luA: string;
    }
  | { ok: false; erreur: string };

export async function lireFantasyGT(tournamentId: string, evenementId?: string): Promise<LectureFantasyGT> {
  if (!(await sessionValide())) return { ok: false, erreur: 'Non authentifié.' };
  if (!UUID.test(tournamentId)) return { ok: false, erreur: 'Identifiant de tournoi invalide.' };

  try {
    const [engine, liste] = await Promise.all([loadEngineData(tournamentId), evenementsEnCopie()]);
    const { evenements } = liste;
    if (!engine) return { ok: false, erreur: 'Tournoi introuvable.' };
    const interne = await chargerInterneFantasy(supabaseAnon(), engine);

    let lu: Awaited<ReturnType<typeof detailEnCopie>> | null = null;
    if (evenementId !== undefined) {
      // Choix explicite dans la liste : on l'affiche, même s'il ne contient pas notre tournoi.
      if (!evenements.some((e) => e.id === evenementId)) return { ok: false, erreur: 'Événement Fantasy inconnu.' };
      lu = await detailEnCopie(evenementId);
    } else {
      for (const e of evenementsProbables(interne, evenements).slice(0, MAX_ESSAIS)) {
        const d = await detailEnCopie(e.id);
        if (trouverNotreTournoi(interne, d.detail)) {
          lu = d;
          break;
        }
      }
    }

    // Nos espérances sont un plus : sans elles, le jeu de Game Tracker s'affiche quand même.
    const fantasy = lu
      ? await getFantasy(engine).catch((e: Error) => {
          console.error(`Fantasy (${tournamentId}) :`, e.message);
          return null;
        })
      : null;
    const esperances = new Map(Object.values(fantasy?.joueurs ?? {}).map((j) => [j.playerId, j.eTotal]));

    return {
      ok: true,
      evenements: evenements.map(({ id, nom, etat }) => ({ id, nom, etat })),
      vue: lu ? vueFantasyGT(lu.detail, interne, esperances) : null,
      luA: (lu ?? liste).luA,
    };
  } catch (e) {
    return { ok: false, erreur: (e as Error).message };
  }
}
