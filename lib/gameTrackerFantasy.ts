/**
 * API « FANTASY » DE GAME TRACKER (partie TENNIS seulement) — types, lecture
 * validée des réponses, et vue pour l'écran Fantasy d'un tournoi.
 *
 * Module PUR : aucun import Next/Supabase, aucun appel réseau (le fetch vit
 * dans externe/gameTrackerFantasyClient.ts, la base dans db/gameTrackerFantasy.ts).
 *
 * Rappel du jeu (cf. docs/game-tracker-fantasy.md) : un ÉVÉNEMENT regroupe un
 * ou plusieurs tournois ; pour chaque tournoi, un joueur par tranche de
 * classement. L'API est en LECTURE SEULE : une équipe se compose chez eux.
 * Les points affichés sont les LEURS, jamais recalculés ici.
 */
import { joueurDePosition, memeNom, positionVoisine, type MatchInterne } from './bracketExternePont';
import { ErreurFormatGT, villeDe, sansAccents } from './gameTrackerPicks';

/* -------------------------------------------------------------------------- */
/*  Types — réponses de l'API                                                 */
/* -------------------------------------------------------------------------- */

export interface EvenementFantasyGT {
  id: string;
  nom: string;
  /** ouvert, partiel, verrouille ou termine. */
  etat: string;
  joueursAChoisir: number | null;
  aMonEquipe: boolean;
  tournois: { nom: string; tour: string; type: string | null }[];
}

export interface JoueurFantasyGT {
  position: number;
  prenom: string | null;
  nom: string | null;
  tete: number | null;
  pays: string | null;
  /** Figé à l'import du tableau chez eux : c'est lui qui décide de la tranche. */
  classement: number | null;
}

export interface TrancheFantasyGT {
  id: string;
  libelle: string;
  /** Vide une fois le tournoi verrouillé. */
  candidats: JoueurFantasyGT[];
}

export interface TournoiFantasyGT {
  id: string;
  nom: string;
  tour: string;
  lockAt: string | null;
  verrouille: boolean;
  tranches: TrancheFantasyGT[];
}

export interface MatchFantasyGT {
  tour: string;
  adversaire: string | null;
  score: string | null;
  /** gagne, perdu ou en_attente. */
  resultat: string;
  base: number | null;
  multiplicateur: number | null;
  points: number | null;
}

export interface ChoixFantasyGT {
  tournoi: string;
  tranche: string;
  joueur: JoueurFantasyGT;
  /** Joueur choisi au départ, s'il a été remplacé dans le tableau après le verrou. */
  choisiAuDepart: string | null;
  points: number;
  elimine: boolean;
  matchs: MatchFantasyGT[];
}

export interface EquipeFantasyGT {
  rang: number | null;
  userId: string;
  pseudo: string;
  moi: boolean;
  nomEquipe: string | null;
  points: number;
  /** Équipe d'un autre : seulement ses choix des tournois verrouillés. */
  choix: ChoixFantasyGT[];
}

export interface DetailFantasyGT {
  evenement: { id: string; nom: string };
  tournois: TournoiFantasyGT[];
  equipes: EquipeFantasyGT[];
}

/* -------------------------------------------------------------------------- */
/*  Lecture structurelle                                                      */
/* -------------------------------------------------------------------------- */

type Objet = Record<string, unknown>;

function objet(v: unknown, c: string): Objet {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new ErreurFormatGT(c, 'un objet');
  return v as Objet;
}
/** Liste d'objets, chacun avec son chemin pour les messages. Absente ou null = vide. */
function liste<T>(v: unknown, c: string, lire: (o: Objet, chemin: string) => T): T[] {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new ErreurFormatGT(c, 'un tableau');
  return v.map((x, i) => lire(objet(x, `${c}[${i}]`), `${c}[${i}]`));
}
function texte(v: unknown, c: string): string {
  if (typeof v !== 'string') throw new ErreurFormatGT(c, 'une chaîne');
  return v;
}
function texteOuNull(v: unknown, c: string): string | null {
  return v === undefined || v === null ? null : texte(v, c);
}
function nombre(v: unknown, c: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new ErreurFormatGT(c, 'un nombre');
  return v;
}
function nombreOuNull(v: unknown, c: string): number | null {
  return v === undefined || v === null ? null : nombre(v, c);
}

