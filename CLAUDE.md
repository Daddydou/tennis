@AGENTS.md



\# Tennis App



Jeu de picks ATP/WTA + fantasy + simulateur de bracket, mono-utilisateur.

Next.js 16, Supabase (RLS), Tailwind 4, Vitest. Le projet le plus abouti

de tous les miens : sécurité et tests exemplaires, c'est le modèle à suivre

pour les autres.



\## Commandes



\- npm run dev

\- npm run test:components

\- npm run test:bracketsim (et les autres test:\*)

\- npm run verify:rls



\## Où est quoi



\- lib/ : moteur pur (scoring, elo, montecarlo, optimizer, bracketSim) — ne dépend ni de Next ni de Supabase, testable seul

\- db/\*.ts : requêtes vers la base (supabase/ ne contient plus que migrations/, attendu par la CLI Supabase)

\- supabase/migrations/ : SQL, 29 migrations à ce jour (voir MIGRATIONS.md)

\- externe/ : clients HTTP d'API tierces, sans Next ni Supabase (thomasClient.ts : API bracket de Thomas, GET seulement, clé THOMAS\_API\_KEY jamais affichée). Synchro manuelle : npm run sync:bracket-thomas -- --liste | --tournoi=<id> [--apercu] [--ecraser]. Si tournament_id_interne est posé (à la main), la synchro reporte aussi les pronostics Moi/Laki/Thomas dans tn_bracket_round_picks (lib/bracketExternePont.ts + db/bracketExternePont.ts) : emplacements vides seulement, écarts signalés sans écraser (sauf --ecraser), jamais de suppression.

\- Import depuis l'API tennis (Matchstat via RapidAPI, clé RAPIDAPI\_KEY jamais affichée, 50 requêtes/jour) : externe/tennisApiClient.ts (HTTP) → lib/extract/matchstat.ts (conversion pure en extrait du bookmarklet, testée sur fixtures réelles) → db/importApi.ts (correspondance des joueurs via tn\_player\_source\_ids, cotes) → importerExtraitCoeur. Bouton dans /import, mise à jour auto en mode 'api' toutes les 6 h. Voir docs/import-auto.md.

\- auth/ : mot de passe unique + cookie signé (session.ts, garde.ts)

\- app/tournoi/\[id]/simulateur/ : simulateur de bracket (Monte Carlo, scénarios de victoire)

