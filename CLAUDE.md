# Travailler sur Val-d'Aléa

Les règles de travail du projet, pour Claude Code comme pour qui contribue. Le README présente le jeu ; `docs/` en décrit le détail, le code et les procédures. Ce fichier ne les répète pas, il y renvoie.

## Écrire

- **En français** : commentaires, documentation, messages de commit, issues, et tout ce que lit le joueur. Les identifiants du code restent en anglais (`paintLegendSample`, `ChapterContent`) ; ceux des contenus sont en français (`inondation`, `camping`).
- **Les commentaires disent pourquoi**, en phrases entières ; les exports ont le leur. On ne commente pas ce que le code dit déjà.
- **Les textes du joueur** s'écrivent avec des espaces ordinaires : les insécables sont posées à l'affichage (`docs/contenus-et-sources.md`).
- **Les commits** : un titre « Sujet : ce qui change », suivi du numéro de l'issue s'il y en a une, par exemple `Légende : le camping et la place ou cour retrouvent leur image (#31)`. Le corps dit pourquoi. La fusion reprend le titre du sujet.
- **Les branches** : un nom court, en français, en minuscules avec des tirets (`legende-camping`, `kit-presse`).

## Le cycle d'un sujet

1. **Une branche par sujet**, et une issue pour tout ce qui dépasse la retouche.
2. **Vérifier avant de pousser** : `npm run typecheck`, `npm test`, `npm run build`, puis essayer dans un navigateur (voir plus bas).
3. **Committer et pousser la branche, puis attendre.** L'auteur joue la branche lui-même et donne le feu vert (« on fusionne »). Ne jamais fusionner dans `main` de sa propre initiative.
4. **Au feu vert** : `git merge --no-ff`, vérifier de nouveau sur `main`, pousser, puis s'assurer que le job « Tests et construction » du workflow « Publier le jeu » réussit. Mettre ensuite l'issue à jour ou la fermer.
5. **Publier, c'est poser une étiquette de version**, et seulement à la demande explicite de l'auteur. La procédure est dans `docs/versions.md` ; après la publication, vérifier la publication GitHub et le site en ligne.
6. **Ne jamais réécrire l'historique de `main`** : pour retirer quelque chose, `git revert`.

Dans la même branche, ce que le joueur verra prend sa ligne dans le journal des nouveautés (`docs/versions.md`).

## Issues

- Chaque issue reçoit un jalon, celui de la version visée, ou aucun si elle est mise de côté.
- Les étiquettes en usage : `enhancement`, `bug`, `accessibility`, `documentation`, `help wanted`.
- Le dépôt est public : aucune personne privée n'est nommée dans une issue ou un commit (« un testeur », « une joueuse »).

## Essayer dans un navigateur

- **Ne jamais tester sur `http://localhost:5173`.** La partie est enregistrée dans le stockage du navigateur, propre à chaque adresse, et l'auteur joue sur celle-ci : une partie d'essai écraserait la sienne. Utiliser `http://[::1]:5173` (le serveur de développement y répond aussi), ou `npx vite preview --host ::1 --port 4174 --strictPort` pour la version construite. Chacune a son propre stockage.
- **Pour un long parcours scripté**, utiliser la version construite : le serveur de développement recharge la page à chaque modification. Piloter Chrome sans fenêtre avec `scripts/chrome.mjs`, avec quelques précautions :
  - garder un seul onglet, au premier plan (`Page.bringToFront`), sinon la boucle du jeu s'arrête ;
  - fixer la taille de la fenêtre (`Browser.setWindowBounds`) ;
  - vider le stockage avec `Page.addScriptToEvaluateOnNewDocument`, car le jeu réenregistre la partie quand la page se ferme.

## Ce qui doit rester vrai

- **Les consignes** : rien n'est inventé, tout vient d'une page officielle citée. Pour en modifier une, suivre `docs/contenus-et-sources.md`.
- **L'accessibilité** : chaque changement garde les règles de `docs/accessibilite.md`. Les principales : le clavier et le focus visible, rien par la couleur seule, rien de chronométré, les animations réduites respectées, un équivalent en texte à la carte.
- **Les pages du site** : un nouveau service tiers ou un nouvel événement compté se reporte dans les pages qui en parlent (`docs/site.md`, « Pages hors du jeu »).
- **La documentation** : `docs/` décrit le jeu tel qu'il est. Ce qui change dans le jeu y change aussi, dans la même branche.

## Décisions déjà prises

Ne pas les reproposer sans élément nouveau :

- **Rien côté serveur** : ni compte, ni cookie, ni dépendance à l'exécution (README, « Principes »).
- **Pas d'imitation de l'État** : ni sa charte (Marianne, DSFR), ni ses vrais signaux d'alerte.
- **Une fausse 3D en SVG pour les vues rapprochées, pas de vraie 3D** : une scène 3D ne se lit ni au clavier ni au lecteur d'écran.
- **Pas d'en-têtes CSP.**
- **La radio du kit d'urgence est mise de côté** (#2).
- **Pas de découverte guidée en plusieurs étapes** : une seule consigne pour se déplacer, le reste se découvre en jouant (#30).
- **Le guide du testeur n'est publié que pendant une préversion.**
