/**
 * RÉSOLUTION DE L'ELO D'UN JOUEUR — CASCADE À TROIS NIVEAUX
 *
 *   1. Tennis Abstract (table `ta_elo`), rapproché par le nom (lib/matching.ts)
 *   2. Elo maison (colonnes `elo_*` de `tn_players`), calculé sur les seuls
 *      tournois importés ici — donc bruité, mais mieux que rien
 *   3. Elo par défaut, pour un joueur inconnu des deux sources
 *
 * Chaque joueur porte la SOURCE de son Elo : un joueur fort affiché en
 * « défaut », ou avec un Elo visiblement faux, signale une correspondance de
 * nom à corriger dans `ta_name_exceptions` (cf. écran Picks).
 *
 * Lectures en clé anon (policy `for select to anon`, cf. migration 0002) :
 * ce module ne contient aucune écriture. Le rafraîchissement des Elo vit
 * dans `db/elo-refresh.ts`, en service role.
 */

import { supabaseAnon } from './anon';
import { eloDepuisRang, eloEffectif } from '@/lib/elo';
import { indexerAlias, type LigneAlias } from '@/lib/eloMaisonAlias';
import { departagerHomonymes, ELO_DEFAUT_MAISON } from '@/lib/eloMaisonIdentites';
import { completerRangsParNom } from '@/lib/eloMaisonRangs';
import {
  chercherCorrespondance,
  construireIndex,
  normaliserNom,
  type IndexTa,
} from '@/lib/matching';
import type { Tour } from '@/lib/types';

/**
 * Elo de dernier recours. Volontairement distinct de `ELO_DEFAUT` (1500,
 * lib/elo.ts) qui est le point de DÉPART d'un Elo calculé match par match :
 * ici il s'agit d'estimer le niveau d'un joueur de circuit inconnu des deux
 * sources, plus proche de la moyenne du tableau que d'un débutant.
 */
export const ELO_DEFAUT_RESOLU = 1650;

/** Poids de la surface dans l'Elo effectif — identique à celui du moteur. */
export const POIDS_SURFACE = 0.6;

/**
 * `ambigu` : plusieurs joueurs Tennis Abstract portent ce nom et la source ne
 * permet pas de trancher. La valeur affichée est alors un repli (maison, ou
 * défaut), mais elle est signalée comme telle — cf. `chercherCorrespondance`.
 */
export type SourceElo = 'ta' | 'maison' | 'defaut' | 'ambigu';

export type SurfaceElo = 'hard' | 'clay' | 'grass';

export interface TaEloRow {
  ta_name: string;
  ta_name_normalized: string;
  ta_slug: string;
  country: string | null;
  tour: 'atp' | 'wta';
  elo_overall: number | string | null;
  elo_hard: number | string | null;
  elo_clay: number | string | null;
  elo_grass: number | string | null;
  atp_rank: number | null;
  updated_at: string | null;
  /** Elo maison seulement (tn_elo_maison) : matchs joués et jour du dernier match. */
  n?: number | null;
  dernier_jour?: number | null;
}

/** Ce dont la résolution a besoin côté `tn_players`. */
export interface JoueurAResoudre {
  id: string;
  name: string;
  /** Pays (code à 3 lettres) : départage des homonymes dans l'Elo maison. */
  country?: string | null;
  rank?: number | null;
  elo_overall?: number | string | null;
  elo_hard?: number | string | null;
  elo_clay?: number | string | null;
  elo_grass?: number | string | null;
}

/**
 * D'où viennent les lignes de l'index : le relevé Tennis Abstract (`ta_elo`) ou l'Elo maison
 * (`tn_elo_maison`, SOURCE_ELO=maison). Distinct de `SourceElo` : une ligne maison est
 * rapprochée exactement comme une ligne TA, donc sa source reste `ta` ; c'est `base` qui dit
 * laquelle des deux a servi.
 */
export type BaseElo = 'ta' | 'maison';

