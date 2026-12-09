# Contenus et sources

Toute consigne de sécurité affichée dans le jeu reprend une page officielle, relue à la source, et la cite. Les personnages, les dates, le déroulé de la crue et celui du feu sont de la fiction.

## Les sources

`src/content/sources.json` liste les pages officielles citées, avec leur adresse et la date de leur dernière relecture. Elles viennent du ministère de l'Intérieur (Sécurité civile, Ma Sécurité, FR-Alert), du ministère de la Transition écologique, de Géorisques, de Vigicrues, de Météo-France et de la plateforme nationale des repères de crues. Une page qui refuse les lectures automatiques porte la mention `manuel` : elle se relit à la main, dans un navigateur.

Chaque lundi, une vérification automatique (`.github/workflows/sources.yml`, lançable aussi à la main depuis l'onglet Actions) s'assure que ces pages répondent toujours. Une page disparue (404, 410) ouvre une issue, avec les fichiers qui la citent, ou complète celle qui est déjà ouverte ; une page qui ne répond pas pour l'instant n'est que notée dans le résumé de l'exécution. Depuis les machines de GitHub, certains sites ne répondent jamais : `ecologie.gouv.fr` et `vigicrues.gouv.fr` (qui semblent filtrer les centres de données), et `fr-alert.gouv.fr` (dont la chaîne de certificats est incomplète, ce que les navigateurs compensent). Leurs pages restent donc à vérifier depuis un poste, avec `npm run liens`, avant chaque version : il signale aussi les pages qui refusent les lectures automatiques, à relire à la main, et `npm run liens -- --rapport f.md` écrit en plus un compte rendu. GitHub suspend les tâches planifiées d'un dépôt resté soixante jours sans activité : il suffit alors de les réactiver.

Pour modifier une consigne : relire la page officielle, corriger le texte, mettre à jour la date `consulte` de la source. Les tests refusent une consigne sans source.

## Ce qui est fiction

Le temps qu'il fait, l'état de la rivière et les moments de récit entre les phases sont de la fiction : ils ne portent aucune consigne. Les signaux d'alerte que le jeu fait entendre sont inventés : ils ne reproduisent ni le vrai signal de FR-Alert, ni la sirène du signal national d'alerte, pour ne pas pouvoir être pris pour eux hors du jeu. Le vrai signal est décrit en toutes lettres, d'après sa source. Le produit en cause dans l'accident industriel, la forme et la vitesse du nuage sont de la fiction.

## Où sont les contenus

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
- `src/content/personnages.ts` : les personnages, leur portrait (et, pour ceux qu'on retrouve dans la crise, leur portrait inquiet) et les lieux où on les rencontre (aucune consigne). Qui parle dans une question, une décision de crise ou un enjeu du bilan se déclare dans le contenu du chapitre (`speaker`, `character`). Les portraits sont dans `src/assets/portraits/` : des WebP de 192 pixels de côté, recadrés par `npm run portraits` (il faut cwebp) à partir des originaux du dossier `illustrations/`, générés par intelligence artificielle avec ChatGPT d'après une planche de référence commune (voir `illustrations/README.md`).
- `src/content/credits.ts` : l'auteur et son site, le dépôt et les licences, tels que « À propos » les affiche, et les pages du site avec leurs adresses.
- `src/content/nouveautes.json` : le journal des nouveautés, version par version (voir [versions.md](versions.md)).

Un chapitre est un contenu, pas du code : ses gestes, ses horaires, son récit d'ouverture, son indicateur de danger (`ChapterContent`, dans `src/content/model.ts`), et le script de sa crise (`CrisisScript`) : le récit et les messages qui l'annoncent, les situations à trancher, le niveau du danger montré sur la carte à chaque moment (la hauteur de la crue, l'avancée du feu, l'étendue du nuage), les enjeux et les badges du bilan. Les règles et l'interface sont les mêmes pour tous.

## Typographie

Les textes s'écrivent avec des espaces ordinaires. Les espaces insécables de la typographie française (dans les guillemets, devant `:`, `;`, `?` et `!`) sont posées à l'affichage par `src/ui/typo.ts` : dans le jeu, par les outils qui écrivent dans la page (`h` et `setText`, dans `src/ui/dom.ts`) ; dans les pages hors du jeu, à la construction du site (`vite.config.ts`). Un guillemet ou un signe ne reste donc jamais seul en bout de ligne.
