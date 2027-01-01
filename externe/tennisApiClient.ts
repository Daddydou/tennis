/**
 * CLIENT HTTP — API Tennis (Matchstat, abonnement RapidAPI).
 *
 * GET seulement, trois routes : le calendrier des tournois, le tableau d'un
 * tournoi et le classement officiel en simple. La clé (RAPIDAPI_KEY) est passée par l'appelant, lue
 * dans l'environnement côté serveur ; elle n'apparaît jamais dans une erreur,
 * un journal ni une réponse.
 *
 * QUOTA. Plan Basic : 50 requêtes PAR JOUR, plafond strict (429 au-delà,
 * jusqu'au lendemain). Un tableau = 1 requête, résultats et cotes compris.
 * C'est pourquoi le calendrier est mis en cache par l'appelant et la mise à
 * jour automatique espacée (lib/importAutoRegles.ts).
 *
 * DÉBIT. Le même plan limite aussi les requêtes PAR SECONDE, et répond 429 là
 * encore : `requeteApi` attend alors un peu et recommence, sans conclure que
 * le quota du jour est vide.
 *
 * Sans Next ni Supabase : `init` laisse l'appelant ajouter ses options de
 * cache (`next: { revalidate }`).
 */

import { HOTE_API, type TableauApi, type TournoiApi } from '@/lib/extract/matchstat';

const DELAI_MS = 20_000;

export class ErreurApiTennis extends Error {
  constructor(
    message: string,
    readonly statut: number | null,
  ) {
    super(message);
    this.name = 'ErreurApiTennis';
  }
}

export interface ReponseApi<T> {
  donnees: T;
  /** Requêtes restantes sur le quota du jour (en-tête RapidAPI), si fourni. */
  quotaRestant: number | null;
}

/**
 * Dernier quota restant connu (en-tete x-ratelimit-requests-remaining de la derniere reponse),
 * partage par tout ce qui appelle l'API dans le meme processus : les tableaux et l'Elo maison
 * (db/eloMaison.ts) se partagent les 50 requetes du jour. `null` = inconnu. Le passage du cron
 * le remet a `null` en debut de passage (un processus Vercel chaud peut en servir plusieurs).
 */
export const quotaApi: { restant: number | null } = { restant: null };

/** Attentes avant chaque nouvel essai quand la limite PAR SECONDE est dépassée. */
const ATTENTES_DEBIT_MS = [1_100, 2_200, 3_300];

/** Vrai si un 429 vient de la limite par seconde (le quota du jour, lui, n'est pas en cause). */
export function estLimiteDebit(statut: number, corps: string): boolean {
  return statut === 429 && /per second/i.test(corps);
}

/**
 * GET vers l'API, avec nouvel essai si (et seulement si) la limite par seconde est dépassée.
 * Un 429 de quota du jour est rendu tel quel, sans insister. Le corps reste lisible par l'appelant.
 */
export async function requeteApi(cle: string, chemin: string, init?: RequestInit & { next?: unknown }): Promise<Response> {
  for (let essai = 0; ; essai++) {
    const res = await fetch(`https://${HOTE_API}${chemin}`, {
      ...init,
      headers: { 'X-RapidAPI-Key': cle, 'X-RapidAPI-Host': HOTE_API },
      signal: AbortSignal.timeout(DELAI_MS),
    });
    const attente = ATTENTES_DEBIT_MS[essai];
    if (res.status !== 429 || attente === undefined) return res;
    if (!estLimiteDebit(res.status, await res.clone().text().catch(() => ''))) return res;
    await new Promise((ok) => setTimeout(ok, attente));
  }
}

async function appeler<T>(cle: string, chemin: string, init?: RequestInit & { next?: unknown }): Promise<ReponseApi<T>> {
  if (!cle) throw new ErreurApiTennis('RAPIDAPI_KEY absente : la clé se configure dans Vercel et .env.local.', null);
  let res: Response;
  try {
    res = await requeteApi(cle, chemin, init);
  } catch (e) {
    throw new ErreurApiTennis(`API tennis injoignable : ${(e as Error).message}`, null);
  }
  const restant = Number(res.headers.get('x-ratelimit-requests-remaining') ?? NaN);
  const quotaRestant = Number.isFinite(restant) ? restant : null;
  if (quotaRestant !== null) quotaApi.restant = quotaRestant;
  if (!res.ok) {
    const corps = (await res.text().catch(() => '')).slice(0, 200);
    const raison = estLimiteDebit(res.status, corps)
      ? 'trop de requêtes à la fois — réessayer dans quelques secondes'
      : res.status === 429
        ? 'quota du jour atteint (50 requêtes) — réessayer demain'
        : res.status === 401 || res.status === 403
          ? 'clé refusée ou route hors abonnement'
          : `HTTP ${res.status}`;
    throw new ErreurApiTennis(`API tennis : ${raison}. ${corps}`.trim(), res.status);
  }
  return { donnees: (await res.json()) as T, quotaRestant };
}

/** Tournois de la semaine en cours, tous niveaux (filtrer avec `estCircuitPrincipal`). */
export function calendrierActif(cle: string, init?: RequestInit & { next?: unknown }) {
  return appeler<{ data?: TournoiApi[] }>(cle, '/tennis/v2/calendar/active', init);
}

/**
 * Calendrier d'une saison pour un circuit (tous niveaux, ITF compris : à
 * filtrer). Préféré à `calendrierActif`, qui ne montre que la semaine en
 * cours : les tableaux sortent le vendredi ou le samedi, AVANT la semaine du
 * tournoi, et c'est là qu'on veut pouvoir les importer.
 */
export function calendrierAnnee(cle: string, type: 'atp' | 'wta', annee: number, init?: RequestInit & { next?: unknown }) {
  return appeler<TournoiApi[] | { data?: TournoiApi[] }>(cle, `/tennis/v2/${type}/tournament/calendar/${annee}`, init);
}

/** Tableau complet d'un tournoi (places d'attente « TBA » et exemptions comprises). */
export function tableauTournoi(cle: string, type: 'atp' | 'wta', nom: string, annee: number) {
  return appeler<TableauApi>(
    cle,
    `/tennis/v2/tournament/${type}/${encodeURIComponent(nom)}/${annee}/draws?fullBracket=true`,
    { cache: 'no-store' },
  );
}

/** Classement officiel en simple, 500 premiers (1 requête ; 500 = maximum de l'API par page). */
export function classementSimple(cle: string, type: 'atp' | 'wta') {
  return appeler<unknown>(cle, `/tennis/v2/${type}/ranking/singles?pageSize=500&pageNo=1`, { cache: 'no-store' });
}
