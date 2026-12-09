# Versions et mise en ligne

Le site `www.valdalea.fr` (domaine déclaré dans les réglages du dépôt) est publié sur GitHub Pages par `.github/workflows/publier.yml`, **à chaque version, et seulement à chaque version** : les joueurs ont une version stable, qui a ses notes. Le développement se fait sur une branche par sujet, fusionnée dans `main` ; chaque poussée sur `main` lance les tests et la construction, sans rien mettre en ligne.

Le dossier construit, `dist/`, se dépose tel quel sur n'importe quel hébergement statique. Les chemins sont relatifs : il fonctionne aussi dans un sous-dossier.

## Numéros, préversions et journal

Les versions sont numérotées comme `1.0.0`. Avant une sortie, des préversions servent aux essais privés : `1.0.0-rc.1`, `1.0.0-rc.2`, etc. La `1.0.0`, première sortie publique, a été précédée de deux préversions.

Le tiret fait d'une version une préversion. Pendant une préversion, l'écran de départ du jeu le dit, avec ce qui se joue et où écrire ; l'en-tête du site porte le nom de la préversion, et le site publie le guide du testeur (quoi essayer, quoi signaler, les problèmes connus). Tout cela disparaît de soi-même avec une version sans tiret, comme `1.0.0` (voir [site.md](site.md)).

Le journal des nouveautés, `src/content/nouveautes.json`, dit pour chaque version ce qui change, en mots de joueur : le jeu l'affiche dans la page Nouveautés du téléphone (dans Paramètres), avec une pastille pour qui revient après une mise à jour, et les notes de version en sont tirées.

## Publier une version

Au fil du développement, chaque changement que le joueur verra ajoute sa ligne à l'entrée de la version en préparation (celle de `package.json`, sans date). Pour publier cette version :

1. Dans `src/content/nouveautes.json`, relire l'entrée de la version et lui donner sa date de publication.
2. Garder une vraie sauvegarde de la version dans `tests/sauvegardes/<version>.json` : jouer un peu, puis copier ce que le navigateur a enregistré (`localStorage.getItem('valdalea:partie')`). Les tests vérifient que chaque version reprend les parties de toutes les précédentes.
3. Vérifier les sources officielles : `npm run liens`, et relire à la main les pages qu'il signale (voir [contenus-et-sources.md](contenus-et-sources.md)).
4. Committer sur une branche, la fusionner dans `main` et pousser, puis poser l'étiquette sur ce commit de `main` et la pousser :

   ```sh
   git tag v1.0.0-rc.1
   git push origin v1.0.0-rc.1
   ```

   Le workflow vérifie que l'étiquette est bien la version de `package.json` et que son entrée est datée (`node scripts/version.mjs verifier v1.0.0-rc.1`), lance les tests, construit, met en ligne, puis crée la publication GitHub avec ses notes (marquée comme préversion quand le numéro a un tiret). Si un test échoue, rien n'est publié. L'environnement `github-pages` du dépôt n'accepte que `main` et les étiquettes `v*`.

5. Préparer la suivante : `npm version 1.0.0-rc.2 --no-git-tag-version` (ou `1.0.0`), et une nouvelle entrée, sans date, en tête du journal.
