import type { Surface } from './types';

/**
 * Données du référentiel des tournois : une fiche par slug (surface,
 * catégorie, semaine ISO), pour chaque circuit, et les alias WTA. La logique
 * de recherche vit dans lib/calendrier.ts.
 */

export type Categorie =
  | 'GS'
  | 'M1000'
  | 'ATP500'
  | 'ATP250'
  | 'Finals'
  | 'WTA1000'
  | 'WTA500'
  | 'WTA250'
  | 'WTA125'
  | 'WTAFinals';

export interface Fiche {
  surface: Surface;
  categorie: Categorie;
  /** Semaine ISO de début, calendrier ATP habituel. */
  semaine: number;
  /**
   * Libellé d'affichage, quand le slug ne suffit pas à le reconstituer :
   * « canadian-open » est le Canada et non « Canadian Open », « china-open »
   * est Pékin. Absent, le nom est dérivé du slug (`prettifyName` à l'import).
   */
  nom?: string;
}

const H = 'hard' as const;
const T = 'clay' as const;
const G = 'grass' as const;

/**
 * Clé = slug ATP. Sert aussi de repli au circuit féminin pour les tournois
 * communs aux deux calendriers (cf. `CALENDRIER_WTA`).
 *
 * `nom` n'est renseigné que là où le slug ne se laisse pas embellir tout seul :
 * « us-open » donnerait « Us Open », « atp-finals » « Atp Finals ». Partout
 * ailleurs, l'import dérive le nom du slug.
 */
