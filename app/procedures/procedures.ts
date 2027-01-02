/**
 * Contenu de l'onglet « Procédures » - LE fichier à modifier quand un geste
 * change ou qu'on en crée un nouveau (la page `page.tsx` ne fait que l'afficher).
 *
 * Règles d'écriture :
 * - court et concret : des étapes qu'on peut suivre sans réfléchir ;
 * - entre `accents graves`, un nom de fichier, de bouton ou de commande ;
 * - JAMAIS une valeur secrète (clé, jeton, mot de passe) : seulement le NOM de
 *   la variable. Un test (`__tests__/procedures.test.ts`) refuse les formes les
 *   plus courantes de clés collées par erreur ;
 * - `maj` = date du dernier changement de la procédure (AAAA-MM-JJ) ;
 * - `doc` = où trouver le détail complet quand il existe.
 */

export type Procedure = {
  /** Identifiant stable, sert de lien (`/procedures#id`). Lettres, chiffres, tirets. */
  id: string;
  titre: string;
  /** Une phrase : à quoi ça sert. */
  resume: string;
  /** Quand la faire. */
  quand: string;
  etapes: string[];
  /** Pièges à connaître (optionnel). */
  attention?: string[];
  /** Détail complet ailleurs (optionnel). */
  doc?: string;
  maj: string;
};

export type Groupe = {
  id: string;
  titre: string;
  procedures: Procedure[];
};

