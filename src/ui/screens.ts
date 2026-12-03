import { CHAPTERS, LATER } from '../content/chapitres';
import { CREDITS } from '../content/credits';
import { CURRENT_VERSION, currentRelease } from '../content/nouveautes';
import { contactLink } from './avis';
import { UNITS_PER_METER } from '../game/constants';
import { createDialog, type DialogHandle } from './dialog';
import { h, isTouchScreen, newTabLink, setText } from './dom';
import { filePicker, type LoadOutcome } from './gameFile';

/** Écrans simples : accueil et aide. La liste des lieux est une application du téléphone. */

export function keys(...labels: string[]): HTMLElement {
  const group = h('span', { class: 'keys' });
  labels.forEach((label, index) => {
    if (index > 0) group.append(' ');
    group.append(h('kbd', null, label));
  });
  return group;
}

/** Les quatre flèches : les glyphes sont décoratifs, un texte les remplace pour les lecteurs d'écran. */
export function arrowKeys(): HTMLElement {
  const glyphs = keys('←', '↑', '↓', '→');
  glyphs.setAttribute('aria-hidden', 'true');
  return h('span', null, glyphs, h('span', { class: 'sr-only' }, 'les flèches du clavier'));
}

function controlsList(): HTMLElement {
  const row = (action: string, ...how: Array<Node | string>): HTMLElement[] => [h('dt', null, action), h('dd', null, ...how)];
  if (isTouchScreen()) {
    return h(
      'dl',
      { class: 'controls' },
      ...row('Se déplacer', 'touchez un point de la carte : le personnage s’y rend par les rues ; gardez le doigt appuyé et glissez pour le diriger'),
      ...row('Courir', 'vers un point éloigné, le personnage court de lui-même'),
      ...row('Ouvrir un lieu', 'touchez son repère sur la carte, ou le bouton à son nom qui apparaît en bas de la carte quand vous êtes devant'),
      ...row('Manette de déplacement', 'à afficher dans le téléphone, Paramètres puis Réglages, si vous préférez diriger le personnage du pouce'),
      ...row('Zoomer, dézoomer', 'écartez ou pincez deux doigts, ou utilisez les boutons en bas à droite de la carte'),
      ...row('Carnet de mission, téléphone, aide', 'les boutons en haut de l’écran'),
      ...row('Légende de la carte', 'le bouton en bas à gauche de la carte'),
    );
  }
  return h(
    'dl',
    { class: 'controls' },
    ...row('Se déplacer', arrowKeys(), ' ou ', keys('Z', 'Q', 'S', 'D'), ', ou désignez un point de la carte (clic ou doigt)'),
    ...row('Courir', 'maintenir ', keys('Maj'), ' ; vers un point éloigné, le personnage court de lui-même'),
    ...row('Ouvrir un lieu', keys('Entrée'), ' ou ', keys('E')),
    ...row('Zoomer, dézoomer', keys('+'), ' et ', keys('-'), ', la molette, ou les boutons en bas de la carte'),
    ...row('Légende de la carte', keys('G')),
    ...row('Carnet de mission', keys('M')),
    ...row('Téléphone', keys('T')),
    ...row('Liste des lieux, dans le téléphone', keys('L')),
    ...row('Aide', keys('H')),
    ...row('Fermer une fenêtre', keys('Échap')),
  );
}

const WITHOUT_MAP =
  "Vous pouvez jouer sans la carte : dans le téléphone, l'application Plan donne la liste de tous les lieux de la commune (touche L), au clavier comme avec un lecteur d'écran.";

// ------------------------------------------------------------------ Accueil

export interface StartOptions {
  hasSave: boolean;
  /** Faux si le navigateur empêche d'enregistrer la partie. */
  persistent: boolean;
  /** Réglage du son, proposé avant de commencer : rien ne se fait entendre sans que le joueur l'ait vu. */
  sound: { isOn(): boolean; set(on: boolean): void };
  onContinue(): void;
  onNewGame(): void;
  /** Le joueur a choisi le fichier d'une partie à reprendre : sur un autre appareil, ou après que le navigateur a effacé la sienne. */
  onLoadFile(file: File): Promise<LoadOutcome>;
}