export const CALENDRIER: Record<string, Fiche> = {
  // — Janvier : tournée australienne
  'brisbane': { surface: H, categorie: 'ATP250', semaine: 1 },
  'hong-kong': { surface: H, categorie: 'ATP250', semaine: 1 },
  'adelaide': { surface: H, categorie: 'ATP250', semaine: 2 },
  'auckland': { surface: H, categorie: 'ATP250', semaine: 2 },
  'australian-open': { surface: H, categorie: 'GS', semaine: 3 },

  // — Février : indoor européen, Golfe, Amérique du Sud
  'montpellier': { surface: H, categorie: 'ATP250', semaine: 6 },
  'dallas': { surface: H, categorie: 'ATP500', semaine: 6 },
  'cordoba': { surface: T, categorie: 'ATP250', semaine: 6 },
  'rotterdam': { surface: H, categorie: 'ATP500', semaine: 7 },
  'buenos-aires': { surface: T, categorie: 'ATP250', semaine: 7 },
  'delray-beach': { surface: H, categorie: 'ATP250', semaine: 7 },
  'doha': { surface: H, categorie: 'ATP500', semaine: 8 },
  'rio-de-janeiro': { surface: T, categorie: 'ATP500', semaine: 8, nom: 'Rio de Janeiro' },
  'rio': { surface: T, categorie: 'ATP500', semaine: 8 },
  'marseille': { surface: H, categorie: 'ATP250', semaine: 8 },
  'dubai': { surface: H, categorie: 'ATP500', semaine: 9 },
  'acapulco': { surface: H, categorie: 'ATP500', semaine: 9 },
  'santiago': { surface: T, categorie: 'ATP250', semaine: 9 },

  // — Mars : « Sunshine Double »
  'indian-wells': { surface: H, categorie: 'M1000', semaine: 10 },
  'miami': { surface: H, categorie: 'M1000', semaine: 13 },

  // — Avril-mai : saison sur terre
  'houston': { surface: T, categorie: 'ATP250', semaine: 15 },
  'marrakech': { surface: T, categorie: 'ATP250', semaine: 15 },
  // De retour au calendrier en 2027.
  'bucharest': { surface: T, categorie: 'ATP250', semaine: 13, nom: 'Bucarest' },
  'monte-carlo': { surface: T, categorie: 'M1000', semaine: 15 },
  'barcelona': { surface: T, categorie: 'ATP500', semaine: 16 },
  'munich': { surface: T, categorie: 'ATP500', semaine: 16 },
  'madrid': { surface: T, categorie: 'M1000', semaine: 18 },
  'rome': { surface: T, categorie: 'M1000', semaine: 19 },
  'geneva': { surface: T, categorie: 'ATP250', semaine: 21 },
  'lyon': { surface: T, categorie: 'ATP250', semaine: 21 },
  'hamburg': { surface: T, categorie: 'ATP500', semaine: 21 },
  'roland-garros': { surface: T, categorie: 'GS', semaine: 22 },

  // — Juin-juillet : gazon
  's-hertogenbosch': { surface: G, categorie: 'ATP250', semaine: 24, nom: 'Bois-le-Duc' },
  'stuttgart': { surface: G, categorie: 'ATP250', semaine: 24 },
  'halle': { surface: G, categorie: 'ATP500', semaine: 25 },
  'queens': { surface: G, categorie: 'ATP500', semaine: 25, nom: 'Queen’s' },
  'eastbourne': { surface: G, categorie: 'ATP250', semaine: 26 },
  'mallorca': { surface: G, categorie: 'ATP250', semaine: 26 },
  'wimbledon': { surface: G, categorie: 'GS', semaine: 27 },

  // — Juillet-août : terre estivale puis tournée américaine
  'bastad': { surface: T, categorie: 'ATP250', semaine: 29 },
  'gstaad': { surface: T, categorie: 'ATP250', semaine: 30 },
  'umag': { surface: T, categorie: 'ATP250', semaine: 30 },
  'estoril': { surface: T, categorie: 'ATP250', semaine: 30 },
  'kitzbuhel': { surface: T, categorie: 'ATP250', semaine: 31 },
  'newport': { surface: G, categorie: 'ATP250', semaine: 29 },
  'atlanta': { surface: H, categorie: 'ATP250', semaine: 30 },
  'washington': { surface: H, categorie: 'ATP500', semaine: 31 },
  'los-cabos': { surface: H, categorie: 'ATP250', semaine: 31 },
  'toronto': { surface: H, categorie: 'M1000', semaine: 32 },
  'montreal': { surface: H, categorie: 'M1000', semaine: 32 },
  'canada': { surface: H, categorie: 'M1000', semaine: 32 },
  'cincinnati': { surface: H, categorie: 'M1000', semaine: 33 },
  'winston-salem': { surface: H, categorie: 'ATP250', semaine: 34 },
  'us-open': { surface: H, categorie: 'GS', semaine: 35, nom: 'US Open' },

  // — Septembre-novembre : tournée asiatique puis indoor
  'chengdu': { surface: H, categorie: 'ATP250', semaine: 39 },
  'hangzhou': { surface: H, categorie: 'ATP250', semaine: 39 },
  'zhuhai': { surface: H, categorie: 'ATP250', semaine: 40 },
  'beijing': { surface: H, categorie: 'ATP500', semaine: 40 },
  'tokyo': { surface: H, categorie: 'ATP500', semaine: 40 },
  'shanghai': { surface: H, categorie: 'M1000', semaine: 41 },
  'almaty': { surface: H, categorie: 'ATP250', semaine: 43 },
  'antwerp': { surface: H, categorie: 'ATP250', semaine: 43 },
  // European Open : Anvers jusqu'en 2025, Bruxelles depuis 2026.
  'brussels': { surface: H, categorie: 'ATP250', semaine: 43, nom: 'Bruxelles' },
  'stockholm': { surface: H, categorie: 'ATP250', semaine: 43 },
  // Grand Prix Auvergne-Rhône-Alpes : 2e tournoi lyonnais (indoor, octobre),
  // distinct de 'lyon' (terre battue, mai). Nom tel que l'API tennis l'écrit.
  'grand-prix-auvergne-rhone-alpes': { surface: H, categorie: 'ATP250', semaine: 43, nom: 'Lyon (indoor)' },
  'vienna': { surface: H, categorie: 'ATP500', semaine: 44 },
  'basel': { surface: H, categorie: 'ATP500', semaine: 44 },
  'paris': { surface: H, categorie: 'M1000', semaine: 45 },
  'metz': { surface: H, categorie: 'ATP250', semaine: 45 },
  'atp-finals': { surface: H, categorie: 'Finals', semaine: 46, nom: 'ATP Finals' },
  'turin': { surface: H, categorie: 'Finals', semaine: 46, nom: 'ATP Finals' },
};

