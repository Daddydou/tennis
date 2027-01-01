# Game Tracker : lire la Fantasy tennis

Base : `https://bowling-tracker-phi.vercel.app/api/v1/fantasy` (JSON UTF-8, dates UTC). Lecture seule : une équipe se compose chez Game Tracker. L'API couvre aussi la NBA, que cette app n'utilise pas.

## Mise en place

La clé est celle des picks (`GAMETRACKER_PICKS_KEY`). L'admin de Game Tracker y a **ajouté** le droit `read:fantasy` (annoncé le 2026-12-29). Aucune nouvelle variable. Contrôle : `npm run verify:game-tracker -- --fantasy`.

## Utilisation

Écran **Fantasy** d'un tournoi, panneau **Fantasy Game Tracker**, bouton **Lire la Fantasy Game Tracker** :

- le classement de l'événement et, en dépliant une équipe, ses joueurs et leurs points match par match (tels que Game Tracker les donne) ;
- tant que le tournoi est ouvert : tes choix par tranche, et les trois joueurs que notre modèle préfère dans chacune.

Rien n'est lu à l'ouverture de la page et rien n'est écrit en base. À la demande de l'admin de Game Tracker, les réponses sont gardées en copie 15 minutes (cache de Next, `copieFantasyGT.ts`) : recliquer dans ce délai n'appelle pas leur API. L'heure de lecture est affichée. Une erreur n'est jamais gardée.

## Routes utilisées

| Route | Contenu |
|---|---|
| `GET /tennis/evenements` | Événements, du plus récent au plus ancien. `etat` : `ouvert`, `partiel`, `verrouille`, `termine` |
| `GET /tennis?evenement=<id>` | Tranches et candidats (vides une fois verrouillé), équipes, points match par match |

- Un événement regroupe un ou plusieurs tournois ; chacun se verrouille à son premier match.
- L'équipe d'un autre ne montre que ses choix des tournois verrouillés : une liste incomplète ne veut pas dire que l'équipe l'est.
- `rang` est partagé par les ex æquo (1, 1, 3). `choisiAuDepart` : joueur choisi puis remplacé dans le tableau par `joueur`.
- `points` d'un match = base × multiplicateur, arrondi. `score` : `BYE` pour un exempté.
- Limite : 60 requêtes par minute (429, en-tête `Retry-After`). L'ETag proposé n'est pas utilisé : la copie de 15 minutes suffit.

## Comment l'app retrouve le tournoi

La liste des événements ne donne ni identifiant ni année de tournoi. L'app classe les événements par ressemblance de nom, lit au plus 3 détails et confirme par le lien Game Tracker déjà posé (`tn_bracket_externe_tournois`), sinon par les joueurs : au moins 4, et 80 % de ceux cités, à la même place du tableau et sous le même nom. Sans confirmation, l'événement se choisit dans la liste.

Hypothèse à confirmer en direct : l'identifiant de tournoi de l'API Fantasy est le même que celui de l'API picks. Si ce n'est pas le cas, le recoupement par les joueurs prend le relais.

## Erreurs

Le programme teste `code` (`DROIT_ABSENT`, `CLE_EXPIREE`, `EVENEMENT_INTROUVABLE`…), jamais le texte. Traductions dans `externe/gameTrackerFantasyClient.ts`.
