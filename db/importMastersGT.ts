import type { SupabaseClient } from '@supabase/supabase-js';
import { estTournoiNextGen } from '@/lib/formatMatch';
import { construirePlanMasters, type PicksGT } from '@/lib/mastersImport';
import { JOUEURS_NEXT_GEN_2026, joueursACreer } from '@/lib/nextGen2026';
import { ecrireMasters, type ResumeImportMasters } from './importMasters';

/**
 * IMPORT D'UN MASTERS DEPUIS GAME TRACKER (l'application de Thomas) — orchestration, utilisée par le bouton
 * de l'écran d'import et par « Synchroniser » du Dashboard d'un Masters. Même travail que
 * `npm run import:masters` (scripts/importer-masters.mts), sans terminal.
 *
 * Écritures (seulement avec `ecrire`, après la session vérifiée par l'appelant) :
 *  - joueurs manquants des Next Gen (Kumstát, Schwärzler, Basile pour 2026), créés avec leur identifiant ATP ;
 *  - alias Elo des homonymes connus (D. Blanch = Darwin), jamais écrasé s'il existe ;
 *  - tournoi et matchs (db/importMasters.ts : idempotent, ne touche jamais à un résultat).
 * Aucune suppression. Un joueur déjà en base n'est jamais modifié.
 */

export interface ResumeImportGT extends ResumeImportMasters {
  gtId: string;
  nom: string;
  nextGen: boolean;
  poules: { A: string[]; B: string[] };
  /** Duels déjà connus, lisibles (« J1 · A : X – Y »). */
  duels: string[];
  joursManquants: ('J2' | 'J3')[];
  /** Joueurs créés (ou à créer en aperçu). */
  joueursCrees: string[];
  /** Alias Elo posés (ou à poser en aperçu). */
  aliasPoses: string[];
}

export type ResultatImportGT = { ok: true; resume: ResumeImportGT } | { ok: false; erreurs: string[] };

async function lire<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>, quoi: string): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(`${quoi} : ${error.message}`);
  return data as T;
}

export async function importerMastersDepuisGT(sb: SupabaseClient, picks: PicksGT, debut: string | null, ecrire: boolean): Promise<ResultatImportGT> {
  const tour = picks.tournoi.tour;
  const nextGen = estTournoiNextGen(picks.tournoi.nom);
  const joueurs = await lire<{ id: string; name: string }[]>(sb.from('tn_players').select('id, name').eq('tour', tour), 'tn_players');

  // Joueurs des Next Gen 2026 pas encore en base : ajoutés à la liste pour construire le plan, créés plus bas.
  const connus = nextGen && tour === 'ATP' && picks.tournoi.annee === 2026 ? JOUEURS_NEXT_GEN_2026 : [];
  const aCreer = joueursACreer(connus, new Set(joueurs.map((j) => j.id)));

  const plan = construirePlanMasters(picks, [...joueurs, ...aCreer.map((j) => ({ id: j.id, name: j.name }))]);
  if (!plan.ok) return { ok: false, erreurs: plan.erreurs };
  const p = plan.plan;

  // N'est créé que ce qui sert vraiment au plan (un joueur connu absent du tournoi n'est pas ajouté).
  const idsDuPlan = new Set([...p.poules.A, ...p.poules.B]);
  const creer = aCreer.filter((j) => idsDuPlan.has(j.id));
  const aliasVoulus = connus.filter((j) => j.taSlug && idsDuPlan.has(j.id));
  const aliasExistants = aliasVoulus.length
    ? await lire<{ player_id: string }[]>(
        sb.from('tn_elo_maison_alias').select('player_id').in('player_id', aliasVoulus.map((j) => j.id)),
        'tn_elo_maison_alias',
      )
    : [];
  const aliasManquants = aliasVoulus.filter((j) => !aliasExistants.some((a) => a.player_id === j.id));

  const nom = (id: string | null) => (id ? ([...joueurs, ...aCreer].find((j) => j.id === id)?.name ?? id) : '—');

  // Le tournoi n'existe pas encore : sa date de début est nécessaire pour le créer.
  const existant = await lire<{ id: string } | null>(
    sb.from('tn_tournaments').select('id').eq('external_id', p.tournoi.externalId).eq('tour', p.tournoi.tour).eq('year', p.tournoi.year).maybeSingle(),
    'tn_tournaments',
  );
  if (ecrire && !existant && !debut) return { ok: false, erreurs: ['La date du premier match est nécessaire pour créer le tournoi.'] };

  if (ecrire) {
    // Joueurs d'abord (les matchs les référencent), puis alias, puis tournoi.
    if (creer.length) {
      const { error } = await sb.from('tn_players').insert(creer.map((j) => ({ id: j.id, tour, name: j.name, full_name: j.name, country: j.country })));
      if (error) throw new Error(`tn_players (création) : ${error.message}`);
    }
    if (aliasManquants.length) {
      const { error } = await sb
        .from('tn_elo_maison_alias')
        .insert(aliasManquants.map((j) => ({ player_id: j.id, tour: tour.toLowerCase(), ta_slug: j.taSlug as string, note: 'Next Gen 2026 : homonyme départagé à la main' })));
      if (error) throw new Error(`tn_elo_maison_alias : ${error.message}`);
    }
  }

  const resume = await ecrireMasters(sb, p, debut, ecrire);
  return {
    ok: true,
    resume: {
      ...resume,
      gtId: picks.tournoi.id,
      nom: p.tournoi.name,
      nextGen,
      poules: { A: p.poules.A.map(nom), B: p.poules.B.map(nom) },
      duels: p.matchs.filter((m) => m.round.startsWith('J')).map((m) => `${m.round} · ${m.half === 'top' ? 'A' : 'B'} : ${nom(m.player1Id)} – ${nom(m.player2Id)}`),
      joursManquants: p.joursManquants,
      joueursCrees: creer.map((j) => j.name),
      aliasPoses: aliasManquants.map((j) => `${j.name} → ${j.taSlug}`),
    },
  };
}