export interface ElosResolus {
  /** Base d'Elo de l'index qui a servi (affichage : « Elo maison » ou « Tennis Abstract »). */
  base: BaseElo;
  eloOverall: number;
  eloHard: number;
  eloClay: number;
  eloGrass: number;
  source: SourceElo;
  /** Nom Tennis Abstract retenu — permet de repérer une mauvaise correspondance. */
  taName: string | null;
  /** Slug Tennis Abstract retenu — identité exacte du joueur apparié. */
  taSlug: string | null;
  /** Clé ayant permis le rapprochement (diagnostic). */
  via: string | null;
  /** Rang officiel publié par Tennis Abstract, quand il est connu. */
  rangTa: number | null;
  /**
   * Homonymes non départageables, quand `source === 'ambigu'`. Chacun est un
   * `ta_slug` candidat à déclarer dans `ta_name_exceptions`.
   */
  candidats: { slug: string; nom: string; elo: number | null }[];
  /** D'où vient la valeur quand la source TA n'a pas pu être utilisée. */
  repli: 'maison' | 'defaut' | null;
}

export type IndexElo = IndexTa<TaEloRow> & {
  /** Absent = Tennis Abstract. */
  base?: BaseElo;
  /** Elo d'un joueur inconnu de cet index ; absent = `ELO_DEFAUT_RESOLU` (échelle TA). */
  eloDefaut?: number;
  /**
   * Alias d'identité (Elo maison, table tn_elo_maison_alias) : id du joueur de l'app -> sa
   * ligne d'Elo. Passe AVANT le rapprochement par le nom (cf. lib/eloMaisonAlias.ts).
   */
  parIdJoueur?: Map<string, TaEloRow>;
};

/** Index vide : aucun Elo TA disponible (table non encore peuplée). */
export const INDEX_ELO_VIDE: IndexElo = {
  parSlug: new Map(),
  parVariante: new Map(),
  exceptions: new Map(),
};

function num(v: number | string | null | undefined): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Source des Elo de l'app : `ta` (défaut) ou `maison` (variable SOURCE_ELO). */
export function sourceEloConfiguree(): 'ta' | 'maison' {
  return process.env.SOURCE_ELO?.trim().toLowerCase() === 'maison' ? 'maison' : 'ta';
}

/** 42P01 (Postgres) / PGRST205 (cache PostgREST) : table pas encore créée. */
function tableAbsente(code: string | undefined): boolean {
  return code === '42P01' || code === 'PGRST205';
}

/**
 * Charge les Elo Tennis Abstract d'un circuit et construit l'index de
 * rapprochement (exceptions comprises).
 *
 * Ne lève pas si les tables n'existent pas encore : la migration 0002 peut
 * ne pas avoir été jouée, l'app doit continuer de fonctionner sur les Elo
 * maison. Toute autre erreur remonte.
 */
