# Val-d'Aléa

[![Construction et tests](https://img.shields.io/github/actions/workflow/status/sebprunier/valdalea/publier.yml?branch=main&label=build)](https://github.com/sebprunier/valdalea/actions/workflows/publier.yml)
[![Vérification hebdomadaire des sources officielles](https://img.shields.io/github/actions/workflow/status/sebprunier/valdalea/sources.yml?label=sources%20officielles)](https://github.com/sebprunier/valdalea/actions/workflows/sources.yml)
[![Dernière version publiée](https://img.shields.io/github/v/release/sebprunier/valdalea?include_prereleases&label=version)](https://github.com/sebprunier/valdalea/releases)
[![Le site, en ligne ou non](https://img.shields.io/website?url=https%3A%2F%2Fwww.valdalea.fr&label=valdalea.fr&up_message=en%20ligne&down_message=hors%20ligne)](https://www.valdalea.fr)
[![Licence du code : MIT](https://img.shields.io/github/license/sebprunier/valdalea?label=code)](LICENSE)
[![Licence des contenus : CC BY-SA 4.0](https://img.shields.io/badge/contenus-CC%20BY--SA%204.0-lightgrey)](LICENSE-CONTENUS.md)

Un jeu web pour apprendre à se préparer aux risques majeurs.

Le joueur vient de rejoindre la réserve communale de sécurité civile de Val-d'Aléa, une commune fictive exposée à de nombreux risques : inondation, retrait-gonflement des argiles, chutes de blocs, cavités souterraines, feu de forêt, accident industriel. Il parcourt la commune, prépare son foyer, aide ses voisins et la mairie, puis affronte l'événement et en tire le bilan.

> Projet indépendant, sans lien avec les services de l'État. Il n'en reprend ni la charte ni les logos.

**Jouer : <https://www.valdalea.fr>**

## Ce qu'on y fait

La partie s'ouvre sur un prologue : rencontrer le maire, puis lire le DICRIM. Le joueur choisit ensuite ses chapitres, un par risque majeur, dans l'ordre qu'il veut :

- **La crue de la Follette** (inondation), conseillé pour commencer : préparer sa maison, une voisine isolée, l'école et le camping, puis traverser la crue.
- **Le feu des Brandes** (feu de forêt), sur deux saisons : débroussailler au printemps, évacuer le hameau l'été.
- **Le nuage des Vannes** (accident industriel) : apprendre le signal d'alerte, puis se mettre à l'abri quand la sirène retentit.

Chaque chapitre suit le même fil : se préparer, faire face à la crise en six décisions, puis un bilan qui cite la source officielle de chaque consigne. Le détail est dans [docs/jeu.md](docs/jeu.md) ; ce qui change à chaque version, dans le téléphone du jeu (Paramètres, puis Nouveautés).

## Principes

- **Tout tourne dans le navigateur** : pas de serveur, pas de compte, pas de cookie. La partie est enregistrée dans le navigateur du joueur, qui peut aussi la mettre dans un fichier. Une mesure d'audience anonyme (GoatCounter) compte les visites et les étapes des chapitres ; le joueur peut la couper.
- **Chaque consigne reprend une page officielle**, et la cite. La commune, ses habitants et ses crises sont fictifs.
- **Le jeu vise le RGAA** : tout se fait au clavier, et la carte a son équivalent en texte. Aucun audit n'a encore été fait.
- **Aucune dépendance à l'exécution** : TypeScript, Canvas 2D, SVG et Web Audio.

## Lancer le jeu

Il faut Node.js 22.12 ou plus récent (version paire ; développé avec la version 24).

```sh
npm install
npm run dev        # le site sur http://localhost:5173, le jeu sur /jouer/
npm test           # tests unitaires
npm run typecheck  # vérification des types seule
npm run build      # vérification des types, puis site statique dans dist/
npm run preview    # sert dist/ pour le vérifier
npm run liens      # vérifie que les pages officielles citées répondent toujours
npm run portraits  # refait les portraits à partir de illustrations/
npm run captures   # refait les vues du jeu de la page d'accueil (-- presse : celles du kit presse)
npm run video      # refait la bande-annonce (-- reseaux : celle des réseaux)
```

## Contribuer

- Un problème, une idée : une [issue](https://github.com/sebprunier/valdalea/issues), ou un courriel à `contact@valdalea.fr`.
- L'aide est la bienvenue sur l'accessibilité : un audit RGAA et des essais aux lecteurs d'écran (#3).
- Ce qui est prévu : les [jalons](https://github.com/sebprunier/valdalea/milestones) du dépôt.
- Les règles de travail (branches, commits, essais, sources) sont dans [CLAUDE.md](CLAUDE.md).

## Documentation

| Fichier | Ce qu'il explique |
|---|---|
| [docs/jeu.md](docs/jeu.md) | Le jeu en détail : le prologue, les chapitres, le téléphone, le DICRIM, le son, les personnages. |
| [docs/contenus-et-sources.md](docs/contenus-et-sources.md) | D'où viennent les consignes, où sont les contenus, comment modifier une consigne. |
| [docs/code.md](docs/code.md) | L'organisation du code, les erreurs, la partie dans un fichier. |
| [docs/site.md](docs/site.md) | La page d'accueil, les pages hors du jeu, l'en-tête et le pied de page, les aperçus de partage, la mesure d'audience. |
| [docs/versions.md](docs/versions.md) | Les numéros de version, le journal des nouveautés, et comment publier une version. |
| [docs/bande-annonce.md](docs/bande-annonce.md) | La bande-annonce, filmée par le jeu lui-même. |
| [docs/accessibilite.md](docs/accessibilite.md) | Les règles suivies, et les vérifications faites. |

## Licence

- Code : [MIT](LICENSE).
- Contenus (textes du jeu, illustrations, documentation) : [CC BY-SA 4.0](LICENSE-CONTENUS.md). Les illustrations ont été générées par intelligence artificielle (ChatGPT, d'OpenAI).
