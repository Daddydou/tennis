/**
 * SIMULATION MONTE CARLO DU TOURNOI — points des picks. Cf. l'en-tete de
 * lib/montecarlo.ts, point d'entree qui reexporte ce fichier.
 */

import { ECHELLE_ELO, pVictoire, PROBABILITE_ELO_SEULE, type ProbabiliteMatch } from './elo';
import { POINTS_VICTOIRE, POINTS_PAR_NET_SET } from './scoring';
import {
  pSetDepuisMatch,
  eNetGamesParSetGagne,
  type Esperances,
} from './optimizer';
import type { Match, Player } from './types';

/** Place vide du tableau (bye). */
const VIDE = -1;

/** Generateur pseudo-aleatoire deterministe (pour des runs reproductibles). */
export function creerRandom(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Tire un score de match au hasard selon les Elo, et retourne les points
 * marques par chacun selon le bareme du jeu.
 *
 * `echelle` : voir ECHELLE_ELO (lib/elo.ts). Omise, c'est celle du moteur —
 * elle n'est surchargee que par les ecrans de calibration.
 *
 * `pMatchOverride` : probabilite de match DEJA DECIDEE par l'appelant (Elo
 * seul ou blend Elo/cotes, cf. `simulerTournoi` ci-dessous), qui remplace
 * alors `pVictoire(eloA, eloB, echelle)` — tout le reste (set, score) en
 * decoule exactement comme avant, seule l'entree change.
 */
export function simulerMatch(
  eloA: number,
  eloB: number,
  bestOf: 3 | 5,
  rnd: () => number,
  echelle: number = ECHELLE_ELO,
  pMatchOverride?: number
): { gagnantEstA: boolean; ptsA: number; ptsB: number } {
  const pm = pMatchOverride ?? pVictoire(eloA, eloB, echelle);
  jouerDuel(preparerDuel(pm, bestOf), rnd, SCORE);
  return { gagnantEstA: SCORE.gagnantEstA, ptsA: SCORE.ptsA, ptsB: SCORE.ptsB };
}

/**
 * Tout ce qu'un duel a de CONSTANT d'une simulation a l'autre : P(set) et la
 * distribution des jeux d'un set gagne, pour chaque camp. Les calculer
 * (inversion de P(match), exponentielles) coute cent fois plus que de tirer un
 * score : `simulerTournoi` le fait donc UNE fois par duel, pas a chaque tirage.
 */
interface Duel {
  ps: number;
  seuil: number;
  poidsA: number[];
  totalA: number;
  poidsB: number[];
  totalB: number;
}

function preparerDuel(pm: number, bestOf: 3 | 5): Duel {
  // Issue IMPOSÉE (probabilité exactement 0 ou 1, seul le simulateur « et
  // si » du Fantasy en produit) : `pSetDepuisMatch` borne P(set) à
  // [0.01, 0.99], si bien qu'un joueur « forcé perdant » gagnerait encore
  // un match sur quelques milliers. Le modèle (Elo, cotes) ne rend jamais
  // exactement 0 ou 1 : ce chemin ne change rien aux simulations de production.
  const ps = pm >= 1 ? 1 : pm <= 0 ? 0 : pSetDepuisMatch(pm, bestOf);
  const poidsA = poidsNetGames(ps);
  const poidsB = poidsNetGames(1 - ps);
  const somme = (p: number[]) => p.reduce((a, b) => a + b, 0);
  return {
    ps,
    seuil: Math.floor(bestOf / 2) + 1,
    poidsA,
    totalA: somme(poidsA),
    poidsB,
    totalB: somme(poidsB),
  };
}

interface ScoreDuel {
  gagnantEstA: boolean;
  ptsA: number;
  ptsB: number;
}
/** Resultat reutilise d'un tirage a l'autre : pas d'objet cree par match simule. */
const SCORE: ScoreDuel = { gagnantEstA: false, ptsA: 0, ptsB: 0 };

function jouerDuel(d: Duel, rnd: () => number, sortie: ScoreDuel): void {
  let setsA = 0;
  let setsB = 0;
  let gamesA = 0; // net games sur sets gagnes par A
  let gamesB = 0;

  while (setsA < d.seuil && setsB < d.seuil) {
    if (rnd() < d.ps) {
      setsA += 1;
      gamesA += tirerParmi(d.poidsA, d.totalA, rnd);
    } else {
      setsB += 1;
      gamesB += tirerParmi(d.poidsB, d.totalB, rnd);
    }
  }

  const gagnantEstA = setsA > setsB;
  sortie.gagnantEstA = gagnantEstA;
  sortie.ptsA =
    (gagnantEstA ? POINTS_VICTOIRE : 0) +
    Math.max(0, setsA - setsB) * POINTS_PAR_NET_SET +
    Math.max(0, gamesA);
  sortie.ptsB =
    (!gagnantEstA ? POINTS_VICTOIRE : 0) +
    Math.max(0, setsB - setsA) * POINTS_PAR_NET_SET +
    Math.max(0, gamesB);
}

