# Import automatique des tableaux

## Depuis l'API tennis (recommandé, ATP et WTA, sur téléphone)

Depuis la migration 0027, `/import` commence par **Tournois de la semaine** :
les tournois ATP/WTA du circuit principal qui commencent entre il y a 10 jours
et dans 9 jours, lus dans le calendrier de l'API tennis (Matchstat, via
RapidAPI). Un appui sur **Importer le tableau** suffit :

1. le serveur lit le tableau dans l'API (1 requête) — tableau, résultats,
   forfaits (« w/o »), abandons (« ret. »), qualifiés/WC/LL et cotes
   avant-match dans la même réponse ;
2. il le convertit en extrait du bookmarklet (`lib/extract/matchstat.ts`) et
   l'importe par le même chemin qu'un collage ;
3. le tournoi passe en surveillance **mode `api`** : le workflow GitHub le
   réimporte toutes les **6 h** jusqu'à la finale, sans navigateur ni
   userscript ;
4. les cotes des matchs à venir sont archivées (`tn_odds`,
   `tn_odds_historique`), avec les **vraies cotes** du bookmaker
   (`cote_a`/`cote_b`) en plus de la probabilité sans marge.

**Joueurs.** La source a ses propres identifiants et donne l'état civil
complet (« Maria Camila Osorio Serrano » pour « C. Osorio »). Au premier
import, chaque joueur est rapproché par le nom (formes « X. Nom », pays
concordant) ; la correspondance est ensuite mémorisée dans
`tn_player_source_ids` et ne dépend plus du nom. Un joueur retrouvé garde son
ID et son nom de la base (donc son Elo Tennis Abstract) ; un inconnu est créé
avec un ID préfixé `ms`. Deux noms ambigus (les deux « X. Wang ») ne sont
jamais fusionnés : leur correspondance est déclarée dans la migration 0027.

**Classement.** À chaque import ou mise à jour depuis l'API, le classement
officiel (500 premiers, `ranking/singles`) est lu une fois par jour et par
circuit, puis écrit dans `tn_players.rank` pour les joueurs du tableau : c'est
lui qui décide des paliers de la Fantasy. Il passe par l'identifiant de l'API,
donc sans homonyme. S'il ne peut pas être lu, l'import continue, le dit, et
l'équipe Fantasy n'est pas figée tant que le classement manque
(`lib/classementApi.ts`, `db/importApi.ts`).

**Quota.** Plan Basic : **50 requêtes par jour**, plafond strict. Une
importation ou mise à jour = 1 requête ; le calendrier = 2 requêtes par jour
(cache Next de 24 h). Avec 6 tournois surveillés : 6 × 4 + 2 ≈ 26 par jour.
Chaque bouton « Mettre à jour maintenant » en consomme 1.

**Prérequis.** Variable `RAPIDAPI_KEY` dans Vercel (type sensitive) et dans
`.env.local`. Sans elle, la section est désactivée et rien d'autre ne change.

**À savoir.** Un tournoi déjà importé par le bookmarklet n'est pas réimporté
depuis l'API (refus explicite : on ne crée pas un second tournoi). Les abandons
sont enregistrés `retired` (le bookmarklet WTA les marquait `completed`).

## Bookmarklet et userscript (secours)

Après le **premier import manuel** d'un tournoi (écran `/import`, collage),
le tournoi est « surveillé » : il est réimporté toutes les ~12 h
jusqu'à ce que la finale soit importée. Rien d'autre ne change pour l'import
manuel.

La synchro du bracket de Thomas (`npm run sync:bracket-thomas`) reste
**manuelle** : l'import automatique ne la déclenche jamais.

## Qui fait quoi

| Circuit | Mode par défaut | Qui récupère la page draws | Quand |
|---|---|---|---|
| ATP / WTA | `api` | Vercel, dans l'API tennis, appelé par le workflow GitHub `import-auto.yml` | passages à 00, 06, 12 et 18 h UTC, dû toutes les 5 h 30 |
| WTA | `serveur` | Vercel, appelé par le workflow GitHub `import-auto.yml` | mêmes passages, dû toutes les 11 h 30 |
| ATP | `navigateur` | Le userscript Tampermonkey, dans ton navigateur | toutes les 30 min sur un onglet atptour.com ouvert, si le tournoi est dû |