export const GROUPES: Groupe[] = [
  {
    id: 'semaine',
    titre: 'Chaque semaine',
    procedures: [
      {
        id: 'importer-tournoi',
        titre: 'Importer le tableau d’un tournoi',
        resume: 'Charger un nouveau tournoi ATP ou WTA dans l’app.',
        quand: 'Dès que le tirage au sort est publié.',
        etapes: [
          'Ouvrir le menu (les deux traits en haut à gauche), section `Outils`, puis `Importer` et regarder la section `Tournois de la semaine`.',
          'Appuyer sur `Importer le tableau` en face du tournoi (1 requête API).',
          'Le tournoi est alors surveillé : l’app le remet à jour toute seule toutes les 6 h jusqu’à la finale.',
          'Lire le message de fin : `Classement ATP du ... : n joueur(s) classé(s)` confirme que le classement officiel de la semaine a été lu (il décide des paliers de la Fantasy).',
          'Vérifier dans le menu, section `Tournois`, que le tableau s’affiche et que les cotes sont là.',
        ],
        attention: [
          'Message `Classement ... non lu` : le tableau est bon, mais les paliers de la Fantasy restent sur l’ancien classement. L’équipe n’est pas figée ; la mise à jour suivante réessaie.',
          'Quota de l’API : 50 requêtes par jour, partagées avec l’Elo maison. Éviter de multiplier `Mettre à jour maintenant`.',
          'Message `trop de requêtes à la fois` : ce n’est pas le quota du jour. L’app a déjà réessayé seule ; recharger la page après quelques secondes.',
          'Un tournoi déjà importé avec le bookmarklet n’est pas réimporté depuis l’API (volontaire).',
          'Masters (Finals) : `Importer le tableau` et `Mettre à jour maintenant` mettent à jour les résultats du Masters (poules, demies, finale). Si une joueuse a été remplacée avant le tournoi, la remplaçante est détectée et mise à sa place automatiquement (message « Remplaçante prise en compte »). En cas de doute, rien n’est écrit et un message explique pourquoi. Un Masters cr\u00e9\u00e9 depuis Game Tracker (identifiant gt:) est retrouv\u00e9 par sa surveillance (m\u00eame circuit, m\u00eame nom d\u2019API, m\u00eame ann\u00e9e) : \u00ab aucun match dans cette extraction \u00bb ne doit plus appara\u00eetre pour lui.',
        ],
        doc: 'docs/import-auto.md',
        maj: '2027-01-01',
      },
      {
        id: 'poser-picks',
        titre: 'Poser ses picks',
        resume: 'Choisir ses joueurs pour le tour ouvert.',
        quand: 'À chaque tour, avant le premier match du tour.',
        etapes: [
          'Ouvrir le tournoi puis `Picks`, vue `Moi` (l’ancien onglet `Plan` est devenu cet écran). Raccourci : sur la carte du tournoi de l’accueil, le bouton `Picks` (ou `Tableau`) ; le nom du tournoi ouvre le Dashboard.',
          'Choisir une façon de jouer (`Prudent`, `Équilibré`, `Audacieux` ou `Contre Laki et Thomas`) : le plan propose un joueur pour chaque pick restant du tournoi.',
          'Garder la proposition ou en choisir une autre (`plan B`, ou une case du grand tableau) : le reste du plan s’adapte.',
          'Le grand tableau ne liste que les joueurs encore en course pour le tour à picker (ex. les QF quand le R16 est verrouillé), avec leur Elo du jour. Adversaire connu : écart d’Elo, % de victoire et points du match. Adversaire pas encore connu : les deux adversaires possibles (Elo seul, sans écart ni %) et les points du match pour chacun. Les points des tours suivants et « Déjà pris par » sont aussi affichés ; tris, filtre par moitié et `Masquer ceux déjà pickés` restent disponibles.',
          'Appuyer sur `Valider` dans le plan (ou `Valider les 2 picks du tour`), ou directement sous le nom du joueur dans `Tous les joueurs`, qui permet aussi de `Remplacer` un pick déjà validé du tour.',
        ],
        attention: [
          'Seul le tour dont les joueurs sont connus se valide. Avant, l’écran dit « validation à la fin du R32 » : on peut déjà `Réserver` : la réservation est gardée par l’app sur tous les appareils, mais ce n’est pas un pick (rien n’est compté, rien ne part tout seul). Pour la poser chez Game Tracker, voir « Envoyer ses picks sur Game Tracker ».',
          'Un joueur ne se pique qu’une fois par tournoi PAR participant : Moi, Laki et Thomas peuvent prendre le même joueur.',
          'Vérifier pour qui on pique : un bandeau orange s’affiche quand on modifie les picks de Laki ou de Thomas.',
          '`Retirer` un pick validé demande une confirmation (`Oui, retirer`).',
          'Quand tous les picks sont posés, l’écran garde le plan (avec l’Elo et les points espérés de chaque pick) et le grand tableau : pour changer de joueur avant le verrou, `Retirer` le pick puis `Valider` un autre.',
          'Après une synchronisation (Dashboard), le plan et `Tous les joueurs` ne proposent que les joueurs acceptés par Game Tracker. La liste est gardée sur l’appareil utilisé, avec son heure de lecture : synchroniser une fois sur le téléphone et une fois sur l’ordinateur, puis après chaque tour. La case `Montrer ceux refusés par Game Tracker` affiche les autres.',
          'En demi-finale et en finale : un seul pick.',
          'Masters (ATP Finals, WTA Finals) : l’onglet `Picks` propose aussi `Prudent`, `Équilibré`, `Audacieux` et `Contre Laki et Thomas` pour TOUT le tournoi (poules, demie, finale). Chaque carte donne les points attendus et la chance de finir devant Laki et Thomas ; le bilan détaille mauvais cas et bon cas. Les plans sont recalculés à chaque chargement, donc après chaque résultat importé. Le panneau `Game Tracker` envoie les picks de la stratégie choisie, tour ouvert seulement, après un clic.',
          'Masters : en haut de l’onglet `Picks`, les pastilles `Moi`, `Laki`, `Thomas` (avec leurs points Picks) permettent de voir les picks des autres, comme sur Paris. Pour Laki et Thomas, c’est en LECTURE SEULE (journée par journée et par poule, demie, finale) : leurs picks arrivent par `Lire Game Tracker`, une fois le tour verrouillé chez Game Tracker.',
          'Masters, règles des plans (ces explications ne sont plus affichées dans l’onglet `Picks`) : un joueur ne se pique qu’une fois par phase, soit trois joueurs différents par poule sur les trois journées, puis deux différents en phase finale (demie et finale). Chaque plan optimise tous les tours ENSEMBLE (un joueur fort n’est utilisé qu’une fois, là où il rapporte le plus par rapport à ses remplaçants) et se recalcule après chaque résultat importé ; pour les journées 2 et 3, les adversaires se déduisent de la journée 1 (les vainqueurs se rencontrent, les perdants aussi). Les bilans comptent les points des picks seulement (le pronostic est à part) ; mauvais cas et bon cas : 1 tournoi simulé sur 10 fait moins, ou plus. « Contre Laki et Thomas » suppose que chaque rival joue, pour ses picks restants, son meilleur plan en points espérés. Les pastilles de Moi, Laki et Thomas s’affichent sur tous les tours, joués ou non.',
          'Lire les couleurs (Masters, `Picks`) : fond vert sombre = joueuse qui a gagné (✓), fond rouge sombre = perdu (✗), fond neutre = à jouer. Sous chaque joueuse, une pastille par participant (point rond avec son initiale : Moi jaune, Laki violet, Thomas orange) montre qui l’a pickée POUR CETTE JOURNÉE seulement : ✓ juste, ✗ raté, horloge = match pas encore joué. Statut d’un pick : `déjà posé` bleu, `réservé, à valider` ambre, `à poser` en pointillé gris, `verrouillé` gris foncé avec cadenas. Toujours un mot ou un signe à côté de la couleur.',
        ],
        doc: 'README.md (principe du jeu)',
        maj: '2027-01-02',
      },
      {
        id: 'lire-le-tableau',
        titre: 'Lire le Tableau (pronostics de chacun)',
        resume: 'Voir, match par match, qui avait pronostiqué quel vainqueur dans le bracket.',
        quand: 'Pendant le tournoi, pour comparer Moi, Laki et Thomas.',
        etapes: [
          'Ouvrir le tournoi puis `Tableau` : un seul tableau pour les trois participants.',
          'En haut, `Points du bracket` rappelle les points de Moi, Laki et Thomas (le même calcul que le Dashboard). « pas de bracket » = aucun pronostic de bracket importé pour ce participant, ce qui n’est pas un score de 0.',
          'Choisir le tour avec les onglets (par défaut : le tour en cours). Les tours précédents sont repliés au-dessus : un clic pour les ouvrir.',
          'Sur chaque match, une pastille (la lettre du participant) se pose à côté du joueur qu’il avait pronostiqué : vert = juste, rouge = raté, gris = en attente. `n/3 juste` résume le match une fois joué.',
          'Pastille rouge sous un match : le vainqueur de son bracket n’est plus dans ce match (éliminé avant). Le nom du joueur est rappelé à côté.',
        ],
        attention: [
          'Les pronostics viennent du bracket (`Bracket`, jeu bracket). En bas de chaque match, le bloc « Jeu de picks · pas le bracket » montre le joueur pické pour ce tour dans le jeu de picks (un joueur par tour) : c’est un AUTRE jeu. On peut donc avoir pické Van Assche en quarts (✓ dans ce bloc) sans l’avoir mis vainqueur dans son bracket (pastille rouge) ; ces ✓ et ✗ ne comptent pas dans `n/3 juste` ni dans les bilans.',
          'Un match gagné par abandon ou forfait compte comme joué : le gagnant avance au tour suivant.',
          'Masters (ATP Finals, WTA Finals) : le `Tableau` montre les pronostics de chacun sur les poules (une pastille par participant : lettre + place prévue ; vert = place exacte, ambre = qualifiée trouvée mais pas à la bonne place, rouge = raté, gris = pas encore certain : une pastille se colore dès que la place est acquise ou impossible, même avant la fin de la poule) et, sous la finale, ses finalistes et sa championne (✓ juste, ✗ raté). Le Dashboard classe Moi, Laki et Thomas : points du Pronostic + points des Picks = Total. Un pronostic se saisit à la main dans l’onglet `Pronostic` (il ferme au premier match) : l’API de Thomas ne donne pas encore ceux de Laki et de Thomas pour les Finals.',
        ],
        maj: '2026-11-16',
      },
      {
        id: 'envoyer-game-tracker',
        titre: 'Envoyer ses picks sur Game Tracker',
        resume: 'Poser chez Thomas les picks déjà choisis dans l’app.',
        quand: 'Après avoir validé ou réservé ses picks, avant le verrouillage du tour.',
        etapes: [
          'Ouvrir le tournoi : le panneau `Game Tracker et bracket de Thomas` est sur le `Dashboard` (il n’est plus dans l’onglet `Picks`, qui garde un lien vers lui).',
          'Appuyer sur `Synchroniser avec Game Tracker et Thomas` (le « Lire Game Tracker » du tournoi ; `Synchroniser avec Game Tracker` si le tournoi n’a pas de bracket) : l’app lit Game Tracker, recopie les tours verrouillés, synchronise le bracket de Thomas (résultats, pronostics, points) ET envoie tes picks VALIDÉS du tour ouvert s’ils diffèrent de ceux de Game Tracker. On voit ensuite le tour ouvert, l’heure de verrou, le pick actuel, le classement (avec le rang) et ce qui a été envoyé. Les tours à venir sont listés dessous, chacun avec son verrou et son aperçu.',
          'Si le tournoi n’est pas encore relié, choisir le bon tournoi dans la liste puis `Relier` (une seule fois par tournoi).',
          'Appuyer sur `Envoyer sur Game Tracker` (un bouton par tour : le tour ouvert ou un tour à venir, pour poser ses picks à l’avance). Un tour seulement réservé s’envoie aussi : la ligne indique « ta réservation ».',
          'Relire le résultat affiché : l’app relit le pick réel et signale tout écart.',
          'À chaque lecture, les tours déjà verrouillés chez Game Tracker sont recopiés chez nous pour Moi, Laki et Thomas : c’est leur jeu qui compte. Le panneau liste les changements.',
          'Pour tout lire d’un coup : bouton `Lire Game Tracker` de l’accueil. Il lit un par un les tournois en cours et de la semaine (les Masters se lisent depuis leur Dashboard ou l’onglet Picks du tournoi) et indique, tournoi par tournoi, ce qui a changé ou ce qui n’est pas relié. Il synchronise aussi le bracket de Thomas, mais il n’envoie jamais rien.',
        ],
        attention: [
          'Seuls les picks VALIDÉS partent, et seulement quand tu appuies sur `Lire Game Tracker` d’un tournoi (ou sur `Envoyer sur Game Tracker`). Une simple réservation ne part jamais avec la lecture, un tour verrouillé n’est jamais touché, un côté n’est jamais vidé, et au moindre doute rien n’est envoyé (le message dit pourquoi). Aucun envoi à l’ouverture de la page, aucun cron, et le bouton de l’accueil ne fait que lire. Les réservations de l’écran Picks (moi uniquement) sont envoyées comme des picks pour les tours où rien n’est encore validé.',
          'Message « n’est pas dans ton pool Game Tracker » : avant les huitièmes, Game Tracker ne propose que 8 joueurs par moitié. La liste est dans le panneau (`Joueurs que Game Tracker accepte pour ce tour`), et l’onglet `Picks` ne propose plus que ces joueurs après une synchronisation. `Retirer` le joueur, en valider un de la liste, puis synchroniser à nouveau.',
          'Rien à piquer pour le tour ouvert ? Notre tableau n’a sans doute pas encore les résultats du tour précédent : mettre le tableau à jour (`Importer`), puis relire.',
          'Game Tracker peut rediriger un pick si un joueur « en attente » perd : relire juste avant le verrou.',
          'Masters (Finals) : le Dashboard a son propre bouton `Lire Game Tracker` (à côté de `Actualiser les résultats`). Il lit l’application de Thomas, recopie les picks chez nous (les miens sur les tours modifiables, ceux de tous sur les tours verrouillés) et affiche, pour chaque tour, mes picks posés chez Game Tracker et l’heure du verrou. LECTURE SEULE : il n’envoie jamais rien (l’envoi se fait dans l’onglet Picks, sur clic).',
          'Masters (Finals) : si une joueuse est remplacée avant le tournoi, `Lire Game Tracker` repère la remplaçante (un nom inconnu pour une joueuse disparue), la met à sa place dans le tableau et l’écrit (message « Remplaçante prise en compte »). En cas de doute (plusieurs candidates, remplaçante absente de notre base), rien n’est modifié et un message l’explique. Si la remplaçante prend la place d’une joueuse qui a déjà joué (ex. Shnaider à la place de Muchova aux WTA Finals 2026), rien n’est écrit en base : l’ancien nom que renvoient encore l’API et Game Tracker est reconnu comme étant la remplaçante (message « … est le nom d’origine de … »), qui garde les matchs et les points de la joueuse d’origine.',
          'Le POST remplace le pick du tour en entier (un côté non posé reste tel que chez eux ; l’app ne vide jamais un côté).',
          'Un tour se verrouille au début de son premier match : on peut le modifier à volonté jusque-là, y compris pour un tour à venir.',
          'Message « Tu n’es pas inscrit à ce tournoi » : il faut d’abord être inscrit chez Game Tracker.',
          'La clé est `GAMETRACKER_PICKS_KEY` (Vercel, type sensitive). Elle est donnée par l’admin de Game Tracker, jamais collée dans une conversation.',
        ],
        doc: 'docs/game-tracker-picks.md',
        maj: '2027-01-02',
      },
      {
        id: 'coupe-davis',
        titre: 'Suivre la Coupe Davis',
        resume: 'La phase finale à 8 nations est un tournoi comme les autres (nations = joueurs), relié à celui de Thomas.',
        quand: 'Une fois, quand Game Tracker ouvre les quarts ; ensuite avant chaque tour (picks) et après chaque rencontre.',
        etapes: [
          'Créer le tournoi : `npm run import:davis -- --tournoi=<id Game Tracker>` (aperçu), puis la même commande avec `--ecrire`. Il apparaît dans `Tournois`, « À venir », et se relie tout seul à celui de Thomas.',
          'Ouvrir le tournoi puis `Picks` : « Mon plan de picks » répartit les quatre picks (quart haut, quart bas, demie, finale ; un pays une seule fois) comme le plan des tournois classiques : un favori peut être gardé pour plus tard s’il y rapporte plus en moyenne (« joue ce tour » = chance qu’il y soit). Plan B par tour et autres plans dessous ; recalculé à chaque résultat, les picks déjà posés sont gardés. Poser les picks sur Game Tracker : une nation par moitié en quart, une en demie, une en finale ; une nation ne se pique qu’une fois.',
          'Sur le `Dashboard`, cliquer sur `Synchroniser avec Game Tracker et Thomas` : les picks de Laki et de Thomas, les tours verrouillés et leur bracket sont repris, et mes picks validés du tour ouvert partent chez Thomas.',
          'Avant chaque tour : ouvrir l’onglet `Pronos` (chances de chaque nation, picks conseillés, bracket des nations conseillé, pronos des matchs rencontre par rencontre, Elo de chaque joueur). Quand l’ordre des matchs est annoncé (la veille), choisir sous la rencontre qui joue le simple 1 et le simple 2, puis `Recalculer avec cette composition` : les chiffres suivent. Rien n’est enregistré : les choix se posent sur Game Tracker.',
          'Pour que la feuille de match officielle compte à chaque visite (picks, bracket, pronos) : la donner à Claude, qui la saisit dans `lib/davisEquipes.ts` (`PROGRAMME_QUARTS_2026`, champ `ordre`, plus les joueurs ajoutés ou forfaits et la paire de double), puis fusionne. L’écran affiche alors « Feuille de match officielle prise en compte ».',
          'Importer les pronos et le bracket : sur le site de Game Tracker, ouvrir la page `Pronos` (les pronos de tous apparaissent quand la rencontre a commencé ; avant, seul le mien) ou la page `Bracket` (un participant à la fois : onglets Moi / Laki / moustiton), tout copier (Ctrl+A, Ctrl+C), puis coller dans la case « Importer depuis Game Tracker » en haut de l’onglet `Pronos` de l’app. Pour un bracket, choisir de qui il s’agit avant `Enregistrer`. Les rencontres sont retrouvées par leurs deux nations, jamais par le numéro du quart ; recoller la page remplace les lignes déjà lues, sans toucher au reste.',
          'Après chaque rencontre, ouvrir `Tableau` puis « Saisir les résultats des rencontres » : pour chaque match (simple 1, simple 2, double éventuel), le statut, le vainqueur et le score en sets. Le vainqueur de la rencontre est déduit (2 matchs gagnés) et passe tout seul au tour suivant ; les points des picks sont recalculés à l’enregistrement.',
        ],
        attention: [
          'Les nations sont de vrais « joueurs » (identifiants `davis-ITA`, `davis-KOR`...) dans le circuit ATP : elles n’ont ni classement ni Elo.',
          'Barème branché : picks (5 points la rencontre gagnée + 3 par match d’écart + l’écart de jeux de chaque match gagné, `tn_score_davis` en SQL, `lib/davis.ts` en TypeScript) et bracket des nations (2 / 4 / 8 au lieu de 1 / 2 / 4). Sans le détail des matchs saisi sur `Tableau`, une rencontre ne vaut que ses 5 points de victoire.',
          'Le Dashboard montre trois mini-tournois : Bracket (nation + score, 36 points au mieux), Pronos des matchs (nation 2 pts, score +1, carton plein +2, ×1 / ×2 / ×3 selon le tour) et Picks par pays, plus le classement général. Les picks et les nations du bracket viennent de `Lire Game Tracker` ; le score du bracket et les pronos des matchs ne sont dans aucune API de Thomas : ils se lisent sur son site.',
          'Où voir les pronos importés : `Bracket` montre le bracket de chacun (nation + score, verdict, points gagnés et encore possibles) ; `Tableau` montre les pastilles de chacun sur la nation pronostiquée, puis les pronos des matchs (simple 1, simple 2, double) rencontre par rencontre avec leurs points. Les verdicts se mettent à jour dès que le résultat de la rencontre est saisi dans `Tableau`.',
          'Onglet `Pronos` : modèle à l’Elo maison (dur) ; l’Italie joue à domicile (+40) ; le double n’a pas d’Elo, chaque paire a une note fixée à la main dans `lib/davisEquipes.ts` (à corriger si la paire change). Sélections et programme des quarts sont dans ce même fichier. L’ordre des quarts chez Thomas n’est pas l’ordre réel : République Tchèque – Canada ouvre la semaine (mardi 16 h).',
          'La Coupe Davis n’entre ni au palmarès ni dans la Race : ses mises restent à fixer.',
          'Relancer `import:davis` ne duplique rien et ne touche jamais un résultat déjà enregistré.',
        ],
        doc: 'scripts/importer-davis.mts, lib/davisImport.ts, lib/davisRencontre.ts, lib/davisConseils.ts, lib/davisEquipes.ts ; règles complètes : Project, doc `claude/regles-coupe-davis.md`',
        maj: '2027-01-02',
      },
      {
        id: 'next-gen-thomas',
        titre: 'Importer et synchroniser un Masters ou les Next Gen depuis l’application de Thomas',
        resume: 'Le tournoi à 8 joueurs de Game Tracker (ATP Finals, WTA Finals, Next Gen) se crée et se met à jour avec des boutons, sans terminal.',
        quand: 'Une fois quand Thomas a créé le tournoi dans son application ; ensuite après chaque journée (nouveaux duels) et avant chaque tour (picks).',
        etapes: [
          'Les choix de picks se font directement dans l’application de Thomas : ici, on ne fait que les recopier (rien n’est envoyé à Game Tracker).',
          'Menu `Importer` puis la carte « Masters / Next Gen depuis l’application de Thomas » : `Chercher les tournois` liste les tournois à 8 joueurs de Game Tracker.',
          'Choisir la date du premier match (obligatoire à la création seulement), cliquer `Aperçu` (rien n’est écrit : poules, joueurs à ajouter, alias), puis `Importer`. Le tournoi apparaît dans `Tournois` ; les picks de Game Tracker sont recopiés dans la foulée.',
          'Ensuite, depuis le Dashboard du tournoi, `Synchroniser avec Thomas` : ajoute les duels des journées 2 et 3 dès que Game Tracker les donne (après la journée précédente), sans jamais toucher à un résultat, puis recopie les picks (comme `Lire Game Tracker`).',
          'Les résultats des matchs, eux, viennent de l’API tennis (`Actualiser les résultats` du Dashboard, ou le cron toutes les 6 h s’il y a une surveillance du tournoi).',
        ],
        attention: [
          'Next Gen ATP Finals : reconnu par son nom (« Next Gen »). Catégorie `nextgen`, meilleur des 5 sets de 4 jeux, tie-break à 3-3, jeux sans avantage. Les simulations, les probabilités et les points espérés utilisent ce format (`lib/formatMatch.ts`), avec l’Elo général.',
          'À la création, les joueurs absents de la base (Kumstát, Schwärzler, Basile en 2026) sont ajoutés, et D. Blanch est relié à Darwin Blanch pour l’Elo (homonyme de Dali). Un joueur déjà en base n’est jamais modifié.',
          'Les matchs Next Gen n’alimentent PAS l’Elo maison (sets à 4 jeux, tournoi sans points ATP).',
          'Départage de poule : matchs gagnés, confrontation directe, puis à trois ex æquo % de sets et % de jeux. Si l’égalité reste parfaite (l’ATP prendrait le classement mondial), l’app affiche l’égalité au lieu de trancher.',
          'Un forfait gagné vaut 5 points (le 10 points ne vaut que pour les matchs en 3 sets). Un abandon dans un set à 4 jeux n’est pas encore bien compté côté SQL (voir docs/masters.md).',
          'Si Game Tracker n’affiche pas encore le tournoi, la liste est vide : réessayer plus tard. Relancer ne duplique rien.',
        ],
        doc: 'docs/masters.md, lib/formatMatch.ts, lib/nextGen2026.ts, db/importMastersGT.ts',
        maj: '2026-12-07',
      },
      {
        id: 'pronostics-masters',
        titre: 'Pronostics et picks d’un Masters (WTA Finals, ATP Finals)',
        resume: 'Un seul écran compare les pronostics de tous et simule un bracket ; les pronostics se saisissent à la main, même après le premier match.',
        quand: 'Une fois par participant (pronostic posé chez Game Tracker), puis à chaque fois qu’on veut savoir ce que rapporterait un résultat.',
        etapes: [
          'Ouvrir le tournoi puis l’onglet `Pronostic` : la grille met côte à côte le pronostic de chacun (vert = juste, ambre = bien qualifiée, rouge = raté, blanc = pas encore joué) et une colonne « Simulé ».',
          'Pour simuler : dans la colonne « Simulé », choisir le classement des deux poules, les vainqueurs des demies et la championne. Les points de chacun (pronostic, puis total avec les picks) se recalculent tout de suite. `Revenir à l’état réel` remet le départ. Ce qui est déjà joué est figé.',
          'Pour saisir un pronostic à la main : sous la grille, ouvrir le bloc du participant, classer les deux poules, choisir les vainqueurs des demies et la championne, puis `Enregistrer ce pronostic`. C’est possible même après le premier match (enregistré comme « manuel »).',
          'Onglet `Picks` : « Joueuses et adversaires » montre toutes les journées (puis demies et finale), jouées ou non, avec les picks de Moi, Laki et Thomas sur chacune (✓ juste, ✗ raté). Pour voir un autre participant en détail : cliquer sur son nom en haut de l’écran.',
        ],
        attention: [
          'L’API de Thomas ne donne PAS les pronostics d’un Masters (ils sont tous « sans_prono » dans /brackets) : ils ne se lisent que sur son site, page « Pronostics des participants ». Il faut les recopier à la main. Seuls ses points totaux par participant sont exposés.',
          'La synchro du bracket de Thomas refuse un Masters (« Bracket incohérent ») : ses tours sont des poules, pas un tableau à élimination directe. Les écrans Masters n’en ont pas besoin.',
          'Les picks des autres sur un tour ouvert ne viennent que de Game Tracker, une fois le tour verrouillé : avant, ils ne sont pas visibles.',
          'Le bracket simulé ne simule pas les picks : ils comptent pour leurs points actuels.',
        ],
        doc: 'docs/masters.md ; lib/mastersScenario.ts, app/tournoi/[id]/ComparaisonPronostics.tsx',
        maj: '2026-11-16',
      },
      {
        id: 'fantasy',
        titre: 'Composer l’équipe Fantasy',
        resume: 'Choisir une équipe, une seule fois, avant le début du tournoi.',
        quand: 'Après le tirage, avant le premier match.',
        etapes: [
          'Ouvrir le tournoi puis `Fantasy`.',
          'Composer l’équipe : un joueur par palier de classement (5 en Grand Chelem, 4 ailleurs). L’écran propose la composition optimale.',
          'Valider : l’équipe est ensuite figée.',
          'Pendant le tournoi, l’écran montre le score réel de l’équipe figée.',
          'Voir le jeu de Thomas : panneau `Fantasy Game Tracker`, bouton `Lire la Fantasy Game Tracker`. Il affiche le classement de l’événement, les équipes avec leurs points match par match et, tant que le tournoi est ouvert, tes choix chez Game Tracker avec les trois joueurs conseillés par tranche.',
        ],
        attention: [
          'Le Fantasy et les picks sont deux jeux séparés, sans effet l’un sur l’autre.',
          'Fantasy Game Tracker : lecture seule, l’équipe se compose chez Game Tracker. Les points affichés sont les leurs. Une lecture sert 15 minutes : recliquer avant ne change rien (l’heure est affichée). Les choix des autres restent cachés jusqu’au premier match de chaque tournoi.',
          'Si le tournoi n’est pas retrouvé tout seul, choisir l’événement dans la liste.',
          'Message « ta clé n’a pas le droit de lire la Fantasy » : l’app utilise une autre clé que « App de Daddy », qui porte le droit `read:fantasy`. Vérifier `GAMETRACKER_PICKS_KEY` dans Vercel.',
          'L’historique `Fantasy` se remplit à chaque import ; `Reprendre les tournois déjà en base` rattrape les anciens (à recliquer tant qu’il en reste).',
        ],
        doc: 'README.md (écrans), docs/game-tracker-fantasy.md',
        maj: '2026-12-29',
      },
      {
        id: 'statistiques',
        titre: 'Consulter les statistiques',
        resume: 'Lire 47 statistiques sur le jeu, réparties en 7 vues.',
        quand: 'Quand on veut comprendre ses résultats, comparer les trois joueurs ou juger le modèle.',
        etapes: [
          'Ouvrir la page `/statistiques` (plus d’onglet `Saison` dans le menu : on y va en tapant l’adresse).',
          'Choisir une vue avec les boutons : `Duel`, `Picks`, `Bracket`, `Fantasy`, `Circuit`, `Modèle & marché`, `App`.',
          'Filtrer par année et par circuit (ATP ou WTA) ; dans `Picks`, choisir aussi de qui on regarde les picks.',
        ],
        attention: [
          'Tout est calculé à l’affichage, en lecture seule : rien n’est écrit en base et aucune requête API n’est consommée.',
          'L’Elo utilisé est l’Elo actuel, qui connaît déjà le résultat des matchs : les probabilités servent à classer, pas à mesurer une précision exacte. Elo contre bookmakers est donc favorable à l’Elo.',
          'Les totaux cumulés du Duel ne se comparent que sur les tournois joués par tous (voir la matrice).',
          'Les imports (vue `App`) ne s’affichent que connecté.',
        ],
        maj: '2026-11-14',
      },
    ],
  },
  {
    id: 'donnees',
    titre: 'Données et Elo',
    procedures: [
      {
        id: 'import-manuel',
        titre: 'Importer à la main (secours)',
        resume: 'Charger un tableau par collage quand l’API ne le fournit pas.',
        quand: 'Si un tournoi n’apparaît pas dans `Tournois de la semaine`, ou si l’API est en panne.',
        etapes: [
          'Ouvrir la page du tableau sur le site ATP ou WTA, lancer le bookmarklet et copier le JSON obtenu.',
          'Ouvrir le menu (les deux traits en haut à gauche), section `Outils`, puis `Importer`, coller le JSON, valider.',
          'Le tournoi est ensuite surveillé automatiquement (toutes les ~12 h).',
        ],
        attention: [
          'ATP : le site refuse les requêtes serveur (403) ; seul le navigateur peut lire la page, d’où le userscript Tampermonkey.',
        ],
        doc: 'docs/import-auto.md',
        maj: '2026-11-15',
      },
      {
        id: 'surveillance',
        titre: 'Voir, arrêter ou reprendre la surveillance d’un tournoi',
        resume: 'Contrôler les imports automatiques.',
        quand: 'Si un tournoi ne se met plus à jour, ou pour couper un tournoi fini.',
        etapes: [
          'Ouvrir le menu (les deux traits en haut à gauche), section `Outils`, puis `Importer`, section `Imports automatiques` : mode, dernier succès, prochain passage, erreurs, 10 derniers passages.',
          'Bandeau rouge = au moins 2 échecs de suite sur un tournoi actif : lire la dernière erreur affichée.',
          '`Arrêter la surveillance` coupe un tournoi ; `Reprendre` la relance (compteur de 21 jours remis à zéro).',
        ],
        attention: [
          'La surveillance s’arrête seule quand la finale est importée, 2 jours après la fin du tournoi, ou après 21 jours.',
          'Un e-mail de GitHub arrive si le passage automatique échoue : c’est l’alerte.',
        ],
        doc: 'docs/import-auto.md',
        maj: '2026-11-15',
      },
      {
        id: 'elo-ta',
        titre: 'Mettre à jour les Elo Tennis Abstract',
        resume: 'Rafraîchir les notes Elo de la source Tennis Abstract.',
        quand: 'Environ une fois par semaine si la source est `ta`, ou en secours si l’Elo maison est indisponible.',
        etapes: [
          'Ouvrir le menu (les deux traits en haut à gauche), section `Outils`, puis `Importer` puis la page `Elo`.',
          'Suivre les étapes de l’écran : copier le snippet, l’exécuter sur la page Tennis Abstract dans le navigateur, coller le résultat.',
          'Un circuit à la fois, ou les deux ensemble.',
        ],
        attention: [
          'Tennis Abstract refuse les requêtes serveur (403) : c’est toujours le navigateur qui lit.',
          'Avec la source `maison` (actuelle), ce geste n’est pas nécessaire : l’Elo maison se met à jour tout seul, et le classement (paliers de la Fantasy) est relu à chaque import depuis l’API.',
        ],
        doc: 'README.md (écran `/import/elo`)',
        maj: '2027-01-01',
      },
      {
        id: 'elo-maison',
        titre: 'Elo maison : contrôler, basculer, ré-amorcer',
        resume: 'Notre propre Elo, mis à jour chaque jour par le passage automatique.',
        quand: 'Pour vérifier qu’il tourne, changer de source, ou après un gros retard.',
        etapes: [
          'Contrôle : le contrôle `sante` de la prod (voir « Vérifier que la prod va bien ») montre la date du dernier jour traité.',
          'Changer de source : dans Vercel, variable `SOURCE_ELO` = `maison` (notre Elo) ou `ta` / vide (Tennis Abstract), puis redéployer.',
          'Retard de 3 jours ou plus : le passage automatique échoue et GitHub envoie un e-mail. Plus de 10 jours : ne pas rattraper, ré-amorcer.',
          'Ré-amorçage : demander à Claude (ça rejoue tout l’historique et remplace les notes en production, donc toujours avec ton accord).',
        ],
        attention: [
          'Avant un ré-amorçage, il faut combler l’archive (figée à juin 2026) avec l’API : ~50 requêtes par jour, donc plusieurs jours.',
          'L’Elo maison consomme 1 à 3 requêtes API par circuit et par jour, sur le même quota que les tableaux.',
          'Après une correction faite à la main dans la base (ou un ré-amorçage), l’app peut garder les anciennes notes jusqu’à environ une heure. Le passage quotidien, lui, est pris en compte tout de suite ou presque.',
        ],
        doc: 'docs/elo-maison.md',
        maj: '2026-12-23',
      },
      {
        id: 'calendrier-saison',
        titre: 'Ajouter le calendrier d’une nouvelle saison',
        resume: 'Donner à l’app les vraies dates de début des tournois ATP et WTA.',
        quand: 'Chaque automne, dès que les calendriers de l’année suivante sont publiés (2027 est déjà fait).',
        etapes: [
          'Demander à Claude : « ajoute le calendrier de la saison 2028 ».',
          'Il ajoute les dates dans `lib/calendrierDonnees.ts` (`DEBUTS_EXACTS`), et une fiche pour chaque tournoi nouveau (surface, catégorie).',
          'Les tests vérifient que chaque date correspond à un tournoi connu et tombe à la bonne période.',
        ],
        attention: [
          'Sans ces dates, un tournoi importé avec le bookmarklet peut être daté une semaine trop tard. Un import depuis l’API garde la date de l’API.',
        ],
        maj: '2026-12-23',
      },
      {
        id: 'bracket-thomas',
        titre: 'Synchroniser le bracket de Thomas',
        resume: 'Reporter les pronostics de Thomas, Laki et les miens.',
        quand: 'À la demande, pour un tournoi présent dans l’API bracket de Thomas.',
        etapes: [
          'Ouvrir le menu (les deux traits en haut à gauche), section `Outils`, puis `Importer` puis `Synchroniser le bracket de Thomas`.',
          'Choisir le tournoi ; faire d’abord un aperçu.',
          'Lancer la synchro (jamais de suppression ; les écarts sont signalés sans écraser).',
        ],
        attention: [
          'Ne se lance jamais toute seule.',
          'Tournoi sans bracket chez Thomas (Brisbane ATP et WTA, Hong Kong et Auckland 2027) : l’app n’affiche pas le Bracket, `Prédictions` est alors sous `Tableau` et le `Simulateur` de picks sous `Picks`. Tout autre tournoi a un bracket par défaut. Pour en ajouter ou en retirer un : demander à Claude (liste dans `lib/sansBracket.ts`).',
          'Ligne de commande équivalente : `npm run sync:bracket-thomas -- --liste` (ou `--tournoi=<id> --apercu`).',
        ],
        doc: 'CLAUDE.md (section externe/)',
        maj: '2027-01-02',
      },
      {
        id: 'photo-tournoi',
        titre: 'Ajouter ou changer la photo d’un tournoi',
        resume: 'Le fond d’un tournoi (accueil, bandeau, cartes, menu) est une vraie photo du lieu, libre de droits ; sans photo, c’est le court dessiné.',
        quand: 'Quand un tournoi n’a pas de photo, ou qu’il change de lieu.',
        etapes: [
          'Chercher une photo du LIEU (stade, court central, abords, pas un joueur en gros plan) sur Wikimedia Commons, sous licence CC0, CC BY ou CC BY-SA.',
          'Demander à Claude de l’ajouter dans `app/photosTournois.ts` : auteur, licence et page Commons sont obligatoires (le test le vérifie).',
          'Si le tournoi change de lieu une année, le préciser (règle d’années dans le même fichier).',
          'Vérifier sur l’aperçu : la photo apparaît, et le lieu figure sur la page `Crédits` (lien en bas du menu).',
        ],
        attention: [
          'Les images restent chez Wikimedia (rien n’est copié chez nous) : le crédit s’affiche sous les grandes photos et sur `/credits`.',
          'Pas de photo GFDL ni « tous droits réservés ».',
        ],
        maj: '2026-11-16',
      },
    ],
  },
  {
    id: 'controle',
    titre: 'Contrôles et sécurité',
    procedures: [
      {
        id: 'verifier-prod',
        titre: 'Vérifier que la prod va bien',
        resume: 'Contrôle en lecture seule, sans se connecter.',
        quand: 'Après un déploiement, ou au moindre doute.',
        etapes: [
          'Demander à Claude de lancer le contrôle `sante` : il donne les dernières dates de calcul (matchs, projections, fantasy, historique).',
          'Pour comparer l’équipe Fantasy stockée et l’équipe affichée : contrôle `fantasy-equipe` avec l’identifiant du tournoi.',
        ],
        attention: [
          'Le jeton est `VERIF_TOKEN` : il ne s’affiche jamais, ne se copie jamais dans une conversation.',
          'Pour couper l’accès d’urgence : supprimer `VERIF_TOKEN` dans Vercel et redéployer.',
        ],
        doc: 'CLAUDE.md (Vérifier la prod)',
        maj: '2026-10-23',
      },
      {
        id: 'tourner-un-jeton',
        titre: 'Changer un jeton ou une clé',
        resume: 'Renouveler un secret sans l’exposer.',
        quand: 'Au moindre doute de fuite, ou régulièrement.',
        etapes: [
          'Générer la nouvelle valeur soi-même (par exemple `openssl rand -base64 32`), sans la coller dans une conversation.',
          'Vercel : Settings, Environment Variables, modifier la variable (type sensitive), puis redéployer.',
          'Remplacer la valeur dans `.env.local`.',
          'Contrôler : le nouveau jeton répond, l’ancien est refusé.',
          'Cas de `IMPORT_AUTO_TOKEN` : mettre aussi la nouvelle valeur dans le userscript Tampermonkey (stockage `importAuto.jeton`) et dans le secret GitHub du workflow.',
        ],
        attention: [
          'Jamais de clé secrète préfixée `NEXT_PUBLIC_` : elle serait visible dans le navigateur.',
        ],
        doc: 'docs/import-auto.md',
        maj: '2026-10-23',
      },
    ],
  },
  {
    id: 'dev',
    titre: 'Développement avec Claude',
    procedures: [
      {
        id: 'changement-de-code',
        titre: 'Faire et livrer un changement',
        resume: 'Le chemin d’un changement, de la demande à la production.',
        quand: 'Pour toute modification de l’app.',
        etapes: [
          'Décrire la demande à Claude ; il travaille sur une branche, jamais directement sur `main`.',
          'Avant de livrer, quatre contrôles : `npx tsc --noEmit`, `npx vitest run`, `npm run lint`, `npm run verify:rls`.',
          'Claude ouvre une PR sur GitHub avec le résumé ; après ton accord elle est fusionnée.',
          'La fusion déclenche le déploiement sur Vercel : vérifier la prod (voir « Vérifier que la prod va bien »).',
        ],
        attention: [
          'Claude demande avant toute suppression de fichier ou migration.',
          'Si une variable d’environnement change dans Vercel, il faut redéployer pour qu’elle s’applique.',
        ],
        maj: '2026-10-23',
      },
      {
        id: 'migration',
        titre: 'Ajouter une migration (base de données)',
        resume: 'Changer la structure de la base Supabase, proprement.',
        quand: 'Nouvelle table, nouvelle colonne, nouvelle fonction SQL.',
        etapes: [
          'Créer un nouveau fichier numéroté dans `supabase/migrations/` (jamais modifier une ancienne).',
          'Ajouter une ligne dans `MIGRATIONS.md` (avec sa requête de vérification).',
          'Nouvelle table : RLS activée, une policy de lecture, retrait des droits d’écriture, et ajout dans la liste `TABLES` de `scripts/verifier-rls.mjs`.',
          'Après accord, appliquer dans l’éditeur SQL Supabase, puis `npm run verify:rls` doit afficher « Tout est conforme ».',
          'Noter la date d’application dans `MIGRATIONS.md`.',
        ],
        attention: [
          'La base Supabase est partagée avec d’autres projets : ne jamais toucher à leurs tables.',
          'Les écritures passent uniquement par le serveur (service role), jamais par la clé publique.',
        ],
        doc: 'MIGRATIONS.md',
        maj: '2026-10-23',
      },
      {
        id: 'ajouter-une-procedure',
        titre: 'Ajouter ou corriger une procédure ici',
        resume: 'Garder cet onglet à jour.',
        quand: 'Chaque fois qu’un geste change ou qu’on en invente un nouveau.',
        etapes: [
          'Demander à Claude : « ajoute / corrige la procédure X dans l’onglet Procédures ».',
          'Il modifie `app/procedures/procedures.ts` (une entrée = un titre, un résumé, quand, des étapes courtes, la date de mise à jour).',
          'Les tests vérifient que chaque entrée est complète et qu’aucun secret n’y est collé.',
        ],
        maj: '2026-10-23',
      },
    ],
  },
];