/**
 * Poids des differentiels de jeux 1 a 6 d'un set gagne.
 * Distribution empirique ATP : 6-4 et 6-3 sont les plus frequents,
 * 6-0 et 7-6 plus rares. On decale selon la domination attendue.
 */
function poidsNetGames(pSet: number): number[] {
  const moyenne = eNetGamesParSetGagne(pSet);
  // Distribution discrete sur {1,2,3,4,5,6} centree sur la moyenne
  return [1, 2, 3, 4, 5, 6].map((d) => Math.exp(-Math.pow(d - moyenne, 2) / 2.5));
}

function tirerParmi(poids: number[], total: number, rnd: () => number): number {
  let r = rnd() * total;
  for (let i = 0; i < poids.length; i++) {
    r -= poids[i];
    if (r <= 0) return i + 1;
  }
  return 2;
}

/** Tire le differentiel de jeux d'un set gagne. */
export function tirerNetGames(pSet: number, rnd: () => number): number {
  const poids = poidsNetGames(pSet);
  return tirerParmi(poids, poids.reduce((a, b) => a + b, 0), rnd);
}

export interface ResultatMonteCarlo {
  /** E[points | pické au tour R], moyenne sur toutes les simulations. */
  esperances: Esperances;
  /** P(le joueur atteint ce tour). */
  presence: Record<string, Record<string, number>>;
  /**
   * P(le joueur remporte le tournoi).
   *
   * `presence` s'arrete a la finale : jouer la finale y figure, la gagner non.
   * On credite donc le dernier survivant de chaque simulation.
   */
  titres: Record<string, number>;
  simulations: number;
}

/**
 * Simule le tournoi N fois a partir du tirage initial.
 *
 * @param matches  Les matchs du tournoi (seul le premier tour sert de
 *                 point de depart : la suite est simulee).
 * @param players  Joueurs avec leurs Elo.
 * @param rounds   Ordre des tours.
 * @param n        Nombre de simulations (10000 par defaut).
 * @param echelle  Echelle de la courbe Elo -> proba (cf. ECHELLE_ELO). Omise,
 *                 c'est celle du moteur : seuls les ecrans de calibration la
 *                 surchargent, pour rejouer un tournoi sous une autre valeur.
 * @param probabiliteMatch  Point de branchement du blend Elo/cotes (cf.
 *                 lib/elo.ts `ProbabiliteMatch`, lib/cotes.ts
 *                 `creerBlendProduction`). Omise, c'est `PROBABILITE_ELO_SEULE`
 *                 — le comportement historique, Elo seul : les mesures de
 *                 calibration ne la surchargent jamais.
 */