- atptour.com répond **403 Cloudflare** aux requêtes serveur : seul ton
  navigateur (qui a le cookie Cloudflare) peut lire la page. D'où le userscript.
- wtatennis.com renvoie le tableau complet côté serveur. Si un jour la page
  devient inaccessible depuis Vercel, passer le tournoi en mode `navigateur`
  (voir plus bas) : le userscript s'en charge alors aussi.

Un tournoi est **dû** s'il est actif et que son dernier import réussi date de
plus de 11 h 30 (ou s'il n'a jamais été importé automatiquement). Après un
échec automatique, pas de nouvel essai pendant 1 h.

Un tableau **inchangé** (même empreinte que le dernier import) n'est ni
réimporté ni recalculé : le passage est seulement journalisé « inchangé ».

## Arrêt de la surveillance

Évalué après chaque import et au début de chaque passage du cron :

1. le match de finale (`round = 'F'`) a un vainqueur en base → `finale_importee` ;
2. le tournoi est `completed`, ou sa date de fin + 2 jours est dépassée → `fin_tournoi` ;
3. 21 jours après le premier import → `plafond_21j` ;
4. bouton « Arrêter la surveillance » dans `/import` → `manuel`.

« Reprendre » (même écran) relance la surveillance et remet le compteur des
21 jours à zéro. Un tournoi dont la finale est déjà en base sera recoupé au
passage suivant.

## Voir ce qui se passe

`/import` (connecté), section **Imports automatiques** : mode, dernier succès,
prochain passage prévu, échecs consécutifs, dernière erreur, motif d'arrêt et
10 derniers passages. Un **bandeau rouge** apparaît dès 2 échecs consécutifs
sur un tournoi actif.

Côté WTA, le workflow GitHub **échoue** dès qu'un tournoi est en erreur :
GitHub t'envoie alors un e-mail (alerte gratuite).

## Installer le userscript (ATP)