/**
 * Fiches PROPRES au circuit féminin, consultées avant `CALENDRIER`.
 *
 * ⚠ Les clés sont les slugs RÉELS de wtatennis.com, relevés dans le plan du
 * site (`/sitemap/tournaments.xml`) — pas le nom courant du tournoi. Les URL
 * y prennent deux formes, et la seconde est trompeuse :
 *
 *   /tournaments/{slug}/draws                  → madrid-open, china-open…
 *   /tournaments/{id}/{slug}/{annee}/draws     → 1024/seoul, 1075/wuhan…
 *
 * D'où « canadian-open » et non montreal, « china-open » et non beijing,
 * « miami-open », « madrid-open », « cincinnati-open », « wuhan-open ». Les
 * noms courants restent acceptés via `ALIAS_WTA`.
 *
 * Surface, catégorie et semaine viennent de l'API publique de la WTA
 * (api.wtatennis.com/tennis/tournaments), calendrier 2026. Le nom d'affichage
 * est celui d'usage en français.
 *
 * Deux raisons pour un tournoi d'y figurer plutôt que de retomber sur la fiche
 * ATP :
 *   1. il n'a pas d'équivalent masculin (Charleston, Berlin, Wuhan…) ;
 *   2. le slug est partagé mais la fiche diffère — Stuttgart est sur terre
 *      battue indoor en avril chez les femmes et sur gazon en juin chez les
 *      hommes ; Miami commence une semaine plus tôt ; Doha et Pékin sont des
 *      ATP 500 et des WTA 1000, que la traduction de `pourTour` ne rattrape
 *      pas.
 */
