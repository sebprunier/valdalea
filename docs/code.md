# Le code

Aucune dépendance à l'exécution : TypeScript, l'API Canvas 2D, SVG, le DOM et l'API Web Audio. Vite et Vitest ne servent qu'au développement.

| Dossier | Rôle |
|---|---|
| `src/core` | Géométrie, bruit lisse (`noise.ts`), état de la partie, sauvegarde (avec reprise des parties des versions précédentes), partie dans un fichier (`saveFile.ts`), règles du jeu : prologue, choix des chapitres, phases, temps, bilan. Sans DOM, testable seul. |
| `src/world` | Plan de la commune (`valdalea.ts`), grille de franchissabilité, calcul d'itinéraire, relief et inondation, contour de la zone inondable, zones de risque, propagation du feu de forêt (`fire.ts`), nuage toxique (`plume.ts`), élargissement de la commune (`widen.ts`). Sans DOM. |
| `src/content` | Textes et contenus de prévention, séparés du code pour être relus facilement (voir [contenus-et-sources.md](contenus-et-sources.md)). |
| `src/audio` | Son du jeu, synthétisé avec l'API Web Audio (ambiance, signaux, cloche) : aucun fichier sonore. Le mixage (`mix.ts`) est un calcul pur, testé : ce que la situation fait entendre, ce que l'oreille en retient quand rien ne change, et le niveau de chaque source ; `sound.ts` le fait entendre ; `lab.ts` mesure les niveaux, en développement seulement (`valdalea.soundLab`, dans la console). |
| `src/render` | Dessin du plan, mis en cache par tuiles, personnage du joueur (`player.ts`), cartes de risques, nappes d'eau, feu de forêt, nuage toxique, temps qu'il fait (voile, pluie, fumée) et éléments animés. |
| `src/game` | Boucle de jeu, entrées (clavier, pointeur, manette tactile), caméra. |
| `src/ui` | Interface en HTML : barre, fenêtres, téléphone, fiches de lieux, carnet de mission, fenêtre d'erreur, livrets (DICRIM et brochure de l'usine, mis en pages et imprimés par le même moteur, `booklet.ts`), légende, schémas, confirmation avant de quitter, déroulé du chapitre. |
| `src/ui/scenes` | Vues rapprochées des lieux, dessinées en SVG. |
| `src/site` | L'en-tête et le pied de page communs aux pages du site (`layout.ts`), posés à la construction, et le plan du site (`sitemap.ts`), sans DOM ; la bande-annonce de la page d'accueil (`trailer.ts`). Voir [site.md](site.md). |
| `src/video` | La bande-annonce, filmée par le jeu : montages, ligne de temps, rendu de la carte avec une caméra libre, et la page de tournage (`film.ts`). Voir [bande-annonce.md](bande-annonce.md). |
| `src/assets` | Images : les portraits des personnages, et les vues du jeu que montre la page d'accueil (`accueil/`), dont la bande-annonce. |
| `tests` | Tests unitaires, un fichier par sujet : règles, contenus et sources, plan et itinéraires, feu, nuage, son, sauvegarde, pages du site, bande-annonce… ; et la reprise d'une vraie sauvegarde de chaque version publiée (`tests/sauvegardes`). |
| `scripts` | Outils du dépôt : vérification des liens officiels (`verifier-liens.mjs`), recadrage des portraits (`portraits.mjs`), vérification et notes d'une version à publier (`version.mjs`), vues du jeu et bande-annonce de la page d'accueil (`captures.mjs`, `video.mjs`, qui pilotent un Chrome sans fenêtre : `chrome.mjs`). |
| `illustrations` | Originaux des images du jeu, non publiés tels quels : la planche des personnages et leurs portraits. |
| `public` | Fichiers publiés tels quels : l'image d'aperçu, et ceux du kit presse. |