1. Installer l'extension **Tampermonkey** dans Chrome
   (Chrome Web Store → « Tampermonkey »). Dans `chrome://extensions`, activer
   le **mode développeur** (Chrome l'exige pour les userscripts récents), puis
   dans les détails de Tampermonkey, autoriser l'accès aux sites.
2. Tableau de bord Tampermonkey → **Utilitaires** → *Importer depuis un
   fichier* → choisir `tools/userscript/import-auto.user.js`
   (ou créer un nouveau script et coller le contenu du fichier).
3. Ouvrir une page `https://www.atptour.com/…`. Au premier passage, le script
   demande le **jeton** : coller la valeur de `IMPORT_AUTO_TOKEN` (la même que
   sur Vercel). Il est rangé dans le stockage de Tampermonkey, jamais dans le
   fichier. Si tu annules, il ne redemande pas avant 24 h.
4. Tampermonkey demande ensuite l'autorisation de joindre
   `tennis-nine-zeta.vercel.app` : choisir **Toujours autoriser le domaine**.

Un petit badge en bas à gauche de la page indique le dernier résultat
(vert = OK, rouge = erreur, gris = en cours dans un onglet d'arrière-plan).
Il ne bloque rien (transparent aux clics).

### Page draws non ouverte : onglet d'arrière-plan (depuis la 1.0.2)

Si tu es sur une autre page d'atptour.com quand un tournoi est dû, le script
télécharge d'abord la page draws (HTML brut). Si ce HTML ne contient pas le
tableau (il peut être ajouté par JavaScript), il ouvre la page draws dans un
**onglet d'arrière-plan** — sans lui donner le focus, en fin de barre
d'onglets. Le script y lit le tableau affiché, l'envoie (ou journalise
l'échec), puis **ferme l'onglet** ; au plus tard 60 s après son ouverture.

Garde-fous : au plus **une ouverture par heure et par tournoi** ; jamais pour
un tournoi pas dû ou arrêté ; seulement si le précédent échec de
téléchargement de ce tournoi date de plus de 30 min. Sinon, l'échec est
signalé au serveur comme avant. L'onglet est reconnu par une marque à usage
unique dans l'adresse (`#tennis-import-auto=…`) : une page draws que tu
ouvres toi-même n'est jamais fermée par le script.

### Mettre à jour le script

L'en-tête porte `@version` : à chaque nouvelle version, remplacer le contenu
du script dans Tampermonkey (tableau de bord → le script → éditeur → tout
remplacer par `tools/userscript/import-auto.user.js` → *Fichier* →
*Enregistrer*). Si la version ajoute une permission (`@grant`), Tampermonkey
la signale à l'enregistrement : l'accepter. Le jeton déjà saisi est conservé.

Le fichier `.user.js` est **généré** : après toute modification de
`lib/extract/` ou `tools/userscript/src/`, lancer `npm run build:userscript`
(un test échoue sinon).

**Jeton refusé** : le serveur répond de la même façon (401/404) à un jeton
faux, à une variable `IMPORT_AUTO_TOKEN` absente et à des routes pas encore
déployées en production. Le badge affiche alors « refusé » ; après **3 refus
d'affilée** (~1 h 30), le script oublie le jeton et le redemande. Pour forcer :
Tampermonkey → le script → onglet *Stockage* → vider `importAuto.jeton`.

Le script n'envoie **jamais** les cookies de l'app (requêtes anonymes) : seul
le jeton ouvre l'accès, même si tu es connecté à l'app dans le même navigateur.

### Limite honnête

Le userscript ne tourne que si **le navigateur est ouvert sur atptour.com**
(n'importe quelle page du site ; si ce n'est pas la page draws, le script
ouvre au besoin un onglet d'arrière-plan, voir plus haut). S'il n'y a aucun
onglet ouvert, rien ne se passe : le tournoi reste « dû » et sera traité à la
prochaine visite.

Suggestion : une tâche planifiée Windows qui ouvre la page draws deux fois par
jour. Planificateur de tâches → *Créer une tâche de base* → quotidienne, à
8 h 00 (puis une seconde à 20 h 00) → *Démarrer un programme* :

- Programme : `C:\Program Files\Google\Chrome\Application\chrome.exe`
- Arguments : `https://www.atptour.com/en/scores/current/<slug>/<id>/draws`

Le script se déclenche 5 s après le chargement de la page.

## Passer un tournoi WTA en mode navigateur

Si le cron échoue durablement (403, page vide depuis Vercel), basculer le
tournoi dans l'éditeur SQL Supabase :

```sql
update tn_import_auto set mode = 'navigateur' where tournament_id = '<uuid>';
```

Le userscript (sur un onglet wtatennis.com) le prendra alors en charge.

## API (jeton `x-import-token`)

Toutes répondent **404** sans jeton valide (ou si `IMPORT_AUTO_TOKEN` n'est
pas défini). Le proxy n'ouvre que ces trois couples exacts.

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/import-auto/etat` | tournois actifs : `tournament_id, tour, source_url, mode, du, dernier_succes_at` |
| POST | `/api/import-auto/ingest` | `{json, tournament_id?}` : importe une extraction ; `{tournament_id, echec}` : journalise un échec du userscript |
| POST | `/api/import-auto/run` | passage du cron ; `?dry=1` = à blanc, zéro écriture ; `?dry=1&source_url=<page wtatennis.com>` = diagnostic d'une page précise |

Test à blanc depuis un terminal bash (le jeton ne s'affiche jamais) :

```bash
IMPORT_AUTO_TOKEN="$(grep '^IMPORT_AUTO_TOKEN=' .env.local | cut -d= -f2-)"
printf 'x-import-token: %s\n' "$IMPORT_AUTO_TOKEN" | curl -sS -X POST -H @- \
  "https://tennis-nine-zeta.vercel.app/api/import-auto/run?dry=1"
unset IMPORT_AUTO_TOKEN
```

## Faire tourner le jeton

1. Générer une nouvelle valeur soi-même (ex. `openssl rand -base64 32`), sans
   la coller dans une conversation.
2. Vercel : *Settings > Environment Variables > IMPORT_AUTO_TOKEN > Edit*
   (type *sensitive*), puis **redéployer**.
3. GitHub : *Settings > Secrets and variables > Actions > IMPORT_AUTO_TOKEN*.
4. `.env.local` si tu l'y as mise.
5. Le userscript redemandera le jeton tout seul (l'ancien est refusé).

Coupure d'urgence : supprimer `IMPORT_AUTO_TOKEN` sur Vercel et redéployer —
toutes les routes répondent alors 404.
