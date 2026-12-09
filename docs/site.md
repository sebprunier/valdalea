# Le site

Autour du jeu, quelques pages qui se lisent sans lancer de partie. Leur liste est dans `src/content/credits.ts` : la construction (`vite.config.ts`), les liens du jeu et ceux du site en partent. Leur style est dans `src/styles/pages.css`.

## Adresses

Chaque page a son dossier, et son adresse ne porte pas d'extension (`/mentions-legales/`). Sans la barre finale, l'adresse mène à la page, chez l'hébergeur comme en développement ; une adresse inconnue est une erreur.

## Page d'accueil, et adresse du jeu

L'adresse du site ouvre une **page d'accueil** (`index.html`) : ce qu'est le jeu, ce que l'on y fait, ses trois chapitres, d'où viennent les consignes, à qui il s'adresse, et où écrire. Le bouton « Jouer » est la première chose que l'on voit ; il n'y a pas de redirection automatique. Le **jeu** est à sa propre adresse, `/jouer/` (`jouer/index.html`).

- La page se lit sans JavaScript. Son seul script (`src/accueil.ts`) lance la bande-annonce et compte la visite, sauf si la mesure d'audience est coupée dans les réglages du jeu : un coup d'œil à la partie le lui dit (`src/core/saveGlance.ts`), sans la relire ni rien y écrire. Le bouton dit toujours « Jouer » : c'est le jeu, à son ouverture, qui propose de continuer une partie.
- La partie tient au site, pas à l'adresse de la page : une partie commencée quand le jeu était à la racine se retrouve à `/jouer/`.
- En haut, à côté de la présentation, la **bande-annonce** : vingt secondes sans son, en boucle (voir [bande-annonce.md](bande-annonce.md)). Sans script, on n'en voit que l'image d'attente. Avec lui (`src/site/trailer.ts`), elle se lance quand elle est à l'écran et s'arrête quand on s'en éloigne ; rien n'en est téléchargé avant. Elle ne démarre pas d'elle-même si le visiteur a demandé moins d'animations ou d'économiser ses données ; un bouton, dans son coin, la lance ou l'arrête, et ce choix l'emporte ensuite. Ce qu'elle montre est décrit en texte.
- Ses images sont de vraies vues du jeu (`src/assets/accueil/`), refaites par `npm run captures` : le script ouvre le jeu en développement dans un Chrome sans fenêtre, au profil vide, sur des parties préparées (il faut Chrome, cwebp, et le serveur de développement lancé). À relancer quand l'apparence du jeu change, comme `npm run video`.
- Elle se termine par l'adresse où écrire et un dernier bouton « Jouer ». Les titres des chapitres sont vérifiés contre ceux du jeu.
- Son style est dans `src/styles/accueil.css`, qui part de celui des autres pages (`pages.css`).

## Pages hors du jeu

Elles sont liées depuis l'en-tête ou le pied de page du site, et, sauf la page des communes et des enseignants et le kit presse, depuis le jeu (dans un nouvel onglet) :