export async function chargerIndexElo(
  tour: Tour,
  /** Source demandée ; par défaut celle de l'app (SOURCE_ELO). Les statistiques comparent les deux. */
  base: BaseElo = sourceEloConfiguree(),
): Promise<IndexElo> {
  const sb = supabaseAnon();
  const t = tour.toLowerCase() as 'atp' | 'wta';

  // Elo maison (recherche/elo-maison, table tn_elo_maison) : même forme de ligne que
  // ta_elo, colonnes déjà transformées pour que le mélange 0,6/0,4 de l'app reproduise
  // ses probabilités. Activé par SOURCE_ELO=maison ; repli sur Tennis Abstract si la
  // table est absente ou vide. Les exceptions de noms visent des slugs TA : non reprises.
  if (base === 'maison') {
    const avecCache = process.env.NODE_ENV !== 'test';
    const enCache = avecCache ? CACHE_INDEX_MAISON.get(t) : undefined;
    if (enCache && enCache.expire > Date.now()) return enCache.index;
    const index = await chargerIndexMaison(sb, t);
    if (index) {
      if (avecCache) CACHE_INDEX_MAISON.set(t, { expire: Date.now() + DUREE_CACHE_INDEX_MS, index });
      return index;
    }
  }

  const [elos, exceptions] = await Promise.all([
    sb
      .from('ta_elo')
      .select(
        'ta_name, ta_name_normalized, ta_slug, country, tour, elo_overall, elo_hard, elo_clay, elo_grass, atp_rank, updated_at',
      )
      .eq('tour', t),
    sb
      .from('ta_name_exceptions')
      .select('atp_name_normalized, ta_name_normalized, ta_slug, tour')
      .eq('tour', t),
  ]);

  // 42P01 : relation inexistante — migration 0002 pas encore appliquée.
  if (elos.error) {
    if (elos.error.code === '42P01') return INDEX_ELO_VIDE;
    throw new Error(`ta_elo : ${elos.error.message}`);
  }
  if (exceptions.error && exceptions.error.code !== '42P01') {
    throw new Error(`ta_name_exceptions : ${exceptions.error.message}`);
  }

  return construireIndex(
    (elos.data ?? []) as TaEloRow[],
    exceptions.data ?? [],
  );
}

/**
 * Les quatre Elo d'un joueur, résolus selon la cascade, avec leur source.
 */
export function resoudreElos(
  joueur: JoueurAResoudre,
  index: IndexElo = INDEX_ELO_VIDE,
): ElosResolus {
  const base: BaseElo = index.base ?? 'ta';
  let corr = chercherCorrespondance(index, joueur.name);

  // Alias d'identité déclaré pour ce joueur : sa ligne d'Elo est connue, pas de devinette par le nom.
  const alias = index.parIdJoueur?.get(joueur.id);
  if (alias) corr = { statut: 'trouve', ligne: alias, via: 'alias', exception: true };

  // Homonymes que le pays ou le poids des lignes (matchs joues, dernier match) departagent
  // sans equivoque (Elo maison) : cf. lib/eloMaisonIdentites.ts. Les cas douteux restent ambigus.
  if (corr.statut === 'ambigu') {
    const choisi = departagerHomonymes(corr.candidats, joueur.country, Math.floor(Date.now() / 86400000));
    if (choisi) corr = { statut: 'trouve', ligne: choisi, via: `${corr.via}+departage`, exception: false };
  }

  // 1. Tennis Abstract
  if (corr.statut === 'trouve') {
    const taOverall = num(corr.ligne.elo_overall);
    if (taOverall !== null) {
      return {
        base,
        eloOverall: taOverall,
        eloHard: num(corr.ligne.elo_hard) ?? taOverall,
        eloClay: num(corr.ligne.elo_clay) ?? taOverall,
        eloGrass: num(corr.ligne.elo_grass) ?? taOverall,
        source: 'ta',
        taName: corr.ligne.ta_name,
        taSlug: corr.ligne.ta_slug,
        via: corr.via,
        rangTa: corr.ligne.atp_rank ?? null,
        candidats: [],
        repli: null,
      };
    }
  }

  // Homonymes non départageables : on N'EN CHOISIT AUCUN. La valeur vient du
  // repli, et la source reste `ambigu` pour que l'écran Picks le signale.
  const candidats =
    corr.statut === 'ambigu'
      ? corr.candidats.map((c) => ({
          slug: c.ta_slug,
          nom: c.ta_name,
          elo: num(c.elo_overall),
        }))
      : [];
  const source: SourceElo | null = corr.statut === 'ambigu' ? 'ambigu' : null;
  const via = corr.statut === 'ambigu' ? corr.via : null;

  // 2. Elo maison. À défaut d'Elo calculé, un Elo dérivé du classement reste
  //    une estimation maison — pas un défaut.
  //    Avec l'Elo maison (echelle propre), ni les colonnes de tn_players ni le classement ne
  //    sont a la meme echelle : un joueur absent de la table recoit le defaut de CETTE echelle.
  const maisonOverall =
    base === 'maison'
      ? null
      : (num(joueur.elo_overall) ?? (joueur.rank != null ? eloDepuisRang(joueur.rank) : null));
  if (maisonOverall !== null) {
    return {
      base,
      eloOverall: maisonOverall,
      eloHard: num(joueur.elo_hard) ?? maisonOverall,
      eloClay: num(joueur.elo_clay) ?? maisonOverall,
      eloGrass: num(joueur.elo_grass) ?? maisonOverall,
      source: source ?? 'maison',
      taName: null,
      taSlug: null,
      via,
      rangTa: null,
      candidats,
      repli: 'maison',
    };
  }

  // 3. Défaut
  const defaut = index.eloDefaut ?? ELO_DEFAUT_RESOLU;
  return {
    base,
    eloOverall: defaut,
    eloHard: defaut,
    eloClay: defaut,
    eloGrass: defaut,
    source: source ?? 'defaut',
    taName: null,
    taSlug: null,
    via,
    rangTa: null,
    candidats,
    repli: 'defaut',
  };
}

