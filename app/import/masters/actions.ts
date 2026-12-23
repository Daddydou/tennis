'use server';

import { revalidatePath } from 'next/cache';
import { sessionValide } from '@/auth/garde';
import { lireGameTrackerMasters, type LectureMasters } from '@/app/tournoi/[id]/mastersGTActions';
import { importerMastersDepuisGT, type ResumeImportGT } from '@/db/importMastersGT';
import { idGameTrackerDuTournoi } from '@/db/mastersGT';
import { supabaseAdmin } from '@/db/server';
import { lirePicksBrutGT, listerTournoisPicks } from '@/externe/gameTrackerPicksClient';

/**
 * IMPORTER / SYNCHRONISER UN MASTERS DEPUIS L'APPLICATION DE THOMAS (Game Tracker) — depuis l'écran d'import
 * et depuis le Dashboard d'un Masters. TOUJOURS protégées par la session, TOUJOURS déclenchées par un bouton.
 *
 * Aucun envoi à Game Tracker ici : ce sont des lectures (GET) ; les choix de picks se font dans l'application de
 * Thomas, et on les recopie. Le seul POST du projet reste « Envoyer sur Game Tracker » (voir CLAUDE.md).
 *
 *  - lister : les tournois à 8 joueurs que Game Tracker propose, avec « déjà importé ? » ;
 *  - importer : crée le tournoi (poules, duels de la journée 1, demies, finale), les joueurs manquants des
 *    Next Gen et l'alias Elo des homonymes ; aperçu possible, rien n'est écrit dans ce cas ;
 *  - synchroniser : relit le tournoi déjà importé (ajoute les duels des journées 2 et 3 dès que Game Tracker les
 *    donne, sans jamais toucher à un résultat) PUIS recopie les picks de tous (même geste que « Lire Game Tracker »).
 */

const ID_GT = /^[A-Za-z0-9_-]{1,80}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const REFUS = { ok: false as const, erreur: 'Session expirée : reconnecte-toi.' };

export interface TournoiMastersGT {
  id: string;
  nom: string;
  tour: string;
  annee: number;
  statut: string;
  /** Identifiant chez nous si le tournoi est déjà importé. */
  interneId: string | null;
}

export type ResultatListeMasters = { ok: true; tournois: TournoiMastersGT[] } | { ok: false; erreur: string };

export type ResultatImportMasters =
  | { ok: true; resume: ResumeImportGT; tournamentId: string | null; lecture: LectureMasters | null }
  | { ok: false; erreur: string; details?: string[] };

/** Les tournois à 8 joueurs de Game Tracker (un Masters), avec leur état chez nous. */
export async function listerMastersGT(): Promise<ResultatListeMasters> {
  if (!(await sessionValide())) return REFUS;
  try {
    const tous = (await listerTournoisPicks()).filter((t) => t.drawSize === 8);
    const sb = supabaseAdmin();
    const { data, error } = tous.length
      ? await sb.from('tn_tournaments').select('id, external_id').in('external_id', tous.map((t) => `gt:${t.id}`))
      : { data: [], error: null };
    if (error) return { ok: false, erreur: `tn_tournaments : ${error.message}` };
    const interne = new Map((data ?? []).map((r) => [r.external_id as string, r.id as string]));
    return {
      ok: true,
      tournois: tous.map((t) => ({ id: t.id, nom: t.nom, tour: t.tour, annee: t.annee, statut: t.statut, interneId: interne.get(`gt:${t.id}`) ?? null })),
    };
  } catch (e) {
    return { ok: false, erreur: (e as Error).message };
  }
}

async function importerEtLire(gtId: string, debut: string | null, apercu: boolean): Promise<ResultatImportMasters> {
  const picks = await lirePicksBrutGT(gtId);
  const r = await importerMastersDepuisGT(supabaseAdmin(), picks, debut, !apercu);
  if (!r.ok) return { ok: false, erreur: 'Import impossible.', details: r.erreurs };
  const tournamentId = r.resume.tournamentId;
  if (apercu || !tournamentId) return { ok: true, resume: r.resume, tournamentId, lecture: null };

  // Le tournoi est en base : on recopie les picks de Game Tracker (miens et ceux des tours verrouillés).
  const lecture = await lireGameTrackerMasters(tournamentId);
  revalidatePath('/');
  revalidatePath('/import');
  revalidatePath(`/tournoi/${tournamentId}`, 'layout');
  return { ok: true, resume: r.resume, tournamentId, lecture };
}

/** Importe (ou met à jour) un Masters depuis son identifiant Game Tracker. `debut` = date du premier match (création seulement). */
export async function importerMastersGT(gtId: string, debut: string | null, apercu: boolean): Promise<ResultatImportMasters> {
  if (!(await sessionValide())) return REFUS;
  if (!ID_GT.test(gtId)) return { ok: false, erreur: 'Identifiant Game Tracker invalide.' };
  if (debut !== null && !DATE.test(debut)) return { ok: false, erreur: 'La date doit être AAAA-MM-JJ.' };
  try {
    return await importerEtLire(gtId, debut, apercu);
  } catch (e) {
    return { ok: false, erreur: (e as Error).message };
  }
}

/** « Synchroniser » depuis le Dashboard d'un Masters déjà importé : nouveaux duels + picks. */
export async function synchroniserMastersGT(tournamentId: string): Promise<ResultatImportMasters> {
  if (!(await sessionValide())) return REFUS;
  if (!/^[0-9a-f-]{36}$/i.test(tournamentId)) return { ok: false, erreur: 'Tournoi invalide.' };
  try {
    const gtId = await idGameTrackerDuTournoi(supabaseAdmin(), tournamentId);
    if (!gtId) return { ok: false, erreur: 'Ce tournoi n\'est pas relié à Game Tracker (importe-le depuis l\'écran d\'import).' };
    return await importerEtLire(gtId, null, false);
  } catch (e) {
    return { ok: false, erreur: (e as Error).message };
  }
}