- `guide-du-testeur/` : pendant les préversions seulement, ce qu'il y a à jouer, ce qu'il est utile d'essayer et de signaler, comment, et les problèmes connus, tenus à la main. Lié depuis le menu du site, depuis l'encadré de la préversion, sur l'écran de départ du jeu, et depuis « Donner mon avis ».
- `communes-et-enseignants/` : pour celles et ceux qui informent sur les risques, comment jouer à plusieurs (le matériel, une séance d'une heure), des questions pour en discuter, les ressources officielles, et le contact, pour une version adaptée à une commune ou pour les écoliers. Liée aussi depuis la page d'accueil (« Pour qui ? »). Ses liens vers Éduscol et Légifrance ne se vérifient qu'à la main : ces sites refusent les lectures automatiques.
- `presse/` : le kit presse. La présentation du jeu en une phrase, en un paragraphe et plus longuement, les chiffres clés (un test vérifie qu'ils suivent le jeu : le nombre de sources citées, de décisions), et, à télécharger, quatre vues du jeu en haute définition, la vidéo de présentation, le blason (en SVG, le même que celui du site, et en PNG), la licence à citer et le contact. Ses fichiers sont dans `public/presse/`, publiés tels quels, et refaits par `npm run captures -- presse` : les vues et le blason par le jeu lui-même, la vidéo reprise de `bande-annonce/videos/` (`npm run video -- reseaux`, avant).
- `mentions-legales/` : l'éditeur, l'hébergeur, les licences, et les données personnelles (la partie, enregistrée dans le navigateur ; les adresses IP conservées par GitHub ; les courriels reçus à `contact@valdalea.fr`, gardés deux ans au plus).
- `accessibilite/` : la déclaration d'accessibilité.

Ce qu'elles disent doit rester vrai : un nouveau service tiers, un nouvel événement compté, l'audit d'accessibilité (#3) ou un problème connu corrigé demandent de les mettre à jour, tout comme la page d'accueil et les phrases du jeu sur les données (écran de départ, « À propos »).

## En-tête et pied de page

L'accueil et les pages hors du jeu portent le même **en-tête** et le même **pied de page**, écrits une seule fois (`src/site/layout.ts`) et posés à la construction à la place de deux repères (`<!--site:entete-->`, `<!--site:pied-->`). Le jeu, lui, garde sa propre barre.

- L'en-tête : le lien d'évitement, le nom du jeu (qui mène à l'accueil), pendant une préversion le nom de la version de test, le menu (accueil, guide du testeur pendant une préversion, communes et enseignants) et le bouton « Jouer ».
- Le pied de page : toutes les pages du site, dont la mention d'accessibilité, puis l'auteur (son nom mène à son site, là comme dans le jeu), le code source, le contact, et la version en ligne.

La page où l'on est y est marquée (`aria-current`). Le guide du testeur n'est construit que pendant une préversion (`publishedPages`, dans `src/site/layout.ts`), et rien n'y mène en dehors : ni le menu, ni le jeu, ni le plan du site. Un test vérifie que chaque lien d'une page mène à une page publiée.

## Aperçu de partage, plan du site

Chaque page, et le jeu, a son **aperçu de partage** (Open Graph, et la grande image pour X), posé à la construction à la place d'un repère (`<!--site:apercu-->`) : il reprend le titre, la description et l'adresse canonique de la page, avec l'image `public/apercu.png` (1 280 × 640). Une page à qui l'un des trois manque ne se construit pas. La même image sert d'aperçu du dépôt (réglages du dépôt, à remettre à la main si elle change).

Pour les moteurs de recherche, la construction écrit aussi `sitemap.xml`, le plan du site, et `robots.txt`, qui laisse tout explorer et mène au plan (`src/site/sitemap.ts`). Le plan part de la même liste de pages, à leurs adresses canoniques ; la page de tournage de la bande-annonce n'y figure jamais.

## Mesure d'audience

Pour savoir combien de personnes viennent, combien jouent et où elles s'arrêtent, le site compte, de façon anonyme (`src/core/stats.ts`, `src/ui/stats.ts`) : la visite de la page d'accueil (`/`) et l'ouverture du jeu (`/jouer`), chacune à part, puis `nouvelle-partie`, `prologue-termine`, `chapitre-<id>-commence`, `-vigilance`, `-crise`, `-bilan`, `chapitre-<id>-indice-<tranche>` (l'indice de préparation, par tranche de 25), et `erreur` (la première erreur technique, sans son contenu).

Le jeu appelle lui-même l'adresse de comptage de GoatCounter (`valdalea.goatcounter.com`, réglée dans `src/content/credits.ts`), sans charger de script tiers : ni cookie, ni identifiant, et GoatCounter n'enregistre ni l'adresse IP ni le navigateur complet. Rien n'est envoyé en développement ni depuis une adresse locale, ni si le joueur a coupé la mesure (téléphone, Paramètres, Réglages : la page d'accueil lit ce réglage dans la partie enregistrée), ni si son navigateur demande à ne pas être suivi (Do Not Track, Global Privacy Control). Passer d'une page du site à l'autre ne compte pas comme une provenance. Pour voir ce qui serait envoyé : `?essai=stats` en développement, dans la console. Côté GoatCounter, l'option « Individual pageviews » reste désactivée : il ne garde que des compteurs.