export const CALENDRIER_WTA: Record<string, Fiche> = {
  // — Janvier : tournée australienne
  // Épreuve par équipes mixte : la fiche sert à la dater et à la situer, son
  // tableau n'a pas la forme d'un tableau à élimination directe.
  'united-cup': { surface: H, categorie: 'WTA500', semaine: 1, nom: 'United Cup' },
  'brisbane': { surface: H, categorie: 'WTA500', semaine: 2, nom: 'Brisbane' },
  'auckland': { surface: H, categorie: 'WTA250', semaine: 2, nom: 'Auckland' },
  'hobart': { surface: H, categorie: 'WTA250', semaine: 3, nom: 'Hobart' },
  'adelaide': { surface: H, categorie: 'WTA500', semaine: 3, nom: 'Adélaïde' },
  'australian-open': { surface: H, categorie: 'GS', semaine: 4, nom: 'Australian Open' },

  // — Février : indoor européen, Golfe, Amérique du Nord
  'ostrava': { surface: H, categorie: 'WTA250', semaine: 6, nom: 'Ostrava' },
  'cluj-napoca': { surface: H, categorie: 'WTA250', semaine: 6, nom: 'Cluj-Napoca' },
  'abu-dhabi': { surface: H, categorie: 'WTA500', semaine: 6, nom: 'Abu Dhabi' },
  'doha': { surface: H, categorie: 'WTA1000', semaine: 7, nom: 'Doha' },
  'dubai': { surface: H, categorie: 'WTA1000', semaine: 8, nom: 'Dubaï' },
  'austin': { surface: H, categorie: 'WTA250', semaine: 9, nom: 'Austin' },
  'merida': { surface: H, categorie: 'WTA500', semaine: 9, nom: 'Mérida' },

  // — Mars : « Sunshine Double » (une semaine plus tôt que chez les hommes)
  'indian-wells': { surface: H, categorie: 'WTA1000', semaine: 10, nom: 'Indian Wells' },
  'miami-open': { surface: H, categorie: 'WTA1000', semaine: 12, nom: 'Miami' },

  // — Avril-mai : saison sur terre
  'charleston': { surface: T, categorie: 'WTA500', semaine: 14, nom: 'Charleston' },
  'bogota': { surface: T, categorie: 'WTA250', semaine: 14, nom: 'Bogota' },
  // Linz a quitté l'indoor sur dur de février pour la terre battue d'avril.
  'linz': { surface: T, categorie: 'WTA500', semaine: 15, nom: 'Linz' },
  'rouen': { surface: T, categorie: 'WTA250', semaine: 16, nom: 'Rouen' },
  'stuttgart': { surface: T, categorie: 'WTA500', semaine: 16, nom: 'Stuttgart' },
  'madrid-open': { surface: T, categorie: 'WTA1000', semaine: 17, nom: 'Madrid' },
  'rome': { surface: T, categorie: 'WTA1000', semaine: 19, nom: 'Rome' },
  'strasbourg': { surface: T, categorie: 'WTA500', semaine: 21, nom: 'Strasbourg' },
  'rabat': { surface: T, categorie: 'WTA250', semaine: 21, nom: 'Rabat' },
  'roland-garros': { surface: T, categorie: 'GS', semaine: 22, nom: 'Roland-Garros' },

  // — Juin : gazon
  'queens': { surface: G, categorie: 'WTA500', semaine: 24, nom: 'Queen’s' },
  's-hertogenbosch': { surface: G, categorie: 'WTA250', semaine: 24, nom: 'Bois-le-Duc' },
  'nottingham': { surface: G, categorie: 'WTA250', semaine: 25, nom: 'Nottingham' },
  'berlin': { surface: G, categorie: 'WTA500', semaine: 25, nom: 'Berlin' },
  'bad-homburg': { surface: G, categorie: 'WTA500', semaine: 26, nom: 'Bad Homburg' },
  'eastbourne': { surface: G, categorie: 'WTA250', semaine: 26, nom: 'Eastbourne' },
  'wimbledon': { surface: G, categorie: 'GS', semaine: 27, nom: 'Wimbledon' },

  // — Juillet : semaines d'après-Wimbledon, dur et terre mêlés
  'athens': { surface: H, categorie: 'WTA250', semaine: 29, nom: 'Athènes' },
  'iasi': { surface: T, categorie: 'WTA250', semaine: 29, nom: 'Iasi' },
  'prague': { surface: H, categorie: 'WTA250', semaine: 30, nom: 'Prague' },
  'hamburg': { surface: T, categorie: 'WTA250', semaine: 30, nom: 'Hambourg' },

  // — Août : tournée américaine
  'washington-dc': { surface: H, categorie: 'WTA500', semaine: 31, nom: 'Washington' },
  'memphis': { surface: H, categorie: 'WTA250', semaine: 31, nom: 'Memphis' },
  // Alterne Montréal et Toronto d'une année sur l'autre : le nom de la ville
  // serait faux une année sur deux.
  'canadian-open': { surface: H, categorie: 'WTA1000', semaine: 32, nom: 'Open du Canada' },
  'cincinnati-open': { surface: H, categorie: 'WTA1000', semaine: 33, nom: 'Cincinnati' },
  'monterrey': { surface: H, categorie: 'WTA500', semaine: 35, nom: 'Monterrey' },
  'us-open': { surface: H, categorie: 'GS', semaine: 36, nom: 'US Open' },

  // — Septembre-novembre : tournée asiatique puis Finals
  'guadalajara-500': { surface: H, categorie: 'WTA500', semaine: 38, nom: 'Guadalajara' },
  'sao-paulo': { surface: H, categorie: 'WTA250', semaine: 38, nom: 'São Paulo' },
  'seoul': { surface: H, categorie: 'WTA250', semaine: 39, nom: 'Séoul' },
  'singapore': { surface: H, categorie: 'WTA500', semaine: 39, nom: 'Singapour' },
  'china-open': { surface: H, categorie: 'WTA1000', semaine: 40, nom: 'Pékin' },
  'wuhan-open': { surface: H, categorie: 'WTA1000', semaine: 42, nom: 'Wuhan' },
  'ningbo': { surface: H, categorie: 'WTA500', semaine: 43, nom: 'Ningbo' },
  'osaka': { surface: H, categorie: 'WTA250', semaine: 43, nom: 'Osaka' },
  'guangzhou': { surface: H, categorie: 'WTA250', semaine: 44, nom: 'Canton' },
  'tokyo': { surface: H, categorie: 'WTA500', semaine: 44, nom: 'Tokyo' },
  'hong-kong': { surface: H, categorie: 'WTA250', semaine: 45, nom: 'Hong Kong' },
  'manila': { surface: H, categorie: 'WTA250', semaine: 45, nom: 'Manille' },
  'chennai': { surface: H, categorie: 'WTA250', semaine: 45, nom: 'Chennai' },
  'wta-finals': { surface: H, categorie: 'WTAFinals', semaine: 46, nom: 'WTA Finals' },

  // — Éditions passées : tournois sortis du calendrier 2026, ou rétrogradés en
  //   WTA 125. Les garder permet de réimporter une saison antérieure sans
  //   retomber sur les valeurs par défaut.
  'lyon': { surface: H, categorie: 'WTA250', semaine: 6, nom: 'Lyon' },
  'cleveland': { surface: H, categorie: 'WTA250', semaine: 34, nom: 'Cleveland' },
  'zhengzhou': { surface: H, categorie: 'WTA500', semaine: 39, nom: 'Zhengzhou' },
  'birmingham': { surface: G, categorie: 'WTA125', semaine: 23, nom: 'Birmingham' },
  'palermo': { surface: T, categorie: 'WTA125', semaine: 30, nom: 'Palerme' },
  'budapest': { surface: T, categorie: 'WTA250', semaine: 30, nom: 'Budapest' },
  'warsaw': { surface: T, categorie: 'WTA125', semaine: 32, nom: 'Varsovie' },
};

