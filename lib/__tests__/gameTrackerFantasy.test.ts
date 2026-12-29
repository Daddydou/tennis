/** Fantasy tennis de Game Tracker : lecture des réponses, tournoi retrouvé, vue. */
import { describe, expect, it } from 'vitest';
import {
  evenementsProbables,
  lireDetailFantasyGT,
  lireEvenementsFantasyGT,
  trouverNotreTournoi,
  vueFantasyGT,
  type TournoiInterneFantasy,
} from '../gameTrackerFantasy';

const j = (position: number, prenom: string, nom: string, classement: number) => ({ position, prenom, nom, tete: null, pays: 'USA', classement });
const FRITZ = j(1, 'Taylor', 'FRITZ', 6);
const MUNAR = j(2, 'Jaume', 'MUNAR', 40);
const PAUL = j(3, 'Tommy', 'PAUL', 15);
const RUNE = j(4, 'Holger', 'RUNE', 12);

const choix = (joueur: unknown, tranche: string, tournoi = 'gt1') => ({
  tournoi, tranche, joueur, choisiAuDepart: null, points: 28, elimine: true,
  matchs: [{ tour: 'R32', adversaire: 'MUNAR', score: '6-4 6-4', resultat: 'gagne', base: 15, multiplicateur: 1.1, points: 17 }],
});

const brut = (verrouille = false) => ({
  jeu: 'fantasy-tennis',
  evenement: { id: 'e1', nom: 'Lézatépé 500' },
  tournois: [
    { id: 'gt2', nom: 'ATP 500 Vienne', tour: 'ATP', type: 'ATP500', lockAt: null, verrouille: false, tranches: [] },
    {
      id: 'gt1', nom: 'ATP 500 Bâle', tour: 'ATP', type: 'ATP500', lockAt: '2026-10-26T10:00:00.000Z', verrouille,
      tranches: [
        { id: 'top20', libelle: 'Top 20', min: 1, max: 20, candidats: verrouille ? [] : [FRITZ, PAUL, RUNE] },
        { id: 't71', libelle: '71 et plus', min: 71, max: null, candidats: verrouille ? [] : [MUNAR] },
      ],
    },
  ],
  equipes: [
    { rang: 1, userId: 'u1', pseudo: 'Daddy', moi: true, nomEquipe: 'Daddy', points: 61, choix: [choix(FRITZ, 'top20'), choix(null, 't71')] },
    { rang: 1, userId: 'u2', pseudo: 'Laki', moi: false, nomEquipe: null, points: 61, choix: [] },
  ],
});

const interne = (over: Partial<TournoiInterneFantasy> = {}): TournoiInterneFantasy => ({
  name: 'Bâle 2026',
  tour: 'ATP',
  lien: null,
  premierTour: [
    { round: 'R32', position: 0, player1Id: 'fritz', player2Id: 'munar' },
    // Ordre inversé dans le même match : même match, accepté.
    { round: 'R32', position: 1, player1Id: 'rune', player2Id: 'paul' },
  ],
  noms: new Map([['fritz', 'T. Fritz'], ['munar', 'J. Munar'], ['paul', 'T. Paul'], ['rune', 'H. Rune']]),
  ...over,
});

const evt = (id: string, nom: string, tour = 'ATP') => ({ id, nom: id, etat: 'termine', joueursAChoisir: 4, aMonEquipe: true, tournois: [{ nom, tour, type: null }] });

describe('lecture', () => {
  it('lit les événements et le détail ; un choix sans joueur est ignoré', () => {
    expect(lireEvenementsFantasyGT({ evenements: [evt('e1', 'ATP 500 Bâle')] })[0]).toMatchObject({ id: 'e1', etat: 'termine' });
    const d = lireDetailFantasyGT(brut());
    expect(d.equipes[0].choix).toHaveLength(1);
    expect(d.equipes[0].choix[0].matchs[0].multiplicateur).toBe(1.1);
  });

  it('une forme inattendue est signalée avec son chemin', () => {
    const b = brut();
    (b.equipes[0].choix[0] as { points: unknown }).points = 'beaucoup';
    expect(() => lireDetailFantasyGT(b)).toThrow('$.equipes[0].choix[0].points');
  });
});

describe('retrouver notre tournoi', () => {
  it('classe les événements : tournoi relié, puis ville, puis circuit ; jamais l’autre circuit', () => {
    const liste = [evt('autre', 'ATP 250 Metz'), evt('wta', 'Bâle', 'WTA'), evt('ville', 'Open de Bale'), evt('lien', 'ATP 500 Suisse')];
    const i = interne({ lien: { id: 'x', nom: 'ATP 500 Suisse' } });
    expect(evenementsProbables(i, liste).map((e) => e.id)).toEqual(['lien', 'ville', 'autre']);
  });

  it('par le lien Game Tracker', () => {
    expect(trouverNotreTournoi(interne({ lien: { id: 'gt2', nom: '' } }), lireDetailFantasyGT(brut()))?.id).toBe('gt2');
  });

  it('sans lien : par les joueurs à la même place du tableau', () => {
    expect(trouverNotreTournoi(interne(), lireDetailFantasyGT(brut()))?.id).toBe('gt1');
  });

  it('refuse un homonyme : autres joueurs, ou trop peu pour conclure', () => {
    const autres = interne({ noms: new Map([['fritz', 'T. Fritz'], ['munar', 'X. Autre'], ['paul', 'Y. Autre'], ['rune', 'Z. Autre']]) });
    expect(trouverNotreTournoi(autres, lireDetailFantasyGT(brut()))).toBeNull();
    // Verrouillé : un seul joueur cité, il correspond, mais ce n'est pas une preuve.
    expect(trouverNotreTournoi(interne(), lireDetailFantasyGT(brut(true)))).toBeNull();
  });
});

describe('vue', () => {
  const esperances = new Map([['fritz', 40], ['paul', 25], ['rune', 55]]);

  it('notre tournoi d’abord, conseils triés par espérance, mon choix affiché', () => {
    const v = vueFantasyGT(lireDetailFantasyGT(brut()), interne(), esperances);
    expect(v.tournois.map((t) => [t.id, t.notre])).toEqual([['gt1', true], ['gt2', false]]);
    const [top20, t71] = v.tournois[0].tranches;
    expect(top20.conseils.map((c) => c.nom)).toEqual(['Holger RUNE', 'Taylor FRITZ', 'Tommy PAUL']);
    expect(top20.monChoix).toEqual({ nom: 'Taylor FRITZ', classement: 6, esperance: 40 });
    // Munar n'a pas d'espérance chez nous : jamais conseillé avec un chiffre inventé.
    expect(t71).toMatchObject({ monChoix: null, conseils: [] });
    expect(v.equipes[0].choix[0]).toMatchObject({ libelleTranche: 'Top 20', nomTournoi: 'ATP 500 Bâle' });
  });

  it('aucun conseil une fois verrouillé, ni sur un tournoi non identifié', () => {
    const lie = interne({ lien: { id: 'gt1', nom: '' } });
    const verrou = vueFantasyGT(lireDetailFantasyGT(brut(true)), lie, esperances);
    expect(verrou.tournois[0].tranches.flatMap((t) => t.conseils)).toEqual([]);
    const inconnu = vueFantasyGT(lireDetailFantasyGT(brut()), interne({ premierTour: [] }), esperances);
    expect(inconnu.tournois.some((t) => t.notre)).toBe(false);
    expect(inconnu.tournois.flatMap((t) => t.tranches).flatMap((t) => t.conseils)).toEqual([]);
  });
});