export function createStartDialog(options: StartOptions): DialogHandle {
  const dialog = createDialog({ id: 'accueil', title: "Val-d'Aléa", className: 'dialog--start', closable: false });

  const actions = h('div', { class: 'dialog__actions dialog__actions--start' });
  if (options.hasSave) {
    const resume = h('button', { type: 'button', class: 'button button--primary' }, 'Continuer la partie');
    const restart = h('button', { type: 'button', class: 'button' }, 'Nouvelle partie');
    resume.addEventListener('click', options.onContinue);
    restart.addEventListener('click', options.onNewGame);
    actions.append(resume, restart);
  } else {
    const begin = h('button', { type: 'button', class: 'button button--primary' }, 'Commencer');
    begin.addEventListener('click', options.onNewGame);
    actions.append(begin);
  }

  // Reprendre une partie mise dans un fichier : une action discrète, sous les boutons. Un refus est dit ici même.
  const fileStatus = h('p', { class: 'file-status', role: 'status' });
  const [loadFile, loadInput] = filePicker('Reprendre une partie depuis un fichier', 'link-button', async (file) => {
    fileStatus.textContent = '';
    const outcome = await options.onLoadFile(file);
    if (!outcome.done && outcome.problem) setText(fileStatus, outcome.problem);
  });

  const sound = h('input', { type: 'checkbox', id: 'accueil-son' });
  sound.checked = options.sound.isOn();
  sound.addEventListener('change', () => options.sound.set(sound.checked));
  const soundField = h(
    'div',
    { class: 'field' },
    sound,
    h('label', { for: 'accueil-son' }, 'Jouer avec le son'),
    h('p', { class: 'fine-print' }, "Une ambiance (pluie, rivière, forêt…) et quelques signaux. Le bouton en haut à droite de l'écran coupe le son à tout moment ; son volume se règle dans le téléphone."),
  );

  dialog.body.append(
    h('p', { class: 'dialog__kicker' }, 'Un jeu pour se préparer aux risques majeurs'),
    h(
      'p',
      { class: 'lead' },
      "Une rivière, une falaise, une forêt, une usine : Val-d'Aléa est une commune comme beaucoup d'autres, exposée à des risques avec lesquels il faut apprendre à vivre.",
    ),
    h(
      'p',
      null,
      "Vous venez de rejoindre sa réserve communale de sécurité civile. Le maire vous attend : il vous remettra le DICRIM de la commune, puis vous choisirez vos missions, saison après saison.",
    ),
    ...betaNote(),
    actions,
    h('p', { class: 'start__file' }, loadFile, loadInput),
    fileStatus,
    soundField,
    h('h3', null, 'Commandes'),
    controlsList(),
    h('p', null, WITHOUT_MAP),
    h(
      'p',
      { class: 'fine-print' },
      'Un jeu libre de ',
      newTabLink(CREDITS.author, CREDITS.authorUrl),
      ' : crédits et code source dans le téléphone, Paramètres puis « À propos ». ',
      "Jeu indépendant, sans lien avec les services de l'État. Aucune donnée personnelle n'est collectée : le jeu compte seulement, de façon anonyme, les visites et les chapitres joués (désactivable dans les réglages). ",
      options.persistent
        ? 'La partie est enregistrée uniquement dans votre navigateur.'
        : "Votre navigateur bloque l'enregistrement local : la partie ne sera pas conservée après la fermeture de la page.",
    ),
    // Les pages hors du jeu, dès l'accueil : la mention d'accessibilité y est attendue.
    h(
      'p',
      { class: 'fine-print start__links' },
      newTabLink(CREDITS.pages.home.label, CREDITS.pages.home.url),
      ' · ',
      newTabLink(CREDITS.pages.legal.label, CREDITS.pages.legal.url),
      ' · ',
      newTabLink(CREDITS.pages.accessibility.label, CREDITS.pages.accessibility.url),
    ),
  );
  return dialog;
}