/** L'Elo d'un ensemble de joueurs, indexé par id. */
export function resoudreElosParJoueur(
  joueurs: JoueurAResoudre[],
  index: IndexElo = INDEX_ELO_VIDE,
): Record<string, ElosResolus> {
  const out: Record<string, ElosResolus> = {};
  for (const j of joueurs) out[j.id] = resoudreElos(j, index);
  return out;
}

export function eloDeSurface(e: ElosResolus, surface: SurfaceElo): number {
  return surface === 'clay' ? e.eloClay : surface === 'grass' ? e.eloGrass : e.eloHard;
}

/**
 * Elo EFFECTIF d'un joueur sur une surface : mélange surface/général au même
 * poids que la simulation. C'est la valeur affichée dans l'écran Picks.
 */
export function resoudreElo(
  joueur: JoueurAResoudre,
  surface: SurfaceElo,
  index: IndexElo = INDEX_ELO_VIDE,
): { valeur: number; source: SourceElo; taName: string | null } {
  const e = resoudreElos(joueur, index);
  return {
    valeur: eloEffectif(e.eloOverall, eloDeSurface(e, surface), POIDS_SURFACE),
    source: e.source,
    taName: e.taName,
  };
}

/** Elo effectif à partir d'une résolution déjà calculée. */
export function eloEffectifResolu(e: ElosResolus, surface: SurfaceElo): number {
  return eloEffectif(e.eloOverall, eloDeSurface(e, surface), POIDS_SURFACE);
}

/** Répartition des sources — alimente le compteur de l'écran Picks. */
export function compterSources(elos: Record<string, ElosResolus>): {
  ta: number;
  maison: number;
  defaut: number;
  ambigu: number;
  total: number;
} {
  const c = { ta: 0, maison: 0, defaut: 0, ambigu: 0, total: 0 };
  for (const e of Object.values(elos)) {
    c[e.source]++;
    c.total++;
  }
  return c;
}

/** Clé de correspondance d'un nom ATP — à coller dans `ta_name_exceptions`. */
export const cleDeNom = normaliserNom;

/* -------------------------------------------------------------------------- */
/*  Index Elo maison : chargement rapide + caches                              */
/* -------------------------------------------------------------------------- */

/**
 * L'index maison (~6 000 joueurs par circuit) est la plus lourde lecture de
 * l'app (un comptage, puis des pages de 1 000 lignes). Les notes ne changent
 * qu'une fois par jour (passage du cron), donc deux étages de cache :
 *   - les LIGNES sont gardées dans le cache de données de Next, partagé par
 *     toutes les instances du serveur : une instance qui démarre (premier
 *     écran du matin) ne relit plus toute la table ;
 *   - l'INDEX construit reste 10 min dans la mémoire de l'instance.
 * `viderCacheIndexElo` efface les deux après une mise à jour des notes ; une
 * autre instance peut garder les siennes 10 min de plus. Une écriture faite
 * hors de l'app (script, éditeur SQL) est vue au plus une heure plus tard.
 */