function lireJoueur(o: Objet, c: string): JoueurFantasyGT {
  return {
    position: nombre(o.position, `${c}.position`),
    prenom: texteOuNull(o.prenom, `${c}.prenom`),
    nom: texteOuNull(o.nom, `${c}.nom`),
    tete: nombreOuNull(o.tete, `${c}.tete`),
    pays: texteOuNull(o.pays, `${c}.pays`),
    classement: nombreOuNull(o.classement, `${c}.classement`),
  };
}

/** GET /tennis/evenements. */
export function lireEvenementsFantasyGT(raw: unknown): EvenementFantasyGT[] {
  return liste(objet(raw, '$').evenements, '$.evenements', (o, c) => ({
    id: texte(o.id, `${c}.id`),
    nom: texte(o.nom, `${c}.nom`),
    etat: texte(o.etat, `${c}.etat`),
    joueursAChoisir: nombreOuNull(o.joueursAChoisir, `${c}.joueursAChoisir`),
    aMonEquipe: o.aMonEquipe === true,
    tournois: liste(o.tournois, `${c}.tournois`, (t, ct) => ({
      nom: texte(t.nom, `${ct}.nom`),
      tour: texte(t.tour, `${ct}.tour`),
      type: texteOuNull(t.type, `${ct}.type`),
    })),
  }));
}

/** GET /tennis?evenement=<id>. */
export function lireDetailFantasyGT(raw: unknown): DetailFantasyGT {
  const r = objet(raw, '$');
  const e = objet(r.evenement, '$.evenement');
  return {
    evenement: { id: texte(e.id, '$.evenement.id'), nom: texte(e.nom, '$.evenement.nom') },
    tournois: liste(r.tournois, '$.tournois', (t, c) => ({
      id: texte(t.id, `${c}.id`),
      nom: texte(t.nom, `${c}.nom`),
      tour: texte(t.tour, `${c}.tour`),
      lockAt: texteOuNull(t.lockAt, `${c}.lockAt`),
      verrouille: t.verrouille === true,
      tranches: liste(t.tranches, `${c}.tranches`, (tr, ct) => ({
        id: texte(tr.id, `${ct}.id`),
        libelle: texte(tr.libelle, `${ct}.libelle`),
        candidats: liste(tr.candidats, `${ct}.candidats`, lireJoueur),
      })),
    })),
    equipes: liste(r.equipes, '$.equipes', (q, c) => ({
      rang: nombreOuNull(q.rang, `${c}.rang`),
      userId: texte(q.userId, `${c}.userId`),
      pseudo: texte(q.pseudo, `${c}.pseudo`),
      moi: q.moi === true,
      nomEquipe: texteOuNull(q.nomEquipe, `${c}.nomEquipe`),
      points: nombre(q.points ?? 0, `${c}.points`),
      choix: liste(q.choix, `${c}.choix`, (x, cx) => ({ x, cx }))
        // Une tranche laissée vide peut être donnée avec joueur: null.
        .filter(({ x }) => x.joueur !== null && x.joueur !== undefined)
        .map(({ x, cx }) => ({
          tournoi: texte(x.tournoi, `${cx}.tournoi`),
          tranche: texte(x.tranche, `${cx}.tranche`),
          joueur: lireJoueur(objet(x.joueur, `${cx}.joueur`), `${cx}.joueur`),
          choisiAuDepart: texteOuNull(x.choisiAuDepart, `${cx}.choisiAuDepart`),
          points: nombre(x.points ?? 0, `${cx}.points`),
          elimine: x.elimine === true,
          matchs: liste(x.matchs, `${cx}.matchs`, (m, cm) => ({
            tour: texte(m.tour, `${cm}.tour`),
            adversaire: texteOuNull(m.adversaire, `${cm}.adversaire`),
            score: texteOuNull(m.score, `${cm}.score`),
            resultat: texte(m.resultat, `${cm}.resultat`),
            base: nombreOuNull(m.base, `${cm}.base`),
            multiplicateur: nombreOuNull(m.multiplicateur, `${cm}.multiplicateur`),
            points: nombreOuNull(m.points, `${cm}.points`),
          })),
        })),
    })),
  };
}