/**
 * Pendant une préversion, l'accueil dit ce qu'on joue : une version de test, ses chapitres jouables et ceux qui viendront,
 * l'adresse où écrire, et le guide du testeur. Tout vient des contenus : la note suit les versions d'elle-même.
 * Une version publiée (sans tiret : « 1.0.0 ») n'en a plus.
 */
function betaNote(): HTMLElement[] {
  if (!CURRENT_VERSION.includes('-')) return [];
  const name = currentRelease()?.nom ?? `Version ${CURRENT_VERSION}`;
  // Les titres entre guillemets : « La crue de la Follette » garde sa majuscule au milieu de la phrase.
  const playable = CHAPTERS.filter((chapter) => chapter.playable).map((chapter) => `« ${chapter.title} »`);
  const count = ['aucun', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf'][playable.length] ?? String(playable.length);
  const list = (items: readonly string[]): string => (items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}` : (items[0] ?? ''));
  return [
    h(
      'div',
      { class: 'beta-note' },
      h('p', null, h('strong', null, `${name} : une version de test.`), ` Le prologue et ${count} chapitres se jouent de bout en bout : ${list(playable)}. Viendront ensuite : ${list(LATER.map((risk) => risk.toLowerCase()))}.`),
      h('p', null, 'Une remarque, un problème, une idée ? Écrivez à ', contactLink(), '. Le ', newTabLink(CREDITS.pages.guide.label.toLowerCase(), CREDITS.pages.guide.url), ' dit quoi essayer, et ce qu’il est utile de signaler.'),
    ),
  ];
}

// --------------------------------------------------------------------- Aide

export function createHelpDialog(deps: { replayGuide(): void }): DialogHandle {
  const dialog = createDialog({ id: 'aide', title: 'Aide' });
  const replay = h('button', { type: 'button', class: 'button' }, 'Revoir la découverte du jeu');
  replay.addEventListener('click', () => {
    dialog.close();
    deps.replayGuide();
  });
  dialog.body.append(
    h('h3', null, 'Commandes'),
    controlsList(),
    h('p', null, 'La découverte du jeu montre ces commandes une à une, sur la carte, au fil de la partie.'),
    h('p', null, replay),
    h('p', null, 'Les raccourcis clavier fonctionnent lorsque la carte a le focus : cliquez dessus, ou atteignez-la avec la touche Tabulation.'),
    h('h3', null, 'Jouer sans la carte'),
    h('p', null, WITHOUT_MAP),
    h('h3', null, 'Le temps du jeu'),
    h(
      'p',
      null,
      "Rien n'est chronométré. L'heure affichée en haut de l'écran est celle du jeu : elle n'avance que lorsque vous accomplissez un geste ou que vous vous déplacez. Un geste « de 30 minutes » se fait d'un coup et retire 30 minutes à votre journée. Prenez tout le temps de lire.",
    ),
    h('h3', null, 'Les chapitres'),
    h(
      'p',
      null,
      "La partie commence par un prologue : rencontrer le maire, lire le DICRIM. Ensuite, l'application Chapitres du téléphone propose les chapitres, un par risque majeur. Vous les jouez dans l'ordre que vous voulez ; un chapitre est conseillé pour commencer, aucun n'est imposé. Le chapitre en cours est rappelé en haut de l'écran.",
    ),
    h('h3', null, 'Savoir quoi faire'),
    h(
      'p',
      null,
      "Le bandeau « Mission », sous la barre du haut, dit toujours quoi faire ensuite. Il ouvre le carnet de mission (touche M), qui liste les gestes de la journée et vous y conduit. Sur la carte, des flèches orange pointent vers les lieux où il reste quelque chose à faire.",
    ),
    h('h3', null, 'Le temps qu’il fait, la vigilance, le téléphone'),
    h(
      'p',
      null,
      "Le téléphone est la télécommande du jeu, en six applications : Chapitres (avec le bilan de chacun, et vos badges), Plan (la carte, les cartes de risque, et la liste des lieux, où l'on se rend d'un geste), Météo (le temps, les prévisions, la vigilance et ses bulletins), Messages (la mairie, et les alertes comme FR-Alert), Documents (le DICRIM, ceux que vous recevrez, et le lexique) et Paramètres (réglages, nouveautés, votre avis, à propos). En haut de l'écran, deux boutons donnent le temps qu'il fait et le niveau de danger ; ils ouvrent l'application qui en parle. Une pastille orange sur le téléphone signale qu'une nouveauté vous y attend : un message, une alerte, un bulletin de vigilance, un document, un bilan, un badge, une nouvelle version du jeu. Dans l'application, ce qui vient d'arriver est marqué « nouveau ».",
    ),
    h('h3', null, 'Recommencer'),
    h(
      'p',
      null,
      "Dans le téléphone : l'application Chapitres permet de rejouer un chapitre ou d'en changer ; dans Paramètres puis Réglages, « Rejouer le chapitre » reprend le chapitre en cours à son début en gardant vos badges, « Tout recommencer » efface la partie, prologue compris.",
    ),
    h('h3', null, 'Donner votre avis'),
    h(
      'p',
      null,
      'Une remarque, un problème, une idée ? Écrivez à l’auteur du jeu, à ',
      contactLink(),
      ' : l’adresse est aussi dans le téléphone (Paramètres, puis « Donner mon avis »), à la fin de chaque bilan, et dans « À propos ». Le message part de votre messagerie ; le jeu, lui, n’envoie rien.',
    ),
    h('h3', null, 'Le son'),
    h(
      'p',
      null,
      "Le jeu fait entendre une ambiance, selon le temps qu'il fait et l'endroit où vous êtes (la pluie, la rivière, la forêt, l'usine), et quelques signaux : le téléphone qui vibre, l'alerte, une cloche quand le temps presse. Tout ce que dit le son est aussi écrit à l'écran. L'ambiance reste un fond : elle s'efface pendant que vous lisez, et quand elle ne change pas. Le bouton en haut à droite coupe le son à tout moment ; ce réglage se retrouve dans le téléphone (Paramètres, puis Réglages), avec le volume. Le signal d'alerte du jeu est inventé : ce n'est pas le vrai signal de FR-Alert.",
    ),
    h('h3', null, 'Quitter le jeu'),
    h(
      'p',
      null,
      "La partie s'enregistre toute seule : vous pouvez fermer la page et revenir plus tard. Si vous faites « retour » dans le navigateur, le jeu vous demande confirmation avant de vous laisser partir.",
    ),
    h('h3', null, 'Garder votre partie dans un fichier'),
    h(
      'p',
      null,
      "La partie n'existe que dans ce navigateur : il peut l'effacer, et elle ne suit pas d'un appareil à l'autre. Pour la mettre à l'abri ou changer d'appareil : dans le téléphone, Paramètres puis Réglages, «\u00a0Enregistrer dans un fichier\u00a0». Le fichier ne contient que l'état de la partie (les lieux visités, les gestes accomplis, vos badges, vos réglages) : aucune donnée personnelle. Il se reprend au même endroit, avec «\u00a0Reprendre depuis un fichier\u00a0», ou sur l'écran d'accueil du jeu. La partie reprise remplace celle du navigateur ; les réglages (animations, son, zoom, manette) restent ceux de cet appareil.",
    ),
    h('h3', null, 'Les repères sur la carte'),
    h(
      'p',
      null,
      'Chaque lieu est signalé par une pastille. Approchez-vous : son nom apparaît en bas de l’écran, et vous pouvez l’ouvrir. Un chiffre orange indique le nombre de gestes possibles sur place ; une coche marque les lieux déjà visités. Le bouton « Légende », en bas à gauche de la carte, explique les couleurs et les motifs du plan.',
    ),
  );
  return dialog;
}

// --------------------------------------------------------- Liste des lieux

export function formatDistance(units: number): string {
  const meters = units / UNITS_PER_METER;
  if (meters < 15) return 'vous y êtes';
  if (meters < 1000) return `à ${Math.round(meters / 10) * 10} m`;
  return `à ${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

/** Ce que la liste affiche de chaque lieu, en plus de son nom. */
export interface PlaceInfo {
  /** Nombre de gestes possibles sur place. */
  pending: number;
  /** Dans une zone de risque ? `null` tant que le DICRIM n'a pas été consulté. */
  exposed: boolean | null;
}
