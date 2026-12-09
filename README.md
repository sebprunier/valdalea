# Val-d'Aléa

[![Construction et tests](https://img.shields.io/github/actions/workflow/status/sebprunier/valdalea/publier.yml?branch=main&label=build)](https://github.com/sebprunier/valdalea/actions/workflows/publier.yml)
[![Vérification hebdomadaire des sources officielles](https://img.shields.io/github/actions/workflow/status/sebprunier/valdalea/sources.yml?label=sources%20officielles)](https://github.com/sebprunier/valdalea/actions/workflows/sources.yml)
[![Dernière version publiée](https://img.shields.io/github/v/release/sebprunier/valdalea?include_prereleases&label=version)](https://github.com/sebprunier/valdalea/releases)
[![Le site, en ligne ou non](https://img.shields.io/website?url=https%3A%2F%2Fwww.valdalea.fr&label=valdalea.fr&up_message=en%20ligne&down_message=hors%20ligne)](https://www.valdalea.fr)
[![Licence du code : MIT](https://img.shields.io/github/license/sebprunier/valdalea?label=code)](LICENSE)
[![Licence des contenus : CC BY-SA 4.0](https://img.shields.io/badge/contenus-CC%20BY--SA%204.0-lightgrey)](LICENSE-CONTENUS.md)

Un jeu web pour apprendre à se préparer aux risques majeurs.

Le joueur vient de rejoindre la réserve communale de sécurité civile de Val-d'Aléa, une commune fictive exposée à de nombreux risques : inondation, retrait-gonflement des argiles, chutes de blocs, cavités souterraines, feu de forêt, accident industriel. Il parcourt la commune, prépare son foyer, aide ses voisins et la mairie, puis affronte l'événement et en tire le bilan.

Le jeu tourne entièrement dans le navigateur : pas de serveur, pas de compte, pas de cookie. La partie est enregistrée dans le navigateur du joueur, qui peut aussi la mettre dans un fichier, pour la garder ou changer d'appareil. Une mesure d'audience anonyme (GoatCounter) compte les visites et les étapes des chapitres ; le joueur peut la couper.

> Projet indépendant, sans lien avec les services de l'État. Il n'en reprend ni la charte ni les logos.

**Jouer : <https://www.valdalea.fr>** (la dernière version publiée : la page d'accueil présente le jeu et y mène, le jeu lui-même est à l'adresse `/jouer/` ; ce qui change à chaque version est dans le téléphone du jeu, Paramètres puis Nouveautés).

## État d'avancement

La **version 1.0.0** est la première sortie publique du jeu. Deux préversions l'ont précédée, pour des essais privés (`1.0.0-rc.1` et `1.0.0-rc.2`). Pendant une préversion (une version avec un tiret), l'écran de départ du jeu le dit, avec ce qui se joue et où écrire, et le site publie le guide du testeur (quoi essayer, quoi signaler, les problèmes connus) ; tout cela disparaît de soi-même avec une version sans tiret, comme `1.0.0`.

La partie s'ouvre sur un **prologue** : rencontrer le maire, puis lire le DICRIM. Le joueur choisit ensuite ses **chapitres** dans le téléphone, application Chapitres : un par risque majeur, dans l'ordre qu'il veut ; un chapitre est conseillé pour commencer, aucun n'est imposé. Le chapitre en cours est rappelé en haut de l'écran.

Au début d'une nouvelle partie, une **consigne** dit comment se déplacer, au clavier ou au doigt : c'est la seule chose que l'écran ne montre pas de lui-même. Elle s'efface quand le joueur a fait quelques pas, sans bouton, et ne revient pas (`src/ui/moveHint.ts`). Le reste se découvre en jouant : une flèche orange mène au maire, le nom d'un lieu et son bouton apparaissent quand on s'en approche, la barre « Mission » dit toujours quoi faire ensuite, et le téléphone s'ouvre de lui-même sur les chapitres à la fin du prologue ; l'aide rappelle toutes les commandes. Elle a remplacé une découverte guidée en quatre étapes, jugée trop lourde aux essais (#30).

Trois chapitres sont jouables de bout en bout : **La crue de la Follette** (inondation), conseillé pour commencer, **Le feu des Brandes** (feu de forêt) et **Le nuage des Vannes** (accident industriel).

Le feu des Brandes se joue sur deux saisons. Au printemps : expliquer l'obligation de débroussailler, débroussailler le terrain d'un voisin sur le dessin, rappeler les gestes qui évitent les départs de feu, vérifier le chemin d'accès au hameau et l'aire de barbecue du camping. L'été : un feu arrive par le massif et avance sur la carte, poussé par le vent. Le maire fait évacuer le hameau : une après-midi pour aider les habitants à partir et préparer les maisons, puis l'on quitte le massif avec un voisin âgé, jusqu'au gymnase, centre d'accueil. Six décisions jalonnent l'évacuation : partir sans attendre, n'emporter que son sac, donner l'alerte pour un nouveau départ de feu, ne pas quitter la voiture dans la fumée, limiter ses appels, ne pas revenir avant l'autorisation. Ce qui a été débroussaillé au printemps ne brûle pas : le bilan en dépend.

Le nuage des Vannes enseigne le réflexe inverse : ne pas partir, se mettre à l'abri. En janvier, une matinée pour faire connaître le signal d'alerte et la conduite à tenir autour de l'usine d'engrais, classée Seveso : prendre les brochures à la mairie, apprendre à reconnaître le signal, faire le tour de la cité des Vannes, préparer la maison d'une habitante (repérer les aérations, prévoir le gros ruban adhésif), demander à l'école comment elle met les enfants à l'abri. Un jeudi de février, sans prévenir, une fuite de gaz toxique : la sirène retentit alors que le joueur est dans la cité. Il s'abrite dans la maison la plus proche, la ferme et la calfeutre pendant que le nuage s'étire depuis l'usine, puis six décisions se prennent portes closes : ne pas aller chercher l'enfant à l'école, laisser le téléphone, respirer à travers un linge humide, ne pas fuir en voiture, n'allumer aucune flamme, attendre le signal de fin d'alerte. Le réserviste ne joue pas les secours : il se met à l'abri, et aide ses hôtes.

Le chapitre de l'inondation se déroule ainsi, et les deux autres sur le même modèle :

1. **Préparation.** Le maire confie sa mission au joueur : préparer le kit d'urgence 72 h, les protections de la maison, une zone refuge, demander un diagnostic de vulnérabilité, convenir d'un abri avec une voisine isolée, lire le repère de crue, demander comment l'école se met en sûreté, vérifier les consignes du camping, préparer le centre d'hébergement. La journée se termine quand le joueur le décide — une confirmation lui rappelle les gestes encore faisables — ou à la tombée de la nuit.
2. **Vigilance orange.** Ce qui a été préparé peut être installé ; le reste, il est trop tard.
3. **Crue.** Six décisions à prendre pendant que l'eau monte sur la carte.
4. **Bilan.** Ce qui a tenu, ce qui a été touché, pourquoi, avec la source officielle de chaque consigne. Un indice de préparation et des badges. Le bilan établi, le temps qu'il fait et l'indicateur de danger reviennent à la normale, comme avant le chapitre ; seule reste sur la carte la trace de la crise (la forêt brûlée).

Le **kit d'urgence 72 heures** sert pour tous les risques : le joueur le prépare dans le premier chapitre qu'il joue, quel qu'il soit, et le vérifie dans les suivants. Il peut aussi le préparer chez lui hors chapitre ; une fois prêt, sa fiche « Chez vous » en montre le contenu, d'après la liste officielle.

Autour des chapitres :

- **Le récit entre les phases** : aucune alerte n'arrive sans prévenir. Un court moment de récit la précède, pendant lequel le joueur voit le soir tomber, la pluie arriver et l'eau monter sur la carte. Les messages de la mairie et les alertes s'ouvrent dans le téléphone, où ils restent. Rien n'avance tout seul : c'est lui qui passe à la suite.
- **La barre d'état** : sous le nom de la commune, le temps qu'il fait et le niveau de vigilance (pour le feu, le niveau de danger de la Météo des forêts), qui ouvrent le téléphone à la bonne application : la météo, ou les alertes reçues et les quatre niveaux de vigilance ; à côté des autres boutons, celui de la mission, qui dit toujours quoi faire ensuite, avec le temps restant et l'avancement.
- **Le DICRIM de Val-d'Aléa**, un vrai document : couverture, mot des élus, sommaire, un chapitre et une carte par risque (inondation, chutes de blocs, cavités, argiles, feu de forêt, risque industriel), l'alerte, une page mémo. Il est mis en pages comme une brochure, en feuilles A4 numérotées, et s'imprime ou s'enregistre en PDF tel quel ; chaque page rappelle qu'il s'agit d'un document fictif. Chaque carte peut s'afficher sur le plan du jeu.
- **Les documents**, application du téléphone : tout ce que le joueur reçoit y reste. Le DICRIM d'abord ; puis la brochure de l'usine, « Si la sirène retentit », prise à la mairie dans le chapitre de l'accident industriel, un livret fictif mis en pages et imprimable comme le DICRIM (qui est concerné, le signal d'alerte en image, la conduite à tenir sur une page « à garder près de votre porte ») ; enfin les fiches officielles « Que faire en cas de… », remises avec la mission de chaque chapitre, et celle du kit d'urgence une fois le kit prêt. Ces fiches ne sont pas reproduites : le jeu renvoie à leur page officielle.
- **La légende de la carte** (bouton en bas à gauche, touche G) : ce que représentent les couleurs et les motifs du plan, et les repères posés dessus.
- **Le carnet de mission**, ouvert depuis le bandeau, qui liste les gestes de la journée, dit par où commencer et y conduit. Sur la carte, des flèches pointent vers les lieux où il reste quelque chose à faire.
- **Le téléphone**, télécommande du jeu, en six applications : **Chapitres** (chacun garde son bilan et ses badges une fois mené au bout ; puis tous les badges, ceux des chapitres et ceux de toute la partie : kit prêt, tous les lieux visités, tous les chapitres achevés), **Plan** (la carte, les cartes de risque, la légende, et la liste des lieux, où l'on se rend d'un geste, sans la carte : la touche L y mène), **Météo** (le temps, les prévisions, la vigilance crues et ses bulletins, la Météo des forêts), **Messages** (la mairie, et les alertes : FR-Alert, l'usine ; pendant l'accident industriel, l'alerte en cours et ce que signifie la sirène), **Documents** (les livrets, les fiches officielles, le lexique) et **Paramètres** (réglages, d'où la partie s'enregistre dans un fichier et se reprend, nouveautés, donner son avis, « À propos » : auteur, code source, licences, origine des consignes, données du joueur). Les boutons de la barre d'état ouvrent la Météo, ou l'application du danger en cours, sur la bonne partie. Une pastille signale l'application où quelque chose vient d'arriver ; une fois dedans, ce qui est nouveau est annoncé en tête et marqué « nouveau » (un badge, un bilan, un document, une version du jeu), le temps que le téléphone reste ouvert.
- **Le déplacement** : au clavier (flèches ou ZQSD, Maj pour courir), ou en désignant un point de la carte, que le personnage rejoint par les rues ; au doigt, on peut aussi glisser pour le diriger. Sur un écran tactile, une manette de déplacement peut s'afficher en bas de l'écran, si le joueur la demande dans les réglages ; elle est masquée par défaut. Vers un point éloigné, le personnage court de lui-même. L'aide (touche H) rappelle les commandes, celles du clavier ou celles du tactile selon l'appareil.
- **Le zoom** de la carte, sur quatre niveaux : touches + et -, molette, pincement, ou boutons.
- **Le son** : une ambiance qui suit le temps qu'il fait (pluie, vent quand il se lève), les lieux proches (la rivière, la forêt et ses oiseaux, l'usine) et le feu quand il approche ; quelques signaux ponctuent le récit (le téléphone qui vibre, l'alerte, la sirène de l'usine), et une cloche prévient quand le temps presse. Il se coupe d'un bouton, et son volume se règle dans le téléphone (Paramètres, puis Réglages). L'ambiance reste un fond : une nappe qui ne change pas s'efface peu à peu, jusqu'à 40 % de son niveau après une cinquantaine de secondes, et revient entière dès qu'on l'entend changer (on s'approche de la rivière, la pluie redouble) ; tout le décor baisse pendant qu'une fenêtre est ouverte. Le danger, lui, garde son niveau : le grondement de la crue, le feu, et les signaux.
- **Les questions** : leurs réponses sont proposées dans un ordre tiré au sort à chaque affichage, pour que la bonne ne soit jamais « toujours la première ».
- **Donner son avis** : l'adresse du jeu, `contact@valdalea.fr`, dans le téléphone (Paramètres, puis « Donner mon avis »), à la fin de chaque bilan, dans « À propos » et dans l'aide. Le joueur écrit depuis sa messagerie ; le jeu n'envoie rien.
- **Le lexique**, qui explique les mots de la prévention (batardeau, zone refuge, PCS…), schémas à l'appui.
- **Les vues rapprochées** des lieux, en fausse 3D, qui reflètent les gestes accomplis et la hauteur de l'eau. Les personnages qui y apparaissent portent les couleurs de leur portrait (le gilet vert sauge de Jeanne, la casquette de Lucien…).
- **Le personnage du joueur**, sur la carte : un réserviste en chasuble orange, sans genre marqué, vu de trois quarts face et tourné vers l'une des quatre directions. Un liseré blanc le fait ressortir sur tous les fonds, de l'eau de la crue à la fumée et à la nuit ; marche, course et arrêt se distinguent, et sa respiration à l'arrêt se fige si les animations sont réduites.
- **Les portraits des personnages** : le maire, Jeanne, Lucien, la directrice de l'école, le gérant du camping, Nadia, Inès et sa famille. Chacun est présenté, avec son portrait, dans la fiche du lieu où il vit ou travaille (hors de l'alerte, quand chacun n'est plus forcément chez lui) ; son portrait accompagne aussi le résultat des gestes faits avec lui, la question posée chez lui, la décision de crise où il parle et, dans le bilan, l'enjeu qui raconte son sort ; le maire, lui, accompagne la mission qui ouvre chaque chapitre. Jeanne, Lucien, Nadia, Inès et Colette, qu'on retrouve dans l'alerte et la crise, ont un second portrait, inquiet : il se montre dès que l'alerte est donnée, pendant la crise et, dans le bilan, tant que le personnage n'a pas été tout à fait protégé. Les récits de l'alerte et le dénouement n'ont pas de portrait.

Les autres risques (argiles, cavités, chutes de blocs) sont cartographiés et décrits dans le DICRIM, mais pas encore jouables.

## Lancer le jeu

Il faut Node.js 22.12 ou plus récent (version paire ; développé avec la version 24).

```sh
npm install
npm run dev        # serveur de développement : le site sur http://localhost:5173, le jeu sur http://localhost:5173/jouer/
npm test           # tests unitaires
npm run typecheck  # vérification des types seule
npm run build      # vérification des types, puis site statique dans dist/
npm run preview    # sert le contenu de dist/ pour le vérifier
npm run portraits  # refait les portraits du jeu à partir des originaux du dossier illustrations/ (demande cwebp)
npm run captures   # refait les images du jeu que montre la page d'accueil (demande Chrome, cwebp, et le serveur de développement lancé) ; -- presse : celles du kit presse
npm run liens      # vérifie que les pages officielles citées répondent toujours (celles qui refusent les lectures automatiques sont signalées : à relire à la main) ; -- --rapport f.md écrit aussi un compte rendu
```

Le dossier `public/` contient l'image d'aperçu (`apercu.png`, 1 280 × 640) que les réseaux sociaux et les messageries affichent quand le lien d'une page du site ou du jeu est partagé ; elle sert aussi d'aperçu du dépôt (réglages du dépôt, à remettre à la main si elle change). Il contient aussi les fichiers du kit presse (`public/presse/`), publiés tels quels.

Le dossier `dist/` se dépose tel quel sur n'importe quel hébergement statique. Les chemins sont relatifs : il fonctionne aussi dans un sous-dossier.

### Versions et mise en ligne

Le site `www.valdalea.fr` (domaine déclaré dans les réglages du dépôt) est publié sur GitHub Pages par `.github/workflows/publier.yml`, **à chaque version, et seulement à chaque version** : les joueurs ont une version stable, qui a ses notes. Le développement se fait sur une branche par sujet, fusionnée dans `main` ; chaque poussée sur `main` lance les tests et la construction, sans rien mettre en ligne.

Les versions sont numérotées comme `1.0.0` ; avant la sortie, les préversions, pour les essais privés, comme `1.0.0-rc.1`, `1.0.0-rc.2`, etc. (le tiret fait d'une version une préversion : le site le dit, et mène au guide du testeur). Le journal des nouveautés, `src/content/nouveautes.json`, dit pour chacune ce qui change, en mots de joueur : le jeu l'affiche dans la page Nouveautés du téléphone (dans Paramètres), avec une pastille pour qui revient après une mise à jour, et les notes de version en sont tirées.

Au fil du développement, chaque changement que le joueur verra ajoute sa ligne à l'entrée de la version en préparation (celle de `package.json`, sans date). Pour publier cette version :

1. Dans `src/content/nouveautes.json`, relire l'entrée de la version et lui donner sa date de publication.
2. Garder une vraie sauvegarde de la version dans `tests/sauvegardes/<version>.json` : jouer un peu, puis copier ce que le navigateur a enregistré (`localStorage.getItem('valdalea:partie')`). Les tests vérifient que chaque version reprend les parties de toutes les précédentes.
3. Vérifier les sources officielles : `npm run liens`, et relire à la main les pages qu'il signale (voir « Contenus et sources »).
4. Committer sur une branche, la fusionner dans `main` et pousser, puis poser l'étiquette sur ce commit de `main` et la pousser :

   ```sh
   git tag v1.0.0-rc.1
   git push origin v1.0.0-rc.1
   ```

Le workflow vérifie que l'étiquette est bien la version de `package.json` et que son entrée est datée (`node scripts/version.mjs verifier v1.0.0-rc.1`), lance les tests, construit, met en ligne, puis crée la publication GitHub avec ses notes (marquée comme préversion quand le numéro a un tiret). Si un test échoue, rien n'est publié. L'environnement `github-pages` du dépôt n'accepte que `main` et les étiquettes `v*`.

5. Préparer la suivante : `npm version 1.0.0-rc.2 --no-git-tag-version` (ou `1.0.0`), et une nouvelle entrée, sans date, en tête du journal.

En développement, `window.valdalea` donne accès au jeu depuis la console du navigateur.

### Mesure d'audience

Pour savoir combien de personnes viennent, combien jouent et où elles s'arrêtent, le site compte, de façon anonyme (`src/core/stats.ts`, `src/ui/stats.ts`) : la visite de la page d'accueil (`/`) et l'ouverture du jeu (`/jouer`), chacune à part, puis `nouvelle-partie`, `prologue-termine`, `chapitre-<id>-commence`, `-vigilance`, `-crise`, `-bilan`, `chapitre-<id>-indice-<tranche>` (l'indice de préparation, par tranche de 25), et `erreur` (la première erreur technique, sans son contenu).

Le jeu appelle lui-même l'adresse de comptage de GoatCounter (`valdalea.goatcounter.com`, réglée dans `src/content/credits.ts`), sans charger de script tiers : ni cookie, ni identifiant, et GoatCounter n'enregistre ni l'adresse IP ni le navigateur complet. Rien n'est envoyé en développement ni depuis une adresse locale, ni si le joueur a coupé la mesure (téléphone, Paramètres, Réglages : la page d'accueil lit ce réglage dans la partie enregistrée), ni si son navigateur demande à ne pas être suivi (Do Not Track, Global Privacy Control). Passer d'une page du site à l'autre ne compte pas comme une provenance. Pour voir ce qui serait envoyé : `?essai=stats` en développement, dans la console. Côté GoatCounter, l'option « Individual pageviews » reste désactivée : il ne garde que des compteurs.

### Page d'accueil, et adresse du jeu

L'adresse du site ouvre une **page d'accueil** (`index.html`) : ce qu'est le jeu, ce que l'on y fait, ses trois chapitres, d'où viennent les consignes, à qui il s'adresse, et où écrire. Le bouton « Jouer » est la première chose que l'on voit ; il n'y a pas de redirection automatique. Le **jeu** est à sa propre adresse, `/jouer/` (`jouer/index.html`).

- La page se lit sans JavaScript. Son seul script (`src/accueil.ts`) lance la bande-annonce et compte la visite, sauf si la mesure d'audience est coupée dans les réglages du jeu : un coup d'œil à la partie le lui dit (`src/core/saveGlance.ts`), sans la relire ni rien y écrire. Le bouton dit toujours « Jouer » : c'est le jeu, à son ouverture, qui propose de continuer une partie.
- La partie tient au site, pas à l'adresse de la page : une partie commencée quand le jeu était à la racine se retrouve à `/jouer/`.
- En haut, à côté de la présentation, la **bande-annonce** : vingt secondes sans son, en boucle (voir plus bas). Sans script, on n'en voit que l'image d'attente. Avec lui (`src/site/trailer.ts`), elle se lance quand elle est à l'écran et s'arrête quand on s'en éloigne ; rien n'en est téléchargé avant. Elle ne démarre pas d'elle-même si le visiteur a demandé moins d'animations ou d'économiser ses données ; un bouton, dans son coin, la lance ou l'arrête, et ce choix l'emporte ensuite. Ce qu'elle montre est décrit en texte.
- Ses images sont de vraies vues du jeu (`src/assets/accueil/`), refaites par `npm run captures` : le script ouvre le jeu en développement dans un Chrome sans fenêtre, au profil vide, sur des parties préparées. À relancer quand l'apparence du jeu change, comme `npm run video`.
- Elle se termine par l'adresse où écrire et un dernier bouton « Jouer ». Les titres des chapitres sont vérifiés contre ceux du jeu.
- Son style est dans `src/styles/accueil.css`, qui part de celui des autres pages (`pages.css`).

### Adresses, en-tête et pied de page du site

Chaque page a son dossier, et son adresse ne porte pas d'extension : `/` (l'accueil), `/jouer/`, `/guide-du-testeur/` (pendant une préversion), `/communes-et-enseignants/`, `/presse/`, `/mentions-legales/`, `/accessibilite/`. Sans la barre finale, l'adresse mène à la page, chez l'hébergeur comme en développement ; une adresse inconnue est une erreur. La liste des pages est dans `src/content/credits.ts` : la construction (`vite.config.ts`), les liens du jeu et ceux du site en partent.

L'accueil et les pages hors du jeu portent le même **en-tête** et le même **pied de page**, écrits une seule fois (`src/site/layout.ts`) et posés à la construction à la place de deux repères (`<!--site:entete-->`, `<!--site:pied-->`) :

- l'en-tête : le lien d'évitement, le nom du jeu (qui mène à l'accueil), pendant une préversion la mention de la version de test, le menu (accueil, guide du testeur pendant une préversion, communes et enseignants) et le bouton « Jouer » ;
- le pied de page : toutes les pages du site, dont la mention d'accessibilité, puis l'auteur (son nom mène à son site, là comme dans le jeu), le code source, le contact, et la version en ligne.

Chaque page, et le jeu, a aussi son **aperçu de partage** (Open Graph, et la grande image pour X), posé à la construction à la place d'un repère (`<!--site:apercu-->`) : il reprend le titre, la description et l'adresse canonique de la page, avec l'image `apercu.png`. Une page à qui l'un des trois manque ne se construit pas.

La page où l'on est y est marquée (`aria-current`). La mention de la préversion et le lien vers le guide du testeur suivent la version du jeu : ils disparaissent d'eux-mêmes à la sortie. Le guide lui-même n'est construit que pendant une préversion (`publishedPages`, dans `src/site/layout.ts`) : il ne parle qu'aux testeurs, et une version publiée ne le met pas en ligne ; le jeu n'y renvoie, lui aussi, que pendant une préversion. Un test vérifie que chaque lien d'une page mène à une page publiée. Le jeu, lui, garde sa propre barre.

Pour les moteurs de recherche, la construction écrit aussi `sitemap.xml`, le plan du site, et `robots.txt`, qui laisse tout explorer et mène au plan (`src/site/sitemap.ts`). Le plan part de la même liste de pages, à leurs adresses canoniques : le guide du testeur n'y figure que pendant une préversion, comme le lien du menu ; la page de tournage, jamais.

### Pages hors du jeu

Cinq pages se lisent sans lancer de partie, liées depuis l'en-tête ou le pied de page du site, et, sauf la page des communes et des enseignants et le kit presse, depuis le jeu (dans un nouvel onglet) :

- `guide-du-testeur/` : pendant les préversions, ce qu'il y a à jouer, ce qu'il est utile d'essayer et de signaler, comment, et les problèmes connus, tenus à la main. Lié depuis le menu du site, depuis l'encadré de la préversion, sur l'écran de départ du jeu, et depuis « Donner mon avis ».
- `communes-et-enseignants/` : pour celles et ceux qui informent sur les risques, comment jouer à plusieurs (le matériel, une séance d'une heure), des questions pour en discuter, les ressources officielles, et le contact, pour une version adaptée à une commune ou pour les écoliers. Liée aussi depuis la page d'accueil (« Pour qui ? »). Ses liens vers Éduscol et Légifrance ne se vérifient qu'à la main : ces sites refusent les lectures automatiques.
- `presse/` : le kit presse. La présentation du jeu en une phrase, en un paragraphe et plus longuement, les chiffres clés (un test vérifie qu'ils suivent le jeu : le nombre de sources citées, de décisions), et, à télécharger, quatre vues du jeu en haute définition, la vidéo de présentation, le blason (en SVG, le même que celui du site, et en PNG), la licence à citer et le contact. Ses fichiers sont dans `public/presse/`, refaits par `npm run captures -- presse` : les vues et le blason par le jeu lui-même, la vidéo reprise de `bande-annonce/videos/` (`npm run video -- reseaux`, avant).
- `mentions-legales/` : l'éditeur, l'hébergeur, les licences, et les données personnelles (la partie, enregistrée dans le navigateur ; les adresses IP conservées par GitHub ; les courriels reçus à `contact@valdalea.fr`, gardés deux ans au plus).
- `accessibilite/` : la déclaration d'accessibilité.

Leur style est dans `src/styles/pages.css`. Ce qu'elles disent doit rester vrai : un nouveau service tiers, un nouvel événement compté, l'audit d'accessibilité (#3) ou un problème connu corrigé demandent de les mettre à jour, tout comme la page d'accueil et les phrases du jeu sur les données (écran de départ, « À propos »).

### Bande-annonce

La bande-annonce est le jeu filmé par lui-même : pas de montage fait à la main, mais une séquence écrite (`src/video`), jouée par le rendu du jeu et enregistrée image par image. Elle est donc fluide quelle que soit la machine, ne montre rien qui ne soit dans le jeu, et se refait telle quelle quand le jeu change. Il y en a deux :

| Montage | Pour | Format | Où elle va |
|---|---|---|---|
| `accueil` | la page d'accueil du site | 20 s en boucle, 1280 × 800, sans son | `src/assets/accueil/` : `bande-annonce.mp4` (environ 3 Mo) et son image d'attente, `bande-annonce.webp` |
| `reseaux` | LinkedIn, et les autres réseaux | 53 s, 1920 × 1080, avec du texte et du son | `bande-annonce/videos/` (que git ignore) : `val-d-alea-presentation.mp4` et sa vignette en JPEG ; le kit presse en garde une copie (`npm run captures -- presse`) |

- **Un montage** (`src/video/accueil.ts`, `src/video/reseaux.ts`) dit, à chaque instant, où regarde la caméra et ce qu'elle embrasse, quel temps il fait, où en sont la crue, le feu et le nuage (aux niveaux mêmes du jeu), où marche le personnage (sur un itinéraire calculé par le jeu), ce qu'affiche la barre du haut, et, pour les réseaux, les phrases et les fenêtres de décision. Il s'écrit avec des clés et des courbes (`src/video/timeline.ts`) ; sans DOM, il se vérifie dans les tests.
- **Le rendu** (`src/video/filmMap.ts`) dessine la carte avec les fonctions du jeu (le plan, la crue, le feu, le nuage, les repères, le personnage, la pluie) ; seule la caméra change : elle va où le montage le dit, et son zoom varie sans à-coups. Par-dessus, en HTML et avec l'allure du jeu (`src/video/overlays.ts`) : la barre du haut, les phrases, et les fenêtres de décision.
- **Les textes** : les phrases reprennent celles de la page d'accueil et des chapitres ; les décisions sont celles du jeu, mot pour mot, avec le verdict et ce qu'il faut retenir (la voiture dans la crue, le sac de Lucien, Inès et l'école). Celle du feu est mal tranchée, pour montrer ce que le jeu dit d'un mauvais réflexe : ce qui arrive, et ce qu'il fallait répondre. Les textes sont grands : la vidéo se lit aussi petite, dans un fil.
- **Le son** (`src/video/soundtrack.ts`), pour les réseaux : une nappe de fond légère, tout du long, fabriquée comme le son du jeu (`src/video/bed.ts` : des accords tenus en ré majeur, quelques notes égrenées, de la réverbération ; rien d'emprunté). Par-dessus, l'ambiance du jeu telle qu'on l'entendrait là où regarde la caméra (la pluie et la rivière sur la crue, le feu, l'usine), ses oiseaux par beau temps, l'alerte quand la Follette déborde et la sirène quand le nuage s'échappe. Elle recule quand une décision est à l'écran, comme dans le jeu quand une fenêtre est ouverte. Le tout est fabriqué hors du temps réel, puis mis à -16 LUFS d'un seul gain, le niveau des plateformes.
- **La page de tournage** (`bande-annonce/`, en développement seulement : elle n'est pas publiée) joue un montage pour le regarder et l'écouter, avec une glissière pour aller à un instant : `http://localhost:5173/bande-annonce/?montage=reseaux`. Pour régler le mélange, la nappe et le son du jeu se rendent aussi à part, dans la console : `film.soundtrack({ bed: true, game: false })` (un WAV, en base 64).
- **L'enregistrement** : `npm run dev`, puis `npm run video` (la boucle de l'accueil) ou `npm run video -- reseaux`. Le script ouvre la page de tournage dans un Chrome sans fenêtre, dessine chaque image, la photographie et la passe à ffmpeg, avec la bande-son. Il faut Chrome (variable `CHROME`), cwebp et ffmpeg (`brew install ffmpeg`, ou son chemin dans la variable `FFMPEG`). Compter une minute pour l'accueil, deux pour les réseaux. Le même montage donne le même fichier.

La boucle de l'accueil démarre sur son image d'attente, qui est sa première image, et sa dernière image rejoint la première : la boucle ne se voit pas. H.264 se lit partout ; VP9, essayé, ne pesait pas moins.

### Erreurs

Une erreur que rien n'a rattrapée ne laisse pas le joueur devant un jeu figé ou une page vide :

- **Pendant la partie**, une fenêtre du jeu le prévient : sa partie est enregistrée sur-le-champ, il peut recharger le jeu (sans que le navigateur demande « Quitter le site ? ») ou continuer. Un rapport (version, où en était la partie, écran, navigateur, erreur et pile) se lit et se copie, pour l'envoyer à `contact@valdalea.fr` ; rien ne part tout seul. La fenêtre ne s'ouvre qu'une fois par ouverture du jeu ; les erreurs suivantes sont comptées dans le rapport (`src/ui/crash.ts`, `src/core/errorReport.ts`).
- **Avant que le jeu ait démarré**, un petit script de la page du jeu (`jouer/index.html`), écrit pour les vieux navigateurs aussi, montre un message plutôt qu'une page vide : « Votre navigateur est trop ancien pour ce jeu » (s'il manque `<dialog>`, Canvas ou les fonctions de 2022 dont le jeu a besoin), ou « Le jeu n'a pas pu démarrer », avec un bouton pour recharger.
- **La partie ne peut pas être enregistrée à moitié** : chaque changement d'état est entier ou n'est pas, et la sauvegarde l'écrit d'un bloc.

Pour les voir : `?essai=navigateur-ancien` dans l'adresse (aussi en ligne, sur n'importe quel appareil) ; en développement, `?essai=panne-demarrage`, et `valdalea.panne()` ou `valdalea.panne('promesse')` dans la console, en cours de partie.

### Partie dans un fichier

La partie n'existe que dans le navigateur du joueur : il peut l'effacer (Safari le fait pour un site resté fermé plusieurs jours), et elle ne suit pas d'un appareil à l'autre. Le joueur peut donc la mettre dans un fichier, `valdalea-partie-AAAA-MM-JJ.json`, et la reprendre :

- **Enregistrer** : dans le téléphone, Paramètres puis Réglages ; et dans la fenêtre d'erreur, pour joindre la partie à un signalement.
- **Reprendre** : au même endroit, et sur l'écran de départ du jeu, pour qui arrive sur un autre appareil ou dans un navigateur vidé. La partie reprise remplace celle du navigateur, après confirmation s'il y en a une.

Le fichier contient l'état de la partie, tel que le navigateur l'enregistre, avec la version du jeu et le jour : aucune donnée personnelle (`src/core/saveFile.ts`). À la reprise, il passe par le même chemin que la sauvegarde du navigateur : les parties des versions précédentes sont reprises, les identifiants inconnus écartés, et un fichier qui n'est pas une partie est refusé sans toucher à la partie en cours. Une partie telle que le navigateur l'enregistre, sans son enveloppe, est acceptée aussi : les sauvegardes de `tests/sauvegardes` se chargent ainsi dans le jeu.

La partie reprise n'apporte pas ses réglages : ceux du navigateur restent (animations, zoom, son et volume, manette), comme après « Tout recommencer ». Deux exceptions : la carte de risque posée sur le plan, qui tient à la partie ; et la mesure d'audience, qui reste coupée si elle l'était dans le navigateur ou dans la partie reprise.

## Contenus et sources

Toute consigne de sécurité affichée dans le jeu reprend une page officielle, relue à la source, et la cite. Les personnages, les dates, le déroulé de la crue et celui du feu sont de la fiction.

- `src/content/sources.json` : les pages officielles citées, avec la date de leur dernière relecture. Une page qui refuse les lectures automatiques porte la mention `manuel` : elle se relit à la main, dans un navigateur.
- Chaque lundi, une vérification automatique (`.github/workflows/sources.yml`, lançable aussi à la main depuis l'onglet Actions) s'assure que ces pages répondent toujours. Une page disparue (404, 410) ouvre une issue, avec les fichiers qui la citent, ou complète celle qui est déjà ouverte ; une page qui ne répond pas pour l'instant n'est que notée dans le résumé de l'exécution. Depuis les machines de GitHub, certains sites ne répondent jamais : `ecologie.gouv.fr` et `vigicrues.gouv.fr` (qui semblent filtrer les centres de données), et `fr-alert.gouv.fr` (dont la chaîne de certificats est incomplète, ce que les navigateurs compensent). Leurs pages restent donc à vérifier depuis un poste, avec `npm run liens`, avant chaque version. GitHub suspend les tâches planifiées d'un dépôt resté soixante jours sans activité : il suffit alors de les réactiver.
- `src/content/chapitres.ts` : la liste des chapitres, telle que le téléphone la présente, et l'accès au contenu de celui qui se joue.
- `src/content/badges.ts` : les badges de toute la partie, qui ne tiennent pas à un chapitre.
- `src/content/prologue.ts` : la rencontre du maire et la lecture du DICRIM.
- `src/content/inondation.ts` : le chapitre de l'inondation — gestes, questions, situations de crise, bilan, bulletins. Chaque élément porte l'identifiant de ses sources.
- `src/content/feu.ts` : le chapitre du feu de forêt — le printemps, l'été, les décisions, le bilan, les messages.
- `src/content/industriel.ts` : le chapitre de l'accident industriel — la matinée de janvier, l'alerte, les décisions prises à l'abri, le bilan, les messages. Il s'en tient à la page « Que faire en cas d'accident industriel ? » : ce qu'elle ne dit pas (couper le chauffage, aérer après l'alerte) n'y figure pas, et un test y veille.
- `src/content/kit.ts` : le kit d'urgence 72 heures, commun à tous les risques. Il se prépare dans le premier chapitre joué, quel qu'il soit, avec ses questions ; dans les suivants, il se vérifie.
- `src/content/dicrim.ts` : le DICRIM. Ce qui décrit la commune est inventé ; les phénomènes et les bons réflexes reprennent les pages officielles.
- `src/content/brochure.ts` : la brochure de l'usine. Elle ne dit rien de plus que le DICRIM et les pages officielles : aucune donnée technique n'y est inventée (ni produits, ni quantités, ni distances, ni numéros), et un test y veille.
- `src/content/documents.ts` : le catalogue des documents du téléphone, et ce qui vaut chacun (un geste, un chapitre commencé, un acquis).
- `src/content/lexique.ts` : les définitions du lexique.
- `src/content/places.ts` : textes de présentation des lieux (aucune consigne).
- `src/content/personnages.ts` : les personnages, leur portrait (et, pour ceux qu'on retrouve dans la crise, leur portrait inquiet) et les lieux où on les rencontre (aucune consigne). Qui parle dans une question, une décision de crise ou un enjeu du bilan se déclare dans le contenu du chapitre (`speaker`, `character`). Les portraits sont dans `src/assets/portraits/` : des WebP de 192 pixels de côté, recadrés par `npm run portraits` à partir des originaux du dossier `illustrations/`, générés par intelligence artificielle avec ChatGPT d'après une planche de référence commune (voir `illustrations/README.md`).
- `src/content/credits.ts` : l'auteur et son site, le dépôt et les licences, tels que « À propos » les affiche, et les pages du site avec leurs adresses.
- `src/content/nouveautes.json` : le journal des nouveautés, version par version, tel que la page Nouveautés l'affiche et que les notes de version le reprennent (voir « Versions et mise en ligne »).

Un chapitre est un contenu, pas du code : ses gestes, ses horaires, son récit d'ouverture, son indicateur de danger (`ChapterContent`, dans `src/content/model.ts`), et le script de sa crise (`CrisisScript`) : le récit et les messages qui l'annoncent, les situations à trancher, le niveau du danger montré sur la carte à chaque moment (la hauteur de la crue, l'avancée du feu, l'étendue du nuage), les enjeux et les badges du bilan. Les règles et l'interface sont les mêmes pour tous.

Sources : ministère de l'Intérieur (« Conseils face au risque de feu de forêt », Sécurité civile, et « Feu de forêt en France : comment s'informer, se protéger et agir ? », Ma Sécurité, pour l'évacuation ; FR-Alert), ministère de la Transition écologique (« Prévention des feux de forêt en France », pour la vitesse d'un front de flammes et les départs de feu en avant du front ; campagne « Ayons les bons réflexes » ; « Préparer son kit d'urgence 72 h »), Géorisques (fiches « Que faire en cas de… » pour l'inondation, le feu de forêt et l'accident industriel ; fiches risques, dont celle du feu de forêt pour la Météo des forêts ; kit d'urgence 72 h ; plan individuel de mise en sûreté ; DICRIM ; information préventive ; acteurs publics de la prévention ; vigilance ; fonds Barnier ; obligations de débroussaillement), Vigicrues (définition des quatre niveaux de vigilance, conseils de comportement par niveau), Météo-France (carte de vigilance météorologique), plateforme nationale des repères de crues. La liste complète, avec les adresses, est dans `src/content/sources.json`.

Le temps qu'il fait, l'état de la rivière et les moments de récit entre les phases sont de la fiction : ils ne portent aucune consigne. Les signaux d'alerte que le jeu fait entendre sont inventés : ils ne reproduisent ni le vrai signal de FR-Alert, ni la sirène du signal national d'alerte, pour ne pas pouvoir être pris pour eux hors du jeu. Le vrai signal est décrit en toutes lettres, d'après sa source. Le produit en cause dans l'accident industriel, la forme et la vitesse du nuage sont de la fiction.

Pour modifier une consigne : relire la page officielle, corriger le texte, mettre à jour la date `consulte` de la source. Les tests refusent une consigne sans source.

Les textes s'écrivent avec des espaces ordinaires. Les espaces insécables de la typographie française (dans les guillemets, devant `:`, `;`, `?` et `!`) sont posées à l'affichage par `src/ui/typo.ts` : dans le jeu, par les outils qui écrivent dans la page (`h` et `setText`, dans `src/ui/dom.ts`) ; dans les pages hors du jeu, à la construction du site (`vite.config.ts`). Un guillemet ou un signe ne reste donc jamais seul en bout de ligne.

## Organisation du code

Aucune dépendance à l'exécution : TypeScript, l'API Canvas 2D, SVG, le DOM et l'API Web Audio. Vite et Vitest ne servent qu'au développement.

| Dossier | Rôle |
|---|---|
| `src/core` | Géométrie, bruit lisse (`noise.ts`), état de la partie, sauvegarde (avec reprise des parties des versions précédentes), partie dans un fichier (`saveFile.ts`), règles du jeu : prologue, choix des chapitres, phases, temps, bilan. Sans DOM, testable seul. |
| `src/world` | Plan de la commune (`valdalea.ts`), grille de franchissabilité, calcul d'itinéraire, relief et inondation, contour de la zone inondable, zones de risque, propagation du feu de forêt (`fire.ts`), nuage toxique (`plume.ts`), élargissement de la commune (`widen.ts`). Sans DOM. |
| `src/content` | Textes et contenus de prévention, séparés du code pour être relus facilement. |
| `src/audio` | Son du jeu, synthétisé avec l'API Web Audio (ambiance, signaux, cloche) : aucun fichier sonore. Le mixage (`mix.ts`) est un calcul pur, testé : ce que la situation fait entendre, ce que l'oreille en retient quand rien ne change, et le niveau de chaque source ; `sound.ts` le fait entendre ; `lab.ts` mesure les niveaux, en développement seulement (`valdalea.soundLab`, dans la console). |
| `src/render` | Dessin du plan, mis en cache par tuiles, personnage du joueur (`player.ts`), cartes de risques, nappes d'eau, feu de forêt, nuage toxique, temps qu'il fait (voile, pluie, fumée) et éléments animés. |
| `src/game` | Boucle de jeu, entrées (clavier, pointeur, manette tactile), caméra. |
| `src/ui` | Interface en HTML : barre, fenêtres, téléphone, fiches de lieux, carnet de mission, fenêtre d'erreur, livrets (DICRIM et brochure de l'usine, mis en pages et imprimés par le même moteur, `booklet.ts`), légende, schémas, confirmation avant de quitter, déroulé du chapitre. |
| `src/ui/scenes` | Vues rapprochées des lieux, dessinées en SVG. |
| `src/site` | L'en-tête et le pied de page communs aux pages du site (`layout.ts`), posés à la construction, et le plan du site (`sitemap.ts`), sans DOM ; la bande-annonce de la page d'accueil (`trailer.ts`). |
| `src/video` | La bande-annonce, filmée par le jeu : montages, ligne de temps, rendu de la carte avec une caméra libre, et la page de tournage (`film.ts`). |
| `src/assets` | Images : les portraits des personnages, et les vues du jeu que montre la page d'accueil (`accueil/`), dont la bande-annonce. |
| `tests` | Tests unitaires : règles du chapitre, cohérence des contenus, kit d'urgence, badges, validité du plan, élargissement de la commune, grille de franchissabilité, relief, zones de risque, contour de la zone inondable, propagation du feu, nuage toxique et chapitre de l'accident industriel, documents et brochure de l'usine, itinéraires, ambiance sonore, sauvegarde, partie dans un fichier, journal des nouveautés, bande-annonce (ligne de temps, montage) ; et la reprise d'une vraie sauvegarde de chaque version publiée (`tests/sauvegardes`). |
| `scripts` | Outils du dépôt : vérification des liens officiels (`verifier-liens.mjs`), recadrage des portraits (`portraits.mjs`), vérification et notes d'une version à publier (`version.mjs`), vues du jeu et bande-annonce de la page d'accueil (`captures.mjs`, `video.mjs`, qui pilotent un Chrome sans fenêtre : `chrome.mjs`). |
| `illustrations` | Originaux des images du jeu, non publiés tels quels : la planche des personnages et leurs portraits. |
| `public` | Fichiers publiés tels quels : l'image d'aperçu, et ceux du kit presse. |

Les livrets (le DICRIM, la brochure de l'usine) sont mis en pages dans le navigateur : leurs blocs (titres, paragraphes, cartes, listes) sont répartis sur des pages de 794 × 1123 px, soit une feuille A4 à 96 points par pouce, en mesurant ce qui tient. Une carte est réduite si cela évite une page presque vide. L'impression reprend exactement ces pages ; c'est la fenêtre d'impression du navigateur qui propose l'enregistrement en PDF. Sur un écran étroit, les mêmes pages se lisent en continu, à la largeur de l'écran.

Unités : une unité « monde » vaut un mètre. La commune fait 4,5 km sur 3 ; les bâtiments sont grossis, comme sur un plan schématique. Le temps du jeu n'est jamais réel : il n'avance que lorsque le joueur accomplit un geste ou se déplace, à 6 km/h.

## Accessibilité

Le jeu vise les critères du RGAA :

- l'interface est en HTML sémantique, les fenêtres utilisent l'élément natif `<dialog>` ;
- tout se fait au clavier, et le focus reste visible ; sur un écran tactile, on touche la carte, et une manette de déplacement peut s'y ajouter, dans les réglages ;
- la carte et les illustrations ne sont pas indispensables : la liste des lieux, le carnet de mission et la liste des gestes en sont l'alternative, et chaque carte de risque est décrite en toutes lettres ;
- on ne quitte pas le jeu par mégarde : un « retour » du navigateur ouvre une confirmation du jeu ; fermer l'onglet, recharger la page ou partir vers un autre site déclenche celle du navigateur (sa fenêtre et son texte, qu'une page ne peut pas choisir) ;
- rien n'est chronométré, et le récit n'avance jamais seul : chaque étape attend le joueur ;
- la pluie et la lumière du soir sont un décor : le temps qu'il fait est aussi écrit dans la barre d'état ;
- aucune information ne repose sur la couleur seule (niveaux de vigilance, zones des cartes, états des gestes, résultats du bilan) ;
- les animations se désactivent, et suivent par défaut le réglage du système : la pluie reste alors visible, mais immobile ;
- le son est un décor : tout ce qu'il dit est aussi écrit à l'écran. Il ne démarre qu'après le premier geste du joueur, se choisit dès l'écran de départ du jeu, se coupe d'un bouton toujours visible, et son volume se règle au clavier comme au doigt.

- les fenêtres du récit et de la crise, qui attendent la réponse du joueur, ne se ferment pas par Échap. Si le navigateur les ferme quand même (Chrome le fait au second appui, pour qu'aucune page ne retienne le visiteur), elles se rouvrent aussitôt, le focus sur leur titre : la partie ne reste jamais suspendue à un bouton disparu (`src/ui/dialog.ts`) ;
- les raccourcis d'une seule touche (T, M, H, G, L) n'agissent que lorsque la carte a le focus, comme le demande le critère des raccourcis clavier ;
- quand plusieurs boutons disent la même chose (« Commencer », « S'y rendre », « Afficher cette carte sur le plan du jeu »), leur nom lu dit aussi à quoi chacun s'applique, sans changer ce qui s'affiche (`unseen`, dans `src/ui/dom.ts`).

### Vérifications faites (passage du 3 décembre 2026, #3)

Faites dans Chrome, sans interface, en pilotant le jeu par de vraies frappes : elles ne valent pas audit, et les lecteurs d'écran restent à essayer.

- **Au clavier, de bout en bout** : une partie entière, sans souris (plus de 600 actions) : le prologue avec la découverte guidée, puis les trois chapitres, du choix au bilan, par le carnet de mission, la liste des lieux et les fiches ; le DICRIM et la brochure de l'usine (sommaire, renvois, sources) ; le téléphone, l'aide, la légende. À chaque Tab : où est le focus, s'il se voit, s'il est à l'écran, s'il reste dans la fenêtre ouverte. Aucun écart relevé, une fois corrigé ce qui suit. Les pages du site aussi.
- **Contrastes** : relevé automatique de tous les textes (et des bordures de commandes) sur les quatre pages du site et une quarantaine d'écrans du jeu, sous les ciels de chaque chapitre : aucun texte sous le seuil. Sur la carte, dessinée, les noms des lieux restent lisibles sous tous les ciels ; les noms de rues pâlissent sous la nuit pluvieuse (3,5:1) et sous la fumée (4,2:1), le voile du ciel couvrant la carte ; la liste des lieux en donne l'équivalent.
- **Zoom à 200 % et 320 pixels de large** : rien ne déborde ni n'est coupé, sur le site comme dans le jeu. Avec le texte seul agrandi à 200 %, le conseil de la barre de mission s'arrête après deux lignes ; le carnet (touche M) le donne en entier.
- **Animations réduites** : la pluie est figée (deux images de suite identiques), aucune animation ni transition, la crue et la caméra sans glissement ; la bande-annonce de la page d'accueil ne démarre pas d'elle-même.
- **Son** : chaque coup de cloche double un message écrit, l'alerte et la sirène sont racontées dans le récit.

Aucun audit de conformité n'a encore été réalisé : la déclaration d'accessibilité (`accessibilite/`) dit donc « non conforme », comme le demande le RGAA, et sera mise à jour avec les résultats de l'audit (#3).

## Feuille de route

1. **Socle** : carte, déplacement, lieux, téléphone, sauvegarde. *Fait.*
2. **Inondation, de bout en bout** : vues rapprochées, gestes de prévention, vigilance, crue, bilan, DICRIM complet, carnet de mission, récit et météo, premiers badges. *Fait.*
3. **Autres risques naturels et technologiques** : rendre jouables le feu de forêt, l'accident industriel, les argiles, les cavités et les chutes de blocs, déjà cartographiés ; tempête. *En cours : le prologue commun, la liste des chapitres, le choix libre des chapitres, le chapitre du feu de forêt et celui de l'accident industriel sont faits.*
4. **Finition** : tutoriel, son, page de ressources officielles, plan individuel de mise en sûreté. *En cours : pas de tutoriel, mais une consigne pour se déplacer, le reste se découvrant en jouant (la découverte guidée en quatre étapes a été retirée après les essais) ; le son est fait (ambiance, signaux) ; les ressources officielles sont réunies dans l'application Documents, au fil des chapitres.*
5. **Extensions** : risques sanitaires et sociétaux, mode hors ligne.

## Licence

- Code : [MIT](LICENSE).
- Contenus (textes du jeu, illustrations, documentation) : [CC BY-SA 4.0](LICENSE-CONTENUS.md). Les illustrations ont été générées par intelligence artificielle (ChatGPT, d'OpenAI).