const DUREE_CACHE_INDEX_MS = 10 * 60 * 1000;
const DUREE_CACHE_LIGNES_S = 3600;
const ETIQUETTE_CACHE_ELO = 'elo-maison';
/** Sur `globalThis` : Next charge ce module une fois pour les écrans, une autre pour les routes. */
const memoire = globalThis as typeof globalThis & {
  __indexEloMaison?: Map<'atp' | 'wta', { expire: number; index: IndexElo }>;
};
const CACHE_INDEX_MAISON = (memoire.__indexEloMaison ??= new Map());

/** Le cache de données n'existe que dans le serveur Next (ni scripts Node, ni tests). */
const dansNext = () => Boolean(process.env.NEXT_RUNTIME) && process.env.NODE_ENV !== 'test';

/** Vide les deux caches : à appeler après toute mise à jour des notes (action ou route, jamais un affichage). */
export async function viderCacheIndexElo(): Promise<void> {
  CACHE_INDEX_MAISON.clear();
  if (!dansNext()) return;
  try {
    const { revalidateTag } = await import('next/cache');
    revalidateTag(ETIQUETTE_CACHE_ELO, { expire: 0 });
  } catch (e) {
    console.error('Cache des Elo non vidé :', (e as Error).message);
  }
}

const COLONNES_MAISON = [
  'ta_name', 'ta_name_normalized', 'ta_slug', 'country', 'tour', 'elo_overall', 'elo_hard', 'elo_clay', 'elo_grass',
  'atp_rank', 'updated_at', 'n', 'dernier_jour',
] as const;

interface LignesMaison {
  lignes: TaEloRow[];
  alias: LigneAlias[];
}

/** null si la table est absente ou vide (repli Tennis Abstract). */
async function chargerIndexMaison(sb: ReturnType<typeof supabaseAnon>, t: 'atp' | 'wta'): Promise<IndexElo | null> {
  const lues = (await lignesMaisonEnCache(sb, t)) ?? (await lireLignesMaison(sb, t, false));
  if (!lues) return null;
  return {
    ...construireIndex(lues.lignes, []),
    base: 'maison',
    eloDefaut: ELO_DEFAUT_MAISON[t],
    parIdJoueur: indexerAlias(lues.lignes, lues.alias),
  };
}

/**
 * Les lignes par le cache de données de Next, ou null s'il ne peut pas servir
 * (hors de Next, table vide, lecture incomplète) : l'appelant lit alors la base.
 * Rangées en tableaux de valeurs, sans le nom des colonnes : une entrée du
 * cache est limitée à 2 Mo.
 */
async function lignesMaisonEnCache(sb: ReturnType<typeof supabaseAnon>, t: 'atp' | 'wta'): Promise<LignesMaison | null> {
  if (!dansNext()) return null;
  try {
    const { unstable_cache } = await import('next/cache');
    const lire = unstable_cache(
      async (circuit: 'atp' | 'wta') => {
        const lues = await lireLignesMaison(sb, circuit, true);
        // Lever plutôt que garder « rien » une heure en cache.
        if (!lues) throw new Error('table absente ou vide');
        return {
          valeurs: lues.lignes.map((l) => COLONNES_MAISON.map((c) => l[c] ?? null)),
          alias: lues.alias,
        };
      },
      ['elo-maison-lignes-v1'],
      { tags: [ETIQUETTE_CACHE_ELO], revalidate: DUREE_CACHE_LIGNES_S },
    );
    const { valeurs, alias } = await lire(t);
    const lignes = valeurs.map(
      (v) => Object.fromEntries(COLONNES_MAISON.map((c, i) => [c, v[i]])) as unknown as TaEloRow,
    );
    return { lignes, alias };
  } catch (e) {
    console.error(`Elo maison (${t}) sans cache :`, (e as Error).message);
    return null;
  }
}