\- Tournoi sans jeu Bracket : lib/sansBracket.ts (liste d'ids ; tout autre tournoi a un bracket par défaut). Pas d'onglet Bracket ni d'appel à l'API bracket de Thomas ; Prédictions passe sous Tableau, le Simulateur de picks sous Picks.

\- Import automatique (voir docs/import-auto.md) : lib/extract/ = portage pur des snippets ATP/WTA (parité testée), db/importCoeur.ts = cœur d'import SANS garde de session (l'appelant vérifie : session pour l'action, jeton x-import-token / IMPORT\_AUTO\_TOKEN pour /api/import-auto/{etat,ingest,run}), tables privées tn\_import\_auto / tn\_import\_log (0026, aucune lecture publique). Cron WTA = GitHub Actions (.github/workflows/import-auto.yml), ATP = userscript tools/userscript/ (npm run build:userscript après toute modif de lib/extract/).
\- Elo maison (voir docs/elo-maison.md) : lib/eloMaison.ts (moteur pur), lib/eloMaisonIdentites.ts (homonymes, valeur par défaut 2000 ATP / 2100 WTA), lib/eloMaisonSuivi.ts (retard du suivi quotidien, réserve de quota API), db/eloMaison.ts (mise à jour quotidienne dans le cron), tables tn\_elo\_maison / tn\_elo\_maison\_suivi (0028). SOURCE_ELO=maison (Vercel) fait lire cette table à la place de ta_elo (db/elo.ts). Recherche, comparaisons et ré-amorçage : recherche/elo-maison/ (jamais de ré-amorçage sans lire docs/elo-maison.md).
\- Quota API tennis : 50 requêtes / 24 h glissantes, partagées entre tableaux, Elo maison quotidien et rattrapages (externe/tennisApiClient.ts : quotaApi).

\## Règles



\- Toute écriture passe par supabaseAdmin() après sessionValide(), dans chaque Server Action.

\- Jamais de clé secrète préfixée NEXT\_PUBLIC\_.

\- Nouvelle migration = nouveau fichier numéroté + une ligne ajoutée dans MIGRATIONS.md.

\- Le barème du jeu est dans lib/scoring.ts, déjà validé : ne pas le réimplémenter ailleurs (voir README « Où corriger le barème des picks »). Ses règles datées sont dans lib/picksRegles.ts (pointsForfaitPour : forfait gagné à 10 pts dès le 2026-10-05 en bo3, miroir SQL tn_points_forfait, migration 0025) ; seuls tn_recompute_picks et le Score de référence l'utilisent, le Fantasy et le Bracket gardent le défaut 5.

\- lib/ est LA référence : c'est tennis-picks (autre dossier) qui en a une copie dépassée, pas l'inverse.
\- Région Vercel : dub1 (vercel.json), à côté de la base Supabase (eu-west-1, Irlande). En iad1 (défaut, États-Unis), chaque requête traversait l'Atlantique : 2 à 3,5 s par écran de tournoi. Ne pas changer sans déplacer la base. Écrans lents : lancer les lectures indépendantes en Promise.all, jamais en cascade.
\- Onglet Procédures (/procedures) : mode d'emploi de tous les gestes, contenu dans app/procedures/procedures.ts. Quand un geste change ou qu'on en crée un (nouvel import, nouvelle variable, nouvelle commande...), mettre à jour la fiche dans la MÊME PR (et sa date `maj`). Jamais de valeur secrète dedans, seulement le nom des variables.



\## Sécurité (ne pas affaiblir)



\- Auth : mot de passe unique (APP\_PASSWORD), aucun compte. Le cookie tn\_session ne contient qu'une date d'expiration signée HMAC-SHA256 (auth/session.ts) : rien en base, comparaison en temps constant.

\- proxy.ts ne fait que rediriger vers /login : ce n'est PAS la protection. Chaque Server Action et chaque route app/api/\*\* revérifie la session elle-même (sessionValide() / exigerSession() de auth/garde.ts). Seules exceptions : /api/agent/\* accepte aussi un Bearer AGENT\_API\_TOKEN, et GET /api/verif/<controle> n'accepte QUE l'en-tête x-verif-token (voir « Vérifier la prod »).

\- RLS : toutes les tables sont en lecture publique (policy select pour anon) et sans aucune policy d'écriture ; les écritures passent uniquement par la service role, côté serveur (db/server.ts, protégé par import 'server-only').

\- Nouvelle table = RLS activée + policy de lecture + revoke/grant select dans la migration, ET ajout dans la liste TABLES de scripts/verifier-rls.mjs (npm run verify:rls doit afficher « Tout est conforme »).

\- Garde-fou NEXT\_PUBLIC\_ : supabaseAdmin() refuse de démarrer si NEXT\_PUBLIC\_SUPABASE\_SERVICE\_ROLE\_KEY existe (clé qui serait inlinée dans le bundle navigateur). Ne pas retirer ce test.



## Game Tracker : picks (lecture ET écriture, seule exception à « jamais d'écriture chez Thomas »)

L'API `https://bowling-tracker-phi.vercel.app/api/v1/tennis/picks` permet de lire le jeu de picks de Game Tracker et d'y poser MES picks du tour ouvert. Doc complète : docs/game-tracker-picks.md.

- Code : lib/gameTrackerPicks.ts (pur : lecture des réponses, picks -> positions, construction de l'envoi), externe/gameTrackerPicksClient.ts (HTTP), db/gameTrackerPicks.ts (lecture seule de notre base), app/tournoi/[id]/picks/gameTrackerActions.ts (Server Actions) et PanneauGameTracker.tsx (affiché sur le Dashboard du tournoi, mes picks uniquement ; l'onglet Picks n'a qu'un lien).
- Clé : `GAMETRACKER_PICKS_KEY` (droit write:tennis-picks, agit au nom d'UN seul joueur). Jamais préfixée NEXT_PUBLIC_, jamais affichée, jamais journalisée. Claude ne la génère pas : c'est l'admin de Game Tracker qui la délivre.
- Le seul POST autorisé est `POST /picks`, depuis `envoyerGameTracker`, après `sessionValide()`, déclenché par un bouton MANUEL : « Envoyer sur Game Tracker », ou (depuis le 2026-11-08, à la demande explicite de l'utilisateur) le bouton « Lire Game Tracker » d'UN tournoi, qui envoie alors mes picks VALIDÉS du tour ouvert (jamais une simple réservation, jamais un tour verrouillé, jamais un côté vidé, rien au moindre doute ; décision pure : `decisionEnvoiAuto` dans lib/gameTrackerPicks.ts ; pick réel relu ensuite). Le même bouton synchronise aussi le bracket de Thomas (GET, `ecrireBracketExterne` + `pontVersRoundPicks`). Aucun envoi à l'ouverture de la page, aucun cron, le bouton « Lire Game Tracker » de l'accueil ne fait que lire (aucun POST).
- Les positions envoyées sont TOUJOURS recalculées côté serveur depuis nos picks (le client ne les fournit que pour confirmer ce qu'il a vu). Au moindre doute (nom différent à la même position, joueur hors pool, tour verrouillé), on n'envoie rien.
- Le POST remplace le pick du tour en entier : un côté non posé chez nous est renvoyé tel que Game Tracker l'a déjà, jamais vidé par accident.
- Game Tracker peut rediriger un pick après coup (joueur « en attente » éliminé) : après chaque envoi on relit le pick RÉEL et on signale les écarts.
- Pas d'appel à chaque affichage de page (la doc de l'API le déconseille) : seul le bouton « Lire Game Tracker » interroge.
- Lien tournoi interne <-> tournoi Game Tracker : le même que celui du pont de Thomas (tn_bracket_externe_tournois.tournament_id_interne), lu à l'envers. Aucune migration. Posé depuis /import/thomas, OU depuis le panneau Game Tracker (action `lierGameTracker`, sur choix explicite parmi les tournois de l'API picks de même circuit/année/tableau) : nécessaire pour un tournoi présent côté picks mais absent de l'API bracket de Thomas (cas de Lyon). Écritures en base : ce lien, et l'alignement ci-dessous (service role après sessionValide).
- Tours verrouillés chez Game Tracker = LEUR jeu fait foi : chaque « Lire Game Tracker » (bouton manuel) recopie dans tn_picks les picks de Moi, Laki et Thomas (pseudo « moustiton ») pour tous les tours de `tours[]` sauf le tour ouvert (lib/gameTrackerAlignement.ts pur + db/gameTrackerAlignement.ts). Position -> joueur du premier tour, recoupée par le nom : un seul désaccord et rien n'est aligné. Un de nos picks d'un tour non aligné qui réutiliserait, dans le même stock, un joueur pris chez eux est retiré. Rappel de la règle : un joueur ne sert qu'une fois par tournoi ET PAR PARTICIPANT ; plusieurs participants peuvent prendre le même joueur.

## Game Tracker : Fantasy tennis (lecture seule)

Doc : docs/game-tracker-fantasy.md. Partie NBA de l'API volontairement ignorée.

- Code : lib/gameTrackerFantasy.ts (pur), externe/gameTrackerFantasyClient.ts (GET seulement), db/gameTrackerFantasy.ts (lecture), app/tournoi/[id]/fantasy/gameTrackerFantasyActions.ts et PanneauFantasyGT.tsx.
- Même clé que les picks (`GAMETRACKER_PICKS_KEY`), avec le droit `read:fantasy` ajouté par l'admin de Game Tracker.
- Bouton manuel uniquement, réponses gardées 15 minutes (copieFantasyGT.ts, demande de leur admin : ne pas contourner), rien n'est écrit en base, points affichés = les leurs (jamais recalculés). Notre modèle n'ajoute que ses espérances, sur les joueurs retrouvés à la même place ET sous le même nom.

## Vérifier la prod (point de contrôle /api/verif)

GET /api/verif/<controle> permet de vérifier la prod SANS cookie de session ni AUTH_SECRET.
Code : app/api/verif/[controle]/route.ts (porte), db/verif.ts (contrôles), auth/session.ts (verifierJetonVerif).

- Contrôles disponibles (liste FIXE) :
  - `sante` : dernières dates de calcul (matchs, projections, fantasy, historique) des tournois en cours. Aucune donnée personnelle.
  - `fantasy-equipe?tournoi=<uuid>` : équipe stockée dans tn_fantasy_historique contre équipe affichée (equipeEvalueeFigee), booléen `identique` + `ecarts`.
- Accès : en-tête `x-verif-token` = VERIF_TOKEN (32 caractères minimum). VERIF_TOKEN absent, jeton faux ou contrôle inconnu : 404 côté route, 401 côté proxy (comme toute route /api sans session). Seul GET passe.
- Le jeton est créé par l'utilisateur (Vercel « sensitive » + .env.local). Claude ne le génère pas, ne l'affiche pas, ne le journalise pas.

Procédure (bash), le jeton ne passe jamais ni à l'écran, ni dans l'historique, ni dans les arguments de processus :

```bash
VERIF_TOKEN="$(grep '^VERIF_TOKEN=' .env.local | cut -d= -f2-)"
printf 'x-verif-token: %s\n' "$VERIF_TOKEN" | curl -sS -H @- "https://tennis-nine-zeta.vercel.app/api/verif/sante"
printf 'x-verif-token: %s\n' "$VERIF_TOKEN" | curl -sS -H @- "https://tennis-nine-zeta.vercel.app/api/verif/fantasy-equipe?tournoi=<uuid>"
unset VERIF_TOKEN
```

(`printf` est une commande interne du shell et `-H @-` lit l'en-tête sur l'entrée standard : la valeur n'apparaît jamais dans la ligne de commande. Ne jamais utiliser `curl -v`, qui afficherait les en-têtes envoyés.)

Règles :

- LECTURE SEULE UNIQUEMENT. db/verif.ts n'importe que supabaseAnon() (RLS = select) ; jamais supabaseAdmin(), jamais getFantasy/getProjections (qui recalculent et écrivent sur cache froid). Un test vérifie qu'aucun contrôle n'appelle supabaseAdmin().
- Pas de requête générique : un nouveau contrôle = une fonction nommée ajoutée à CONTROLES dans db/verif.ts, qui renvoie un résumé (jamais de lignes brutes, jamais de clé ni de secret), + son test.
- L'allowlist du proxy ne couvre que `GET /api/verif/<un segment>` avec jeton valide. Ne pas l'élargir.

Faire tourner le jeton (en cas de doute, ou régulièrement) :

1. L'utilisateur génère une nouvelle valeur lui-même (ex. `openssl rand -base64 32`), sans la coller dans une conversation.
2. Vercel : Settings > Environment Variables > VERIF_TOKEN > Edit (type sensitive), puis redéployer (les variables ne s'appliquent qu'aux nouveaux déploiements).
3. Remplacer la valeur dans .env.local.
4. Contrôle : `sante` doit répondre 200 avec le nouveau jeton, 401/404 avec l'ancien.

Pour couper l'accès d'urgence : supprimer VERIF_TOKEN dans Vercel et redéployer (la route répond alors 404 à tout).



\## Je suis débutant



\- Réponds-moi toujours en français.

\- Explique simplement ce que tu fais et pourquoi.

\- Demande avant toute suppression de fichier ou migration.