/* -------------------------------------------------------------------------- */
/*  Retrouver NOTRE tournoi dans leurs événements                             */
/* -------------------------------------------------------------------------- */

/** Ce qu'on sait de notre tournoi pour le retrouver chez eux. */
export interface TournoiInterneFantasy {
  name: string;
  tour: string;
  /** Lien Game Tracker déjà posé (tn_bracket_externe_tournois), ou null. */
  lien: { id: string; nom: string } | null;
  /** Matchs de NOTRE premier tour. */
  premierTour: MatchInterne[];
  noms: Map<string, string>;
}

/**
 * Les événements qui PEUVENT contenir notre tournoi, les plus probables
 * d'abord : même nom que le tournoi relié, puis même ville, puis même circuit.
 * La liste de l'API ne donne ni identifiant ni année de tournoi : un nom
 * identique peut être celui de l'an dernier. La confirmation se fait donc sur
 * le détail (`trouverNotreTournoi`), jamais ici.
 */
export function evenementsProbables(interne: TournoiInterneFantasy, evenements: EvenementFantasyGT[]): EvenementFantasyGT[] {
  const ville = villeDe(interne.name);
  const nomLie = interne.lien ? sansAccents(interne.lien.nom) : null;
  const note = (e: EvenementFantasyGT) =>
    Math.max(
      0,
      ...e.tournois
        .filter((t) => t.tour.toUpperCase() === interne.tour.toUpperCase())
        .map((t) => {
          const nom = sansAccents(t.nom);
          if (nomLie !== null && nom === nomLie) return 3;
          return ville !== '' && nom.includes(ville) ? 2 : 1;
        }),
    );
  // Tri stable : à note égale, l'ordre de l'API (du plus récent au plus ancien).
  return evenements
    .map((e) => ({ e, n: note(e) }))
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n)
    .map((x) => x.e);
}

/** Leur joueur -> notre player_id : même match du premier tour ET même nom. Null au moindre doute. */
function idInterne(j: JoueurFantasyGT, premierTour: Map<number, MatchInterne>, noms: Map<string, string>): string | null {
  for (const p of [j.position, positionVoisine(j.position)]) {
    const id = joueurDePosition(p, premierTour);
    const nom = id ? noms.get(id) : undefined;
    if (id && nom && memeNom(j.prenom, j.nom, nom)) return id;
  }
  return null;
}

/** En dessous, trop peu de joueurs communs pour conclure (deux têtes de série peuvent coïncider). */
const MIN_JOUEURS_COMMUNS = 4;

/**
 * Notre tournoi dans le détail d'un événement : par le lien Game Tracker, sinon
 * quand au moins 4 joueurs, et 80 % de ceux qu'ils citent, sont à la même place
 * du même tableau que chez nous. Null si aucun ne correspond.
 */
export function trouverNotreTournoi(interne: TournoiInterneFantasy, detail: DetailFantasyGT): TournoiFantasyGT | null {
  const parLien = detail.tournois.find((t) => t.id === interne.lien?.id);
  if (parLien) return parLien;

  const premierTour = new Map(interne.premierTour.map((m) => [m.position, m]));
  return (
    detail.tournois.find((t) => {
      if (t.tour.toUpperCase() !== interne.tour.toUpperCase()) return false;
      const cites = new Map<number, JoueurFantasyGT>();
      for (const j of t.tranches.flatMap((tr) => tr.candidats)) cites.set(j.position, j);
      for (const c of detail.equipes.flatMap((e) => e.choix)) if (c.tournoi === t.id) cites.set(c.joueur.position, c.joueur);
      const communs = [...cites.values()].filter((j) => idInterne(j, premierTour, interne.noms) !== null).length;
      return communs >= MIN_JOUEURS_COMMUNS && communs >= 0.8 * cites.size;
    }) ?? null
  );
}