/**
 * Slugs acceptés en entrée qui désignent une fiche portant un autre nom.
 *
 * Deux sources : le nom courant du tournoi (« montreal », « beijing »), et les
 * variantes de slug que la WTA a employées d'une saison à l'autre. Un alias ne
 * porte AUCUNE donnée — il ne fait que pointer une fiche, pour qu'il n'existe
 * jamais deux vérités sur la même semaine.
 */
export const ALIAS_WTA: Record<string, string> = {
  // Noms courants → slug officiel
  'montreal': 'canadian-open',
  'toronto': 'canadian-open',
  'canada': 'canadian-open',
  'beijing': 'china-open',
  'wuhan': 'wuhan-open',
  'madrid': 'madrid-open',
  'miami': 'miami-open',
  'cincinnati': 'cincinnati-open',
  'guadalajara': 'guadalajara-500',
  'washington': 'washington-dc',
  'seoul-open': 'seoul',
  'canton': 'guangzhou',

  // Variantes officielles ou historiques du même tournoi
  'italian-open': 'rome',
  'internazionali-bnl-ditalia': 'rome',
  'french-open': 'roland-garros',
  'the-championships': 'wimbledon',
  'qatar-open': 'doha',
  'qatar-totalenergies-open': 'doha',
  'dubai-duty-free': 'dubai',
  'mutua-madrid-open': 'madrid-open',
  'national-bank-open': 'canadian-open',
  'western-southern-open': 'cincinnati-open',
  // Le slug WTA de Bois-le-Duc porte l'apostrophe de « 's-Hertogenbosch »,
  // rendue par un tiret en tête d'URL.
  '-s-hertogenbosch': 's-hertogenbosch',
  'libema-open': 's-hertogenbosch',
  // Les Finals se jouent à Riyad depuis 2024 ; certains tableaux portent la
  // ville plutôt que l'épreuve.
  'riyadh': 'wta-finals',
};

/**
 * DATES DE DÉBUT EXACTES, par saison et par circuit (clé = clé de la fiche).
 *
 * La semaine ISO des fiches n'est qu'un repli : 2026 compte 53 semaines, donc
 * les numéros relevés cette année-là tombent une semaine trop tard dès 2027
 * (l'Open d'Australie WTA, « semaine 4 », passait du 17 au 25 janvier). Quand
 * une saison figure ici, sa date l'emporte. Chaque automne, ajouter la saison
 * suivante dès la parution des calendriers officiels.
 *
 * Saison 2027 relevée le 2026-12-23 : tennisrace.ai/calendar/2027/atp et
 * serveandvolleyart.com/wta-calendar. WTA Finals : les sources hésitent entre
 * le 8 et le 10 novembre, on garde le lundi.
 */
