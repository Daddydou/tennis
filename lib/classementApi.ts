/**
 * CLASSEMENT OFFICIEL lu dans l'API tennis (route ranking/singles). Module PUR.
 *
 * Sert aux paliers de la Fantasy (Top 20, 21-40, 41-70, 71 et au-delà). Les
 * joueurs y portent le même identifiant que dans les tableaux de l'API : pas de
 * rapprochement par nom, donc pas d'homonyme (les deux « X. Wang »).
 */

export interface ClassementApi {
  /** Date de publication (AAAA-MM-JJ). */
  date: string;
  /** Identifiant du joueur dans l'API (sans préfixe) → rang. */
  rangs: Record<string, number>;
}

/** En dessous, la réponse est tronquée (10 lignes par défaut) : on la refuse. */
const MIN_JOUEURS = 100;

/** Lève si la réponse n'est pas un classement complet : mieux vaut garder l'ancien. */
export function lireClassementApi(raw: unknown): ClassementApi {
  const lignes = (raw as { data?: unknown } | null)?.data;
  if (!Array.isArray(lignes)) throw new Error('réponse illisible');
  const rangs: Record<string, number> = {};
  let date = '';
  for (const l of lignes as { date?: unknown; position?: unknown; player?: { id?: unknown } | null }[]) {
    const id = l?.player?.id;
    const rang = Number(l?.position);
    if (id === null || id === undefined || !Number.isInteger(rang) || rang < 1) continue;
    rangs[String(id)] = rang;
    const jour = String(l.date ?? '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(jour) && jour > date) date = jour;
  }
  const n = Object.keys(rangs).length;
  if (n < MIN_JOUEURS) throw new Error(`${n} joueur(s) seulement`);
  if (!date) throw new Error('date de publication absente');
  return { date, rangs };
}
