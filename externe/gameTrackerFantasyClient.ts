import { ErreurApiGT } from './gameTrackerPicksClient';
import {
  lireDetailFantasyGT,
  lireEvenementsFantasyGT,
  type DetailFantasyGT,
  type EvenementFantasyGT,
} from '@/lib/gameTrackerFantasy';

/**
 * CLIENT HTTP DE L'API « FANTASY » DE GAME TRACKER, partie TENNIS — GET
 * SEULEMENT (l'API n'a pas d'écriture). La partie NBA n'est pas utilisée.
 *
 * Dossier `externe/` : aucun import Next ni Supabase.
 *
 * CLÉ : la même que pour les picks, `GAMETRACKER_PICKS_KEY`, à laquelle l'admin
 * de Game Tracker a AJOUTÉ le droit `read:fantasy`. Lue au moment de
 * l'appel, jamais citée dans un message d'erreur (ni en-têtes, ni erreur
 * d'origine de `fetch`, ni texte de Game Tracker).
 */

export const BASE_GT_FANTASY = 'https://bowling-tracker-phi.vercel.app/api/v1/fantasy';

const DELAI_MS = 15_000;

/** Sens des `code` d'erreur de l'API (stables, faits pour être testés). */
const MESSAGES: Record<string, string> = {
  CLE_ABSENTE: 'la clé n’a pas été transmise.',
  CLE_INVALIDE: 'la clé GAMETRACKER_PICKS_KEY est inconnue.',
  CLE_REVOQUEE: 'la clé a été révoquée : en demander une nouvelle à l’admin.',
  CLE_EXPIREE: 'la clé a expiré : en demander une nouvelle à l’admin.',
  DROIT_ABSENT: 'ta clé n’a pas le droit de lire la Fantasy (read:fantasy). Vérifie que GAMETRACKER_PICKS_KEY est bien la clé « App de Daddy ».',
  CLE_SANS_JOUEUR: 'la clé n’est rattachée à aucun joueur.',
  JEU_INTERDIT: 'tu n’as plus accès au tennis chez Game Tracker.',
  EVENEMENT_INTROUVABLE: 'cet événement Fantasy n’existe pas (ou plus).',
};

function messageErreur(statut: number, code: unknown): string {
  if (typeof code === 'string' && Object.hasOwn(MESSAGES, code)) return MESSAGES[code];
  if (statut === 401) return 'clé absente, invalide, révoquée ou expirée.';
  if (statut === 403) return 'accès refusé.';
  if (statut === 429) return 'trop de requêtes (60 par minute).';
  if (statut >= 500) return 'erreur côté Game Tracker, réessaie plus tard.';
  return `HTTP ${statut}.`;
}

async function lire(chemin: string, faireFetch: typeof fetch): Promise<unknown> {
  const cle = process.env.GAMETRACKER_PICKS_KEY;
  if (!cle) throw new ErreurApiGT('GAMETRACKER_PICKS_KEY absente de l’environnement.');

  let res: Response;
  try {
    res = await faireFetch(`${BASE_GT_FANTASY}${chemin}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${cle}`, Accept: 'application/json' },
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(DELAI_MS),
    });
  } catch {
    // L'erreur d'origine peut citer la requête (donc la clé) : on ne la reprend pas.
    throw new ErreurApiGT('Fantasy Game Tracker : échec réseau.');
  }

  const json: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const code = typeof json === 'object' && json !== null ? (json as Record<string, unknown>).code : null;
    const retry = Number(res.headers.get('Retry-After'));
    const attente = res.status === 429 && Number.isFinite(retry) && retry > 0 ? retry : null;
    throw new ErreurApiGT(
      `Fantasy Game Tracker : ${messageErreur(res.status, code)}${attente ? ` Réessaie dans ${attente} s.` : ''}`,
      res.status,
      attente,
    );
  }
  if (json === null) throw new ErreurApiGT('Fantasy Game Tracker : réponse non JSON.', res.status);
  return json;
}

/** GET /tennis/evenements : du plus récent au plus ancien, terminés compris. */
export async function listerEvenementsFantasy(faireFetch: typeof fetch = fetch): Promise<EvenementFantasyGT[]> {
  return lireEvenementsFantasyGT(await lire('/tennis/evenements', faireFetch));
}

/** GET /tennis?evenement=<id> : tranches, candidats, équipes, points match par match. */
export async function detailEvenementFantasy(evenementId: string, faireFetch: typeof fetch = fetch): Promise<DetailFantasyGT> {
  return lireDetailFantasyGT(await lire(`/tennis?evenement=${encodeURIComponent(evenementId)}`, faireFetch));
}