/**
 * Lit les notes, les rangs et les alias d'un circuit. `strict` : une lecture
 * annexe ratée (rangs, alias) lève au lieu d'être ignorée, pour ne jamais
 * mettre en cache un index incomplet.
 */
async function lireLignesMaison(
  sb: ReturnType<typeof supabaseAnon>,
  t: 'atp' | 'wta',
  strict: boolean,
): Promise<LignesMaison | null> {
  // PostgREST plafonne une réponse à 1000 lignes → pages, lues de front.
  const PAGE = 1000;
  const compte = await sb.from('tn_elo_maison').select('ta_slug', { count: 'exact', head: true }).eq('tour', t);
  if (compte.error) {
    if (tableAbsente(compte.error.code)) return null;
    throw new Error(`tn_elo_maison : ${compte.error.message}`);
  }
  const total = compte.count ?? 0;
  if (total === 0) return null;
  const nbPages = Math.ceil(total / PAGE);
  const [pages, alias] = await Promise.all([
    Promise.all(
      Array.from({ length: nbPages }, (_, i) =>
        sb
          .from('tn_elo_maison')
          .select(COLONNES_MAISON.join(', '))
          .eq('tour', t)
          .order('ta_slug')
          .range(i * PAGE, i * PAGE + PAGE - 1),
      ),
    ),
    chargerAlias(sb, t, strict),
  ]);
  const lignes: TaEloRow[] = [];
  for (const page of pages) {
    if (page.error) throw new Error(`tn_elo_maison : ${page.error.message}`);
    lignes.push(...((page.data ?? []) as unknown as TaEloRow[]));
  }
  if (lignes.length === 0) return null;
  await completerRangsDepuisTa(sb, t, lignes, strict);
  return { lignes, alias };
}

/**
 * Alias d'identité d'un circuit (tn_elo_maison_alias, migration 0030). Table absente (migration
 * pas encore jouée) ou illisible : aucun alias, le rapprochement par le nom fait tout, comme avant.
 */
async function chargerAlias(sb: ReturnType<typeof supabaseAnon>, t: 'atp' | 'wta', strict: boolean): Promise<LigneAlias[]> {
  const { data, error } = await sb.from('tn_elo_maison_alias').select('player_id, ta_slug').eq('tour', t).range(0, 4999);
  if (error) {
    if (tableAbsente(error.code)) return [];
    if (strict) throw new Error(`Alias d'Elo maison (${t}) : ${error.message}`);
    console.error(`Alias d'Elo maison (${t}) : ${error.message}`);
    return [];
  }
  return (data ?? []) as LigneAlias[];
}

/**
 * `tn_elo_maison` ne stocke pas le classement ATP (colonne `atp_rank` vide) : sans lui, aucun
 * joueur n'avait de rang et l'onglet Fantasy (paliers de classement) restait vide. On le
 * complète depuis `ta_elo` (relevé Tennis Abstract), par nom — cf. lib/eloMaisonRangs.ts.
 * Un échec de cette lecture ne bloque pas l'index : les joueurs restent simplement sans rang.
 */
async function completerRangsDepuisTa(
  sb: ReturnType<typeof supabaseAnon>,
  t: 'atp' | 'wta',
  lignes: TaEloRow[],
  strict: boolean,
): Promise<void> {
  if (!lignes.some((l) => l.atp_rank == null)) return;
  const { data, error } = await sb
    .from('ta_elo')
    .select('ta_name_normalized, atp_rank')
    .eq('tour', t)
    .not('atp_rank', 'is', null)
    .range(0, 4999);
  if (error) {
    if (strict) throw new Error(`Rangs ATP (ta_elo ${t}) : ${error.message}`);
    console.error(`Rangs ATP (ta_elo ${t}) : ${error.message}`);
    return;
  }
  completerRangsParNom(lignes, (data ?? []) as { ta_name_normalized: string; atp_rank: number | string | null }[]);
}
