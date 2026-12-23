/**
 * FORMAT DE MATCH — module PUR (ni Next, ni Supabase).
 *
 * Deux formats existent dans l'app :
 *   - 'standard' : au meilleur des 3 sets de 6 jeux (tout le calendrier, Masters compris) ;
 *   - 'nextgen'  : Next Gen ATP Finals — au meilleur des 5 sets, chaque set se joue en 4 jeux
 *                  (jeu décisif à 3-3, donc score final 4-0, 4-1, 4-2 ou 4-3), jeu sans avantage.
 *
 * Les valeurs de ce fichier viennent d'un modèle point par point (voir
 * claude/analyse-next-gen-2026-format.md dans le Project) : serveur à 64 % de points gagnés,
 * vérifié par Monte-Carlo. Conclusions utiles :
 *   - le format ne favorise ni les serveurs ni les relanceurs : seul le niveau global compte ;
 *   - il resserre légèrement les probabilités vers 50 % (voir `pMatchNextGen`) ;
 *   - un set gagné rapporte moins d'écart de jeux (≈ 1,9 à 2,4 contre 3,2 à 4,2 sur 6 jeux).
 *
 * ATTENTION Elo : l'Elo général sert de base (il est calibré sur des matchs normaux). Ne PAS appliquer
 * `ecartBo5` (appris sur les Grands Chelems) et ne PAS verser les matchs Next Gen dans l'Elo maison
 * (sets à 4 jeux, aucun point ATP).
 */

export type FormatMatch = 'standard' | 'nextgen';

export interface ReglesFormat {
  /** Sets à gagner pour remporter le match (2 = bo3, 3 = bo5). */
  setsGagnants: 2 | 3;
  /** Meilleur des 3 ou des 5 sets (pour distributionSets / pSetDepuisMatch). */
  bestOf: 3 | 5;
  /** Jeux nécessaires pour gagner un set (hors jeu décisif). */
  jeuxParSet: 6 | 4;
  /** Écart de jeux maximal sur un set gagné (6-0 = 6, 4-0 = 4). */
  margeMax: 6 | 4;
}

export const REGLES_FORMAT: Record<FormatMatch, ReglesFormat> = {
  standard: { setsGagnants: 2, bestOf: 3, jeuxParSet: 6, margeMax: 6 },
  nextgen: { setsGagnants: 3, bestOf: 5, jeuxParSet: 4, margeMax: 4 },
};

/** Le tournoi est-il un Next Gen ? (catégorie « nextgen » posée à la création du tournoi). */
export function formatDuTournoi(t: { category?: string | null } | null | undefined): FormatMatch {
  return t?.category === 'nextgen' ? 'nextgen' : 'standard';
}

/**
 * Le NOM d'un tournoi (Game Tracker, API tennis…) est-il celui des Next Gen ATP Finals ?
 * Sert à poser la catégorie « nextgen » à l'import, et à écarter ces matchs de l'Elo maison
 * (sets à 4 jeux, aucun point ATP : ils n'informent pas sur le niveau).
 */
export function estTournoiNextGen(nom: string | null | undefined): boolean {
  return /next\s*-?\s*gen/i.test(nom ?? '');
}

/** Probabilité de gagner un match dans CE format, depuis celle d'un match normal (celle que donne l'Elo). */
export function pMatchSelonFormat(pStandard: number, format: FormatMatch): number {
  return format === 'nextgen' ? pMatchNextGen(pStandard) : pStandard;
}

/**
 * Probabilité de gagner un match Next Gen, sachant la probabilité de le gagner en match normal
 * (celle que donne l'Elo). Points tirés du modèle (service à 64 %) : le format compresse un peu
 * vers 50 % (80 % -> 78,7 % ; 90 % -> 88,8 %). Interpolation linéaire, symétrique autour de 50 %.
 */
const POINTS_CONVERSION: [number, number][] = [
  [0.5, 0.5],
  [0.55, 0.547],
  [0.6, 0.595],
  [0.65, 0.642],
  [0.7, 0.69],
  [0.75, 0.738],
  [0.8, 0.787],
  [0.85, 0.837],
  [0.9, 0.888],
  [1, 1],
];

export function pMatchNextGen(pStandard: number): number {
  const p = Math.min(1, Math.max(0, pStandard));
  if (p < 0.5) return 1 - pMatchNextGen(1 - p);
  for (let i = 1; i < POINTS_CONVERSION.length; i++) {
    const [x1, y1] = POINTS_CONVERSION[i];
    if (p <= x1) {
      const [x0, y0] = POINTS_CONVERSION[i - 1];
      return y0 + ((p - x0) / (x1 - x0)) * (y1 - y0);
    }
  }
  return 1;
}

/**
 * Espérance de l'écart de jeux sur un SET GAGNÉ à 4 jeux (de 4-3 = +1 à 4-0 = +4), en fonction de
 * la probabilité de gagner le set. Ajustement du modèle (erreur max ≈ 0,08 jeu).
 */
export function eNetGamesParSetGagneNextGen(pSet: number): number {
  const p = Math.min(1, Math.max(0, pSet));
  return 0.977 * p * p - 0.137 * p + 1.75;
}

/**
 * Un set à 4 jeux est-il allé à son terme ? 4-0, 4-1, 4-2 ou 4-3 (jeu décisif à 3-3).
 * Sert à écarter, sur un abandon, le set interrompu en cours de route.
 */
export function setTermineNextGen(a: number, b: number): boolean {
  const haut = Math.max(a, b);
  const bas = Math.min(a, b);
  return haut === 4 && bas <= 3;
}