Les livrets (le DICRIM, la brochure de l'usine) sont mis en pages dans le navigateur : leurs blocs (titres, paragraphes, cartes, listes) sont répartis sur des pages de 794 × 1123 px, soit une feuille A4 à 96 points par pouce, en mesurant ce qui tient. Une carte est réduite si cela évite une page presque vide. L'impression reprend exactement ces pages ; c'est la fenêtre d'impression du navigateur qui propose l'enregistrement en PDF. Sur un écran étroit, les mêmes pages se lisent en continu, à la largeur de l'écran.

Unités : une unité « monde » vaut un mètre. La commune fait 4,5 km sur 3 ; les bâtiments sont grossis, comme sur un plan schématique. Le temps du jeu n'est jamais réel : il n'avance que lorsque le joueur accomplit un geste ou se déplace, à 6 km/h.

En développement, `window.valdalea` donne accès au jeu depuis la console du navigateur.

## Erreurs

Une erreur que rien n'a rattrapée ne laisse pas le joueur devant un jeu figé ou une page vide :

- **Pendant la partie**, une fenêtre du jeu le prévient : sa partie est enregistrée sur-le-champ, il peut recharger le jeu (sans que le navigateur demande « Quitter le site ? ») ou continuer. Un rapport (version, où en était la partie, écran, navigateur, erreur et pile) se lit et se copie, pour l'envoyer à `contact@valdalea.fr` ; rien ne part tout seul. La fenêtre ne s'ouvre qu'une fois par ouverture du jeu ; les erreurs suivantes sont comptées dans le rapport (`src/ui/crash.ts`, `src/core/errorReport.ts`).
- **Avant que le jeu ait démarré**, un petit script de la page du jeu (`jouer/index.html`), écrit pour les vieux navigateurs aussi, montre un message plutôt qu'une page vide : « Votre navigateur est trop ancien pour ce jeu » (s'il manque `<dialog>`, Canvas ou les fonctions de 2022 dont le jeu a besoin), ou « Le jeu n'a pas pu démarrer », avec un bouton pour recharger.
- **La partie ne peut pas être enregistrée à moitié** : chaque changement d'état est entier ou n'est pas, et la sauvegarde l'écrit d'un bloc.

Pour les voir : `?essai=navigateur-ancien` dans l'adresse (aussi en ligne, sur n'importe quel appareil) ; en développement, `?essai=panne-demarrage`, et `valdalea.panne()` ou `valdalea.panne('promesse')` dans la console, en cours de partie.

## Partie dans un fichier

La partie n'existe que dans le navigateur du joueur : il peut l'effacer (Safari le fait pour un site resté fermé plusieurs jours), et elle ne suit pas d'un appareil à l'autre. Le joueur peut donc la mettre dans un fichier, `valdalea-partie-AAAA-MM-JJ.json`, et la reprendre :

- **Enregistrer** : dans le téléphone, Paramètres puis Réglages ; et dans la fenêtre d'erreur, pour joindre la partie à un signalement.
- **Reprendre** : au même endroit, et sur l'écran de départ du jeu, pour qui arrive sur un autre appareil ou dans un navigateur vidé. La partie reprise remplace celle du navigateur, après confirmation s'il y en a une.

Le fichier contient l'état de la partie, tel que le navigateur l'enregistre, avec la version du jeu et le jour : aucune donnée personnelle (`src/core/saveFile.ts`). À la reprise, il passe par le même chemin que la sauvegarde du navigateur : les parties des versions précédentes sont reprises, les identifiants inconnus écartés, et un fichier qui n'est pas une partie est refusé sans toucher à la partie en cours. Une partie telle que le navigateur l'enregistre, sans son enveloppe, est acceptée aussi : les sauvegardes de `tests/sauvegardes` se chargent ainsi dans le jeu.

La partie reprise n'apporte pas ses réglages : ceux du navigateur restent (animations, zoom, son et volume, manette), comme après « Tout recommencer ». Deux exceptions : la carte de risque posée sur le plan, qui tient à la partie ; et la mesure d'audience, qui reste coupée si elle l'était dans le navigateur ou dans la partie reprise.
