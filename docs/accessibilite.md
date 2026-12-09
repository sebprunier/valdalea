# Accessibilité

Le jeu vise les critères du RGAA :

- l'interface est en HTML sémantique, les fenêtres utilisent l'élément natif `<dialog>` ;
- tout se fait au clavier, et le focus reste visible ; sur un écran tactile, on touche la carte, et une manette de déplacement peut s'y ajouter, dans les réglages ;
- la carte et les illustrations ne sont pas indispensables : la liste des lieux, le carnet de mission et la liste des gestes en sont l'alternative, et chaque carte de risque est décrite en toutes lettres ;
- on ne quitte pas le jeu par mégarde : un « retour » du navigateur ouvre une confirmation du jeu ; fermer l'onglet, recharger la page ou partir vers un autre site déclenche celle du navigateur (sa fenêtre et son texte, qu'une page ne peut pas choisir) ;
- rien n'est chronométré, et le récit n'avance jamais seul : chaque étape attend le joueur ;
- la pluie et la lumière du soir sont un décor : le temps qu'il fait est aussi écrit dans la barre d'état ;
- aucune information ne repose sur la couleur seule (niveaux de vigilance, zones des cartes, états des gestes, résultats du bilan) ;
- les animations se désactivent, et suivent par défaut le réglage du système : la pluie reste alors visible, mais immobile ;
- le son est un décor : tout ce qu'il dit est aussi écrit à l'écran. Il ne démarre qu'après le premier geste du joueur, se choisit dès l'écran de départ du jeu, se coupe d'un bouton toujours visible, et son volume se règle au clavier comme au doigt ;
- les fenêtres du récit et de la crise, qui attendent la réponse du joueur, ne se ferment pas par Échap. Si le navigateur les ferme quand même (Chrome le fait au second appui, pour qu'aucune page ne retienne le visiteur), elles se rouvrent aussitôt, le focus sur leur titre : la partie ne reste jamais suspendue à un bouton disparu (`src/ui/dialog.ts`) ;
- les raccourcis d'une seule touche (T, M, H, G, L) n'agissent que lorsque la carte a le focus, comme le demande le critère des raccourcis clavier ;
- quand plusieurs boutons disent la même chose (« Commencer », « S'y rendre », « Afficher cette carte sur le plan du jeu »), leur nom lu dit aussi à quoi chacun s'applique, sans changer ce qui s'affiche (`unseen`, dans `src/ui/dom.ts`).

## Vérifications faites (passage du 3 décembre 2026, #3)

Faites dans Chrome, sans interface, en pilotant le jeu par de vraies frappes : elles ne valent pas audit, et les lecteurs d'écran restent à essayer.

- **Au clavier, de bout en bout** : une partie entière, sans souris (plus de 600 actions) : le prologue avec la découverte guidée, puis les trois chapitres, du choix au bilan, par le carnet de mission, la liste des lieux et les fiches ; le DICRIM et la brochure de l'usine (sommaire, renvois, sources) ; le téléphone, l'aide, la légende. À chaque Tab : où est le focus, s'il se voit, s'il est à l'écran, s'il reste dans la fenêtre ouverte. Aucun écart relevé, une fois corrigé ce qui suit. Les pages du site aussi.
- **Contrastes** : relevé automatique de tous les textes (et des bordures de commandes) sur les quatre pages du site et une quarantaine d'écrans du jeu, sous les ciels de chaque chapitre : aucun texte sous le seuil. Sur la carte, dessinée, les noms des lieux restent lisibles sous tous les ciels ; les noms de rues pâlissent sous la nuit pluvieuse (3,5:1) et sous la fumée (4,2:1), le voile du ciel couvrant la carte ; la liste des lieux en donne l'équivalent.
- **Zoom à 200 % et 320 pixels de large** : rien ne déborde ni n'est coupé, sur le site comme dans le jeu. Avec le texte seul agrandi à 200 %, le conseil de la barre de mission s'arrête après deux lignes ; le carnet (touche M) le donne en entier.
- **Animations réduites** : la pluie est figée (deux images de suite identiques), aucune animation ni transition, la crue et la caméra sans glissement ; la bande-annonce de la page d'accueil ne démarre pas d'elle-même.
- **Son** : chaque coup de cloche double un message écrit, l'alerte et la sirène sont racontées dans le récit.

Aucun audit de conformité n'a encore été réalisé : la déclaration d'accessibilité (`accessibilite/`) dit donc « non conforme », comme le demande le RGAA, et sera mise à jour avec les résultats de l'audit (#3). Toute aide est la bienvenue.
