# Game Tracker : poser ses picks depuis l'app

Résumé de l'API « Picks tennis » de Game Tracker (l'app de Thomas) et de la façon dont l'app tennis s'en sert. Base : `https://bowling-tracker-phi.vercel.app/api/v1/tennis/picks` (JSON UTF-8).

## Mise en place (une fois)

1. L'admin de Game Tracker te donne une clé `bk_live_…` portant le droit `write:tennis-picks`. Elle agit au nom d'UN seul joueur (toi).
2. Mets-la dans `.env.local` : `GAMETRACKER_PICKS_KEY=bk_live_…` (jamais dans le code, jamais dans une conversation).
3. Sur Vercel : Settings > Environment Variables > `GAMETRACKER_PICKS_KEY`, type **sensitive**, puis redéploie (une variable ne s'applique qu'aux nouveaux déploiements).
4. Relie chaque tournoi à son tournoi Game Tracker. Sans lien, rien n'est envoyé. Deux façons :
   - depuis le panneau Game Tracker du Dashboard du tournoi : « Lire Game Tracker » propose la liste des tournois correspondants (même circuit, même année, même tableau) ; choisis-en un et clique sur **Relier** ;
   - ou depuis la page « Synchroniser le bracket de Thomas » (`/import/thomas`), qui ne liste que les tournois présents dans l'API bracket de Thomas (Lyon n'y est pas, alors qu'il est dans l'API picks).
   Le lien est le même dans les deux cas (`tn_bracket_externe_tournois.tournament_id_interne`).

## Utilisation

**Dashboard** d'un tournoi, panneau repliable **Game Tracker** (bouton « Synchroniser avec Game Tracker et Thomas », appelé « Lire Game Tracker » ci-dessous ; l'onglet Picks n'a plus qu'un lien vers ce panneau) :

1. **Lire Game Tracker** : affiche le tour ouvert, l'heure de verrou, ton pick actuel chez eux, le classement (rang, ex æquo compris) et ce qui serait envoyé. Les **tours à venir** (`toursAVenir`, picks à l'avance) sont listés dessous, chacun avec son verrou, ton pick actuel chez eux et son aperçu d'envoi.
2. **Envoyer sur Game Tracker** : un seul POST, pour UN tour (le tour ouvert ou un tour à venir, un bouton par tour). Après l'envoi, l'app relit ton pick RÉEL de ce tour et signale tout écart.

Pour un tour à venir, l'app envoie ce qui est posé chez nous pour ce tour : les picks validés, et, quand rien n'est validé pour ce tour, **tes réservations** de l'écran Picks (vue « Moi » seulement : la clé agit en ton nom). C'est ce qui permet de poser chez Game Tracker les QF pendant les huitièmes, alors que l'app ne propose encore que « Réserver ». La ligne d'aperçu indique « ta réservation ». Un pick validé pour le même tour l'emporte sur la réservation ; un joueur déjà validé à un autre tour n'est pas renvoyé. Ni pick ni réservation = rien n'est envoyé.

**Lire = tout rapatrier, et envoyer mes picks validés (depuis le 2026-11-08).** Le bouton « Lire Game Tracker » d'un tournoi lit Game Tracker, aligne les tours verrouillés, synchronise le bracket de Thomas (résultats, pronostics Moi/Laki/Thomas, points : mêmes règles que `/import/thomas`) puis envoie mes picks VALIDÉS du tour ouvert s'ils diffèrent de ceux de Game Tracker. Garde-fous (fonction pure `decisionEnvoiAuto`) : une simple réservation ne part jamais avec « Lire » ; rien si le tour est verrouillé, si le joueur est hors pool ou en cas de doute ; un côté n'est jamais vidé ; après l'envoi on relit le pick RÉEL et on signale les écarts. Le bouton « Lire Game Tracker » de l'accueil, lui, ne fait que lire.

Rien ne part tout seul à l'ouverture de la page ni par cron : il faut un clic sur « Lire » (ou « Envoyer ») d'un tournoi.

**Propositions alignées sur Game Tracker.** Après une synchronisation, l'onglet Picks (plan, plan B, « Contre Laki et Thomas », « Tous les joueurs ») ne propose que les joueurs de la liste renvoyée par Game Tracker pour chaque tour (`lib/listesGT.ts`), jamais une règle devinée. Les refusés sont cachés ; la case « Montrer ceux refusés » les affiche avec leur repère (**hors pool GT**, **déjà pické GT**), sans pouvoir les picker. La liste est gardée dans le navigateur (`PoolGameTracker.tsx`), avec son heure de lecture : il faut synchroniser une fois par appareil, puis après chaque tour (une liste lue avant la fin du tour précédent est ignorée quand le tour commence). Jamais appliquée à la vue d'un autre participant. Le recoupement par le nom se fait aussi à l'envoi.

## Tours verrouillés : Game Tracker fait foi

À chaque **Lire Game Tracker**, l’app lit aussi `tours[]` (les tours verrouillés ou terminés, avec les picks de **tous** les joueurs) et recopie ces picks dans les nôtres, pour Moi, Laki et Thomas (« moustiton » chez eux, même correspondance que `lib/bracketImport.ts`). Le panneau affiche la liste des changements appliqués.