/* -------------------------------------------------------------------------- */
/*  Vue de l'écran                                                            */
/* -------------------------------------------------------------------------- */

export interface CandidatVue {
  nom: string;
  classement: number | null;
  /** Espérance de points de NOTRE modèle ; null si le joueur n'est pas retrouvé chez nous. */
  esperance: number | null;
}

export interface TrancheVue {
  id: string;
  libelle: string;
  /** Mon choix actuel chez Game Tracker, ou null. */
  monChoix: CandidatVue | null;
  /** Les 3 candidats que notre modèle préfère (vide si verrouillé ou pas notre tournoi). */
  conseils: CandidatVue[];
}

export interface TournoiVue {
  id: string;
  nom: string;
  lockAt: string | null;
  verrouille: boolean;
  /** C'est le tournoi de l'écran en cours. */
  notre: boolean;
  tranches: TrancheVue[];
}

export interface ChoixVue extends Omit<ChoixFantasyGT, 'joueur'> {
  nom: string;
  nomTournoi: string;
  libelleTranche: string;
}

export interface EquipeVue extends Omit<EquipeFantasyGT, 'choix'> {
  choix: ChoixVue[];
}

export interface VueFantasyGT {
  id: string;
  nom: string;
  tournois: TournoiVue[];
  equipes: EquipeVue[];
}

const NB_CONSEILS = 3;

export function nomFantasyGT(j: JoueurFantasyGT): string {
  return [j.prenom, j.nom].filter(Boolean).join(' ') || `position ${j.position}`;
}

/** Le détail d'un événement, prêt à afficher : notre tournoi d'abord, avec les conseils de notre modèle. */
export function vueFantasyGT(
  detail: DetailFantasyGT,
  interne: TournoiInterneFantasy,
  /** Espérance Fantasy de notre modèle, par player_id. */
  esperances: Map<string, number>,
): VueFantasyGT {
  const notre = trouverNotreTournoi(interne, detail);
  const premierTour = new Map(interne.premierTour.map((m) => [m.position, m]));
  const mesChoix = detail.equipes.find((e) => e.moi)?.choix ?? [];

  const candidat = (j: JoueurFantasyGT, estNotre: boolean): CandidatVue => {
    const id = estNotre ? idInterne(j, premierTour, interne.noms) : null;
    return { nom: nomFantasyGT(j), classement: j.classement, esperance: id ? (esperances.get(id) ?? null) : null };
  };

  const tournois = detail.tournois.map((t): TournoiVue => {
    const estNotre = t.id === notre?.id;
    return {
      id: t.id,
      nom: t.nom,
      lockAt: t.lockAt,
      verrouille: t.verrouille,
      notre: estNotre,
      tranches: t.tranches.map((tr) => {
        const mien = mesChoix.find((c) => c.tournoi === t.id && c.tranche === tr.id);
        return {
          id: tr.id,
          libelle: tr.libelle,
          monChoix: mien ? candidat(mien.joueur, estNotre) : null,
          conseils: t.verrouille
            ? []
            : tr.candidats
                .map((j) => candidat(j, estNotre))
                .filter((c) => c.esperance !== null)
                .sort((a, b) => (b.esperance ?? 0) - (a.esperance ?? 0))
                .slice(0, NB_CONSEILS),
        };
      }),
    };
  });

  const parId = new Map(detail.tournois.map((t) => [t.id, t]));
  return {
    id: detail.evenement.id,
    nom: detail.evenement.nom,
    tournois: tournois.sort((a, b) => Number(b.notre) - Number(a.notre)),
    equipes: detail.equipes.map((e) => ({
      ...e,
      choix: e.choix.map(({ joueur, ...c }) => {
        const t = parId.get(c.tournoi);
        return {
          ...c,
          nom: nomFantasyGT(joueur),
          nomTournoi: t?.nom ?? '',
          libelleTranche: t?.tranches.find((tr) => tr.id === c.tranche)?.libelle ?? c.tranche,
        };
      }),
    })),
  };
}