export function simulerTournoi(
  matches: Match[],
  players: Record<string, Player>,
  rounds: string[],
  n = 10000,
  bestOf: 3 | 5 = 3,
  surface: 'hard' | 'clay' | 'grass' = 'clay',
  poidsSurface = 0.6,
  seed = 42,
  echelle: number = ECHELLE_ELO,
  probabiliteMatch: ProbabiliteMatch = PROBABILITE_ELO_SEULE
): ResultatMonteCarlo {
  const rnd = creerRandom(seed);

  const eloDe = (id: string): number => {
    const p = players[id];
    if (!p) return 1500;
    const s =
      surface === 'clay' ? p.eloClay : surface === 'grass' ? p.eloGrass : p.eloHard;
    return poidsSurface * s + (1 - poidsSurface) * p.eloOverall;
  };

  // Structure du tableau : pour chaque tour, la liste des affrontements
  // sous forme de paires de positions du tour precedent.
  const premier = rounds[0];
  const matchsPremier = matches
    .filter((m) => m.round === premier)
    .sort((a, b) => a.position - b.position);

  // Participants du premier tour, dans l'ordre des positions.
  // Un bye est represente par null : l'autre joueur passe automatiquement.
  const grille: (string | null)[] = [];
  for (const m of matchsPremier) {
    const [p1, p2] = m.players;
    grille.push(p1.isBye || !p1.id ? null : p1.id);
    grille.push(p2.isBye || !p2.id ? null : p2.id);
  }

  // Boucle chaude (des millions de matchs) : joueurs et tours y sont des
  // INDICES dans des tableaux plats, et chaque duel n'est prepare qu'une fois.
  // Les tirages se font dans le meme ordre qu'une version naive : a graine
  // egale, le resultat est identique au bit pres (cf. montecarloTournoi.test).
  const ids: string[] = [];
  const indiceDe = new Map<string, number>();
  const depart = grille.map((id) => {
    if (id === null) return VIDE;
    let i = indiceDe.get(id);
    if (i === undefined) {
      i = ids.length;
      ids.push(id);
      indiceDe.set(id, i);
    }
    return i;
  });
  const nbJ = ids.length;
  const nbR = rounds.length;
  const elos = ids.map(eloDe);
  const cumulPoints = new Float64Array(nbJ * nbR);
  const cumulPresence = new Float64Array(nbJ * nbR);
  const cumulTitres = new Float64Array(nbJ);

  // Prepare a la demande : la plupart des affiches possibles n'arrivent jamais.
  const duels: (Duel | undefined)[] = new Array(nbJ * nbJ);
  const duelDe = (a: number, b: number): Duel => {
    const cle = a * nbJ + b;
    const connu = duels[cle];
    if (connu) return connu;
    // `probabiliteMatch` recoit la probabilite Elo seule et peut la laisser
    // telle quelle (repli par defaut) ou la melanger a une cote pour CE duel.
    const pEloSeul = pVictoire(elos[a], elos[b], echelle);
    return (duels[cle] = preparerDuel(probabiliteMatch(ids[a], ids[b], pEloSeul), bestOf));
  };

  const actuels = new Int32Array(depart.length + 1);
  for (let sim = 0; sim < n; sim++) {
    actuels.set(depart);
    let taille = depart.length;

    for (let r = 0; r < nbR; r++) {
      let suivants = 0;
      for (let i = 0; i < taille; i += 2) {
        const a = actuels[i];
        const b = i + 1 < taille ? actuels[i + 1] : VIDE;

        // Bye : le joueur passe sans marquer de points
        if (a === VIDE || b === VIDE) {
          const passe = a === VIDE ? b : a;
          if (passe !== VIDE) cumulPresence[passe * nbR + r] += 1;
          actuels[suivants++] = passe;
          continue;
        }

        // Match reel
        cumulPresence[a * nbR + r] += 1;
        cumulPresence[b * nbR + r] += 1;
        jouerDuel(duelDe(a, b), rnd, SCORE);
        cumulPoints[a * nbR + r] += SCORE.ptsA;
        cumulPoints[b * nbR + r] += SCORE.ptsB;

        // Ecrit en place : `suivants` ne depasse jamais l'indice deja lu.
        actuels[suivants++] = SCORE.gagnantEstA ? a : b;
      }

      taille = suivants;
      if (taille <= 1) break;
    }

    // Dernier survivant = vainqueur du tournoi sur cette simulation.
    if (taille === 1 && actuels[0] !== VIDE) cumulTitres[actuels[0]] += 1;
  }

  // Moyennes
  const esperances: Esperances = {};
  const presence: Record<string, Record<string, number>> = {};
  const titres: Record<string, number> = {};

  ids.forEach((id, j) => {
    titres[id] = cumulTitres[j] / n;
    presence[id] = {};
    esperances[id] = {};
    rounds.forEach((round, r) => {
      presence[id][round] = cumulPresence[j * nbR + r] / n;
      // Esperance inconditionnelle : moyenne sur TOUTES les simulations,
      // y compris celles ou le joueur n'etait pas la (0 point).
      esperances[id][round] = cumulPoints[j * nbR + r] / n;
    });
  });

  return { esperances, presence, titres, simulations: n };
}

/**
 * Variante : simule a partir d'un tour donne, en tenant compte des
 * resultats deja connus. C'est ce qu'on utilise en cours de tournoi.
 *
 * @param roundDepart  Le tour a partir duquel simuler (les tours
 *                     precedents sont pris comme acquis).
 */
export function simulerDepuis(
  matches: Match[],
  players: Record<string, Player>,
  rounds: string[],
  roundDepart: string,
  n = 10000,
  bestOf: 3 | 5 = 3,
  surface: 'hard' | 'clay' | 'grass' = 'clay',
  poidsSurface = 0.6,
  seed = 42,
  echelle: number = ECHELLE_ELO,
  probabiliteMatch: ProbabiliteMatch = PROBABILITE_ELO_SEULE
): ResultatMonteCarlo {
  const idx = rounds.indexOf(roundDepart);
  if (idx <= 0) {
    return simulerTournoi(
      matches,
      players,
      rounds,
      n,
      bestOf,
      surface,
      poidsSurface,
      seed,
      echelle,
      probabiliteMatch
    );
  }

  const roundsRestants = rounds.slice(idx);
  const matchsDepart = matches
    .filter((m) => m.round === roundDepart)
    .sort((a, b) => a.position - b.position);

  // On reconstruit un pseudo-tableau a partir du tour de depart
  const sousMatches: Match[] = matchsDepart.map((m, i) => ({ ...m, position: i }));

  return simulerTournoi(
    [...sousMatches, ...matches.filter((m) => rounds.indexOf(m.round) > idx)],
    players,
    roundsRestants,
    n,
    bestOf,
    surface,
    poidsSurface,
    seed,
    echelle,
    probabiliteMatch
  );
}