- Le tour ouvert n’est jamais réécrit.
- Chaque position est traduite en notre joueur (premier tour du tableau) puis recoupée par le nom : un seul désaccord, rien n’est aligné (message dans le panneau).
- Un côté vide chez eux vide le nôtre ; un pseudo inconnu est ignoré (avertissement).
- Si un de nos picks d’un tour pas encore aligné réutilise, dans le même stock, un joueur pris chez eux, il est retiré (un joueur une fois par tournoi **et par participant** ; plusieurs participants peuvent prendre le même joueur).
- Les points sont recalculés depuis nos résultats de matchs : si notre tableau est en retard, ils le sont aussi jusqu’à la mise à jour.

Code : `lib/gameTrackerAlignement.ts` (plan, pur, testé) et `db/gameTrackerAlignement.ts` (lecture, puis écriture service role).

## Vérifier l’API en direct (lecture seule)

`npm run verify:game-tracker` liste les tournois jouables ; `npm run verify:game-tracker -- --tournoi=<id>` affiche en plus le tour ouvert, le pool, ton pick et le classement. Il passe par le même client et les mêmes lecteurs que l'app : si Game Tracker change la forme de ses réponses, il échoue ici avec le chemin fautif. Il n'envoie jamais de POST.

## Règles de Game Tracker (appliquées par leur serveur, les mêmes que dans l'app)

- Chaque tour : un joueur du haut du tableau et un du bas. En demi-finale et finale : un seul pick, dans `haut`.
- On pique dans le pool du tour (8 candidats par moitié avant les huitièmes, tous les joueurs en lice ensuite). Un joueur ne se pique qu'une fois par tournoi.
- **Picks à l'avance** : le POST accepte tout tour pas encore verrouillé, pas seulement le tour ouvert (plus d'erreur « pas encore ouvert »). Le GET donne `tourOuvert` et `toursAVenir` (même format : pool et ton pick).
- Un tour s'ouvre dès le premier match du tour précédent : certains candidats sont `enAttente`. Si l'un d'eux perd, **Game Tracker redirige automatiquement le pick vers le vainqueur** (ou le vide s'il a déjà été pické). Il faut donc relire avant le verrou.
- Le tour se verrouille au début de son premier match (`lockAt`). Avant, le pick se remplace à volonté.
- Le POST **remplace le pick du tour en entier** (`haut` et `bas` obligatoires). `haut: null, bas: null` retire ton pick du tour ; un seul côté posé est un **pick partiel**, qui ne rapporte que sur le joueur posé. (L'app n'a pas de bouton « retirer » : elle ne vide jamais un côté, elle renvoie celui que Game Tracker a déjà.)
- Seuls les inscrits au tournoi jouent : sinon 403 « Tu n'es pas inscrit à ce tournoi ».
- Le GET ne modifie rien côté serveur : on peut le rappeler à volonté (l'app ne le fait quand même qu'au clic sur « Lire »).
- Classement : `rang` (égalité = même rang : 1, 1, 3) et prix partagé.

Côté bracket de Thomas : `verrouille` passe à vrai au début du 1er match du tournoi (plus 3 h avant), `lockAt` est cohérent, et seuls les participants inscrits apparaissent. L'app lit déjà ces champs tels quels.

## Ce que fait l'app pour rester sûre

- Positions recalculées côté serveur depuis tes picks (position du joueur au premier tour), puis recoupées avec le **nom** du pool Game Tracker : un seul désaccord et rien n'est envoyé.
- Refus avant envoi si : tour verrouillé (ou plus ouvert aux picks), joueur hors pool, joueur déjà pické chez eux, mauvais côté du tableau.
- Un côté que tu n'as pas posé ici est renvoyé tel que Game Tracker l'a déjà : l'envoi ne vide jamais un côté par accident. Aucun pick chez toi pour le tour = rien n'est envoyé.
- L’envoi n’écrit rien dans notre base : il ne modifie pas tes picks locaux.

## Erreurs de l'API

| Code | Sens |
|---|---|
| 401 | Clé absente, invalide, révoquée ou expirée |
| 403 | La clé ne permet pas de poser des picks tennis, ou plus d'accès au tennis ; tour verrouillé ; « Tu n'es pas inscrit à ce tournoi » (la raison donnée par Game Tracker est affichée) |
| 404 | Tournoi introuvable / jeu de picks fermé ; tour inexistant |
| 422 | Un seul pick en demi/finale ; joueur hors pool ; joueur déjà pické ; position hors tableau |
| 429 | Plus de 60 requêtes par minute (en-tête `Retry-After`) |
| 500 | Erreur serveur, réessayer plus tard |

Un refus de règle (403/404/422 avec `enregistre: false`) s'affiche avec la raison donnée par Game Tracker ; rien n'est enregistré et le pick d'avant reste en place.

## Code

| Fichier | Rôle |
|---|---|
| `lib/gameTrackerPicks.ts` | Module pur : lecture des réponses, picks -> positions, `preparerEnvoi`, `ecartsApresEnvoi` |
| `lib/listesGT.ts` | Pur : joueurs acceptés par tour, liste périmée ou non |
| `externe/gameTrackerPicksClient.ts` | HTTP (GET tournois / état, POST pick), clé jamais affichée |
| `db/gameTrackerPicks.ts` | Lecture seule de notre base (lien, tableau, mes picks) |
| `app/tournoi/[id]/picks/gameTrackerActions.ts` | Server Actions `lireGameTracker` / `envoyerGameTracker` (session exigée) |
| `app/tournoi/[id]/picks/PanneauGameTracker.tsx` | Panneau du Dashboard du tournoi |

Tests : `npx vitest run lib/__tests__/gameTrackerPicks.test.ts externe/__tests__/gameTrackerPicksClient.test.ts` (ou `npm run test:components`).