export const DEBUTS_EXACTS: Record<number, Record<'ATP' | 'WTA', Record<string, string>>> = {
  2027: {
    ATP: {
      'brisbane': '2027-01-04',
      'hong-kong': '2027-01-04',
      'adelaide': '2027-01-11',
      'auckland': '2027-01-11',
      'australian-open': '2027-01-17',
      'montpellier': '2027-02-01',
      'buenos-aires': '2027-02-08',
      'dallas': '2027-02-08',
      'rotterdam': '2027-02-08',
      'delray-beach': '2027-02-15',
      'doha': '2027-02-15',
      'rio-de-janeiro': '2027-02-15',
      'rio': '2027-02-15',
      'santiago': '2027-02-22',
      'dubai': '2027-02-22',
      'acapulco': '2027-02-22',
      'indian-wells': '2027-03-03',
      'miami': '2027-03-17',
      'marrakech': '2027-03-29',
      'bucharest': '2027-03-29',
      'houston': '2027-03-29',
      'monte-carlo': '2027-04-04',
      'barcelona': '2027-04-12',
      'munich': '2027-04-12',
      'madrid': '2027-04-21',
      'rome': '2027-05-05',
      'geneva': '2027-05-16',
      'hamburg': '2027-05-16',
      'roland-garros': '2027-05-23',
      's-hertogenbosch': '2027-06-07',
      'stuttgart': '2027-06-07',
      'halle': '2027-06-14',
      'queens': '2027-06-14',
      'mallorca': '2027-06-20',
      'eastbourne': '2027-06-21',
      'wimbledon': '2027-06-28',
      'umag': '2027-07-12',
      'bastad': '2027-07-12',
      'gstaad': '2027-07-12',
      'estoril': '2027-07-19',
      'kitzbuhel': '2027-07-19',
      'los-cabos': '2027-07-26',
      'washington': '2027-07-26',
      'toronto': '2027-08-01',
      'canada': '2027-08-01',
      'cincinnati': '2027-08-12',
      'winston-salem': '2027-08-22',
      'us-open': '2027-08-29',
      'chengdu': '2027-09-22',
      'hangzhou': '2027-09-22',
      'beijing': '2027-09-29',
      'tokyo': '2027-09-29',
      'shanghai': '2027-10-06',
      'almaty': '2027-10-18',
      'grand-prix-auvergne-rhone-alpes': '2027-10-18',
      'stockholm': '2027-10-18',
      'basel': '2027-10-25',
      'vienna': '2027-10-25',
      'paris': '2027-11-01',
      'brussels': '2027-11-07',
      'atp-finals': '2027-11-14',
      'turin': '2027-11-14',
    },
    WTA: {
      'united-cup': '2027-01-01',
      'brisbane': '2027-01-03',
      'auckland': '2027-01-04',
      'adelaide': '2027-01-11',
      'hobart': '2027-01-11',
      'australian-open': '2027-01-17',
      'abu-dhabi': '2027-01-31',
      'cluj-napoca': '2027-01-31',
      'ostrava': '2027-01-31',
      'doha': '2027-02-07',
      'dubai': '2027-02-14',
      'merida': '2027-02-22',
      'austin': '2027-02-22',
      'indian-wells': '2027-03-03',
      'miami-open': '2027-03-16',
      'charleston': '2027-03-29',
      'bogota': '2027-03-29',
      'linz': '2027-04-05',
      'stuttgart': '2027-04-12',
      'rouen': '2027-04-12',
      'madrid-open': '2027-04-20',
      'rabat': '2027-04-27',
      'rome': '2027-05-04',
      'strasbourg': '2027-05-16',
      'roland-garros': '2027-05-23',
      'queens': '2027-06-07',
      's-hertogenbosch': '2027-06-07',
      'berlin': '2027-06-14',
      'nottingham': '2027-06-14',
      'bad-homburg': '2027-06-20',
      'eastbourne': '2027-06-21',
      'wimbledon': '2027-06-28',
      'athens': '2027-07-12',
      'hamburg': '2027-07-12',
      'iasi': '2027-07-19',
      'prague': '2027-07-19',
      'washington-dc': '2027-07-26',
      'memphis': '2027-07-26',
      'canadian-open': '2027-08-01',
      'cincinnati-open': '2027-08-12',
      'monterrey': '2027-08-22',
      'us-open': '2027-08-29',
      'guadalajara-500': '2027-09-12',
      'sao-paulo': '2027-09-13',
      'singapore': '2027-09-20',
      'seoul': '2027-09-20',
      'china-open': '2027-09-29',
      'wuhan-open': '2027-10-11',
      'ningbo': '2027-10-18',
      'osaka': '2027-10-18',
      'guangzhou': '2027-10-25',
      'tokyo': '2027-10-25',
      'hong-kong': '2027-11-01',
      'manila': '2027-11-01',
      'wta-finals': '2027-11-08',
    },
  },
};
