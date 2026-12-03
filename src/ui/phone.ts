import { CHAPTERS, findChapter, type BadgeInfo, type ChapterInfo } from '../content/chapitres';
import { CREDITS } from '../content/credits';
import { CURRENT_VERSION, currentRelease, formatReleaseDate, PRERELEASE, RELEASES } from '../content/nouveautes';
import { VIGILANCE_SCALE } from '../content/inondation';
import { LEXICON } from '../content/lexique';
import type { DocumentInfo } from '../content/documents';
import { SOURCES, type Bulletin, type VigilanceLevel } from '../content/model';
import { PLACE_TEXTS } from '../content/places';
import type { Assessment } from '../core/chapter';
import { distance, type Vec } from '../core/geometry';
import { FRESH_KINDS, freshOf, NEWS_IDS, VOLUME_STEP, type FreshKind, type GameState, type NewsId } from '../core/state';
import { RISK_NAMES } from '../render/riskmap';
import { RISK_IDS, type Commune, type Place, type RiskId } from '../world/model';
import { contactLink, feedbackBox } from './avis';
import { createChaptersView } from './chapters';
import { createDialog } from './dialog';
import { legendContent } from './legend';
import { badgeList, bilanContent, bulletinContent, lexiconEntry, sourceList } from './documents';
import { h, icon, isTouchScreen, newTabLink, setText, type IconName } from './dom';
import { filePicker, type LoadOutcome } from './gameFile';
import { formatDistance, type PlaceInfo } from './screens';

/**
 * Le téléphone du joueur : c'est la télécommande du jeu, en six applications. Chapitres (leurs bilans, les
 * badges), Plan (la carte, les cartes de risque, la liste des lieux), Météo (le temps, les prévisions, la
 * vigilance), Messages (la mairie, FR-Alert, l'usine), Documents (le DICRIM, les livrets, les fiches officielles,
 * le lexique), Paramètres (réglages, nouveautés, avis, à propos). Une pastille signale les applications où quelque
 * chose de nouveau attend d'être regardé.
 */

/** Le temps qu'il fait et celui qui vient, tels que l'application Météo les présente. */
export interface WeatherNow {
  label: string;
  icon: IconName;
  /** L'état de la rivière. */
  river: string;
  /** Prévisions du chapitre en cours ; vide hors chapitre. */
  forecast: ReadonlyArray<{ when: string; icon: IconName; text: string }>;
  /** Indicateur de danger lié à la météo (la Météo des forêts) : son niveau du moment, et ce qu'il est d'après sa source. */
  hazard: { title: string; text: string; sources: readonly string[]; level: VigilanceLevel; indicator: string } | null;
}

export interface PhoneDeps {
  commune: Commune;
  /** Plan de la commune à petite échelle. */
  overview: HTMLCanvasElement;
  /** Dessine la zone de risque affichée, la crue et le feu par-dessus le plan (contexte en coordonnées monde). */
  paintWater(ctx: CanvasRenderingContext2D): void;
  getPlayer(): Vec;
  getSectorName(): string;
  getState(): GameState;
  getBulletins(): Bulletin[];
  /** Niveau de la vigilance crues ; `null` quand le chapitre en cours ne la concerne pas. */
  getVigilance(): VigilanceLevel | null;
  /** Pour un chapitre dont le danger s'annonce par une alerte, sans échelle de vigilance : où elle en est, et ce qu'est son signal. */
  getAlert(): { title: string; text: string; sources: readonly string[]; level: VigilanceLevel; indicator: string } | null;
  getWeather(): WeatherNow;
  /** Le bilan d'un chapitre mené au bout ; `null` s'il ne l'a pas été. */
  getAssessmentOf(chapterId: string): Assessment | null;
  /** Les badges d'un chapitre. */
  getBadgesOf(chapterId: string): readonly BadgeInfo[];
  /** Tous les badges du jeu, rangés par groupe : ceux de toute la partie, puis chapitre par chapitre. */
  getBadgeGroups(): ReadonlyArray<{ title: string; badges: readonly BadgeInfo[] }>;
  /** Ce que la liste des lieux affiche de chacun. */
  getPlaceInfo(place: Place): PlaceInfo;
  /** Emmène le joueur dans un lieu et l'ouvre. */
  travel(place: Place): void;
  /** Le joueur choisit de jouer ce chapitre. Renvoie vrai s'il a bien commencé. */
  startChapter(chapter: ChapterInfo): Promise<boolean>;
  /** Une nouveauté a été regardée : sa pastille disparaît. */
  clearNews(id: NewsId): void;
  isDicrimRead(): boolean;
  /** Les documents obtenus, dans l'ordre où les montrer, et le nombre de documents que compte le jeu. */
  getDocuments(): { owned: readonly DocumentInfo[]; total: number };
  /** Ouvre un livret (le DICRIM, la brochure de l'usine) par-dessus le téléphone. */
  openDocument(id: string): void;
  /** Affiche une carte de risque sur le plan du jeu, ou aucune. */
  setLayer(risk: RiskId | null): void;
  isReducedMotion(): boolean;
  setReducedMotion(reduced: boolean): void;
  /** La manette de déplacement, sur un écran tactile. */
  isStickShown(): boolean;
  setStick(shown: boolean): void;
  /** La mesure d'audience anonyme, et si le navigateur la refuse d'office. */
  isStatsOn(): boolean;
  setStats(on: boolean): void;
  statsRefusedByBrowser: boolean;
  isSoundOn(): boolean;
  setSound(on: boolean): void;
  /** Le volume du son, de `VOLUME_STEP` à 100. Le régler fait entendre le téléphone, au volume choisi. */
  volume(): number;
  setVolume(volume: number): void;
  /** Le joueur demande à rejouer le chapitre en cours ; renvoie vrai s'il a confirmé. */
  replayChapter(): Promise<boolean>;
  /** Le joueur demande à tout recommencer ; renvoie vrai si la partie a bien été remise à zéro. */
  restart(): Promise<boolean>;
  /** Enregistre la partie dans un fichier, que le navigateur télécharge ; renvoie le nom du fichier. */
  saveToFile(): string;
  /** Le joueur a choisi le fichier d'une partie à reprendre à la place de la sienne. */
  loadFromFile(file: File): Promise<LoadOutcome>;
}

/**
 * Où ouvrir le téléphone : une application, ou une page de l'une d'elles. `lieux` ouvre le Plan sur sa liste des
 * lieux (la touche L) : l'alternative à la carte, pour jouer au clavier ou au lecteur d'écran. `vigilance` ouvre la
 * Météo sur le danger du moment (vigilance crues, Météo des forêts) : c'est ce qu'ouvre l'indicateur de danger.
 */
export type PhoneView = 'accueil' | 'chapitres' | 'bilan' | 'plan' | 'lieux' | 'meteo' | 'vigilance' | 'messages' | 'documents' | 'parametres' | 'reglages' | 'nouveautes' | 'avis' | 'apropos';

export interface Phone {
  /** Ouvre le téléphone, sur l'écran des applications ou directement dans l'une d'elles. */
  open(returnFocus: HTMLElement | null, view?: PhoneView): void;
  /**
   * Un message, une alerte ou un bulletin de vigilance vient d'arriver : le téléphone s'ouvre dessus, dans les
   * Messages ou, pour la vigilance, dans la Météo. Rendu quand le joueur l'a refermé.
   */
  read(bulletin: Bulletin, returnFocus: HTMLElement | null): Promise<void>;
  /** Ouvre le téléphone sur le bilan d'un chapitre mené au bout. */
  openBilan(returnFocus: HTMLElement | null, chapterId: string): void;
  /** Referme le téléphone, s'il est ouvert. */
  close(): void;
}

/** Les pages du téléphone (`lieux` et `vigilance` n'en sont pas : ce sont le Plan et la Météo, ouverts plus bas). */
type View = Exclude<PhoneView, 'lieux' | 'vigilance'>;

const isNews = (view: string): view is NewsId => (NEWS_IDS as readonly string[]).includes(view);

/** Les six applications, et la nouveauté que signale la pastille de chacune. */
const APPS: Array<{ view: View; label: string; icon: IconName; news: NewsId | null }> = [
  { view: 'chapitres', label: 'Chapitres', icon: 'carnet', news: 'chapitres' },
  { view: 'plan', label: 'Plan', icon: 'carte', news: null },
  { view: 'meteo', label: 'Météo', icon: 'eclaircie', news: 'meteo' },
  { view: 'messages', label: 'Messages', icon: 'message', news: 'messages' },
  { view: 'documents', label: 'Documents', icon: 'document', news: 'documents' },
  { view: 'parametres', label: 'Paramètres', icon: 'reglages', news: 'nouveautes' },
];

/** Les pages de l'application Paramètres. */
const SETTINGS_PAGES: Array<{ view: View; label: string; icon: IconName; news: NewsId | null }> = [
  { view: 'reglages', label: 'Réglages', icon: 'reglages', news: null },
  { view: 'nouveautes', label: 'Nouveautés', icon: 'etoile', news: 'nouveautes' },
  { view: 'avis', label: 'Donner mon avis', icon: 'avis', news: null },
  { view: 'apropos', label: 'À propos', icon: 'info', news: null },
];

const TITLES: Record<View, string> = {
  accueil: 'Téléphone',
  chapitres: 'Chapitres',
  bilan: 'Bilan',
  plan: 'Plan de la commune',
  meteo: 'Météo et vigilance',
  messages: 'Messages',
  documents: 'Documents',
  parametres: 'Paramètres',
  reglages: 'Réglages',
  nouveautes: 'Nouveautés',
  avis: 'Donner mon avis',
  apropos: 'À propos',
};

export function createPhone(deps: PhoneDeps): Phone {
  const { commune } = deps;
  const dialog = createDialog({ id: 'telephone', title: TITLES.accueil, className: 'dialog--phone' });

  /** D'où l'on vient : le bilan d'un chapitre se referme sur les chapitres, une page des Paramètres sur leur menu, le reste sur les applications. */
  const parentOf = (view: View): View => (view === 'bilan' ? 'chapitres' : SETTINGS_PAGES.some((page) => page.view === view) ? 'parametres' : 'accueil');
  let shown: View = 'accueil';
  const backLabel = h('span', null, 'Applications');
  const back = h('button', { type: 'button', class: 'button button--small phone__back' }, icon('retour'), backLabel);
  back.addEventListener('click', () => show(parentOf(shown)));

  // ------------------------------------------------------------- Nouveautés
  /**
   * Ce qui était nouveau à l'ouverture de chaque application. La pastille s'efface dès que l'application est
   * ouverte ; la mention « nouveau », elle, reste tant que le téléphone n'est pas refermé : on a le temps de la lire.
   */
  const seenFresh: Record<FreshKind, Set<string>> = { badge: new Set(), bilan: new Set(), document: new Set() };
  /** La version en cours du jeu n'avait pas encore été vue quand la page Nouveautés s'est ouverte. */
  let freshRelease = false;
  dialog.onClose(() => {
    for (const ids of Object.values(seenFresh)) ids.clear();
    freshRelease = false;
  });
  const newTag = (): HTMLElement => h('span', { class: 'tag tag--new' }, 'nouveau');
  /** Un titre entre guillemets, qui ne se détachent pas de lui en fin de ligne. */
  const quoted = (title: string): string => `«\u00a0${title}\u00a0»`;

  /** Retient ce qui est nouveau dans une application, juste avant que son ouverture n'efface sa pastille. */
  function noteFresh(app: NewsId): void {
    const state = deps.getState();
    for (const kind of Object.keys(FRESH_KINDS) as FreshKind[]) {
      if (FRESH_KINDS[kind] === app) for (const id of freshOf(state, kind)) seenFresh[kind].add(id);
    }
    if (app === 'nouveautes' && state.news.includes('nouveautes')) freshRelease = true;
  }

  // ----------------------------------------------------------- Applications
  // La pastille est doublée d'un texte : « nouveau », lu par les lecteurs d'écran.
  const newsDot = (): HTMLElement => h('span', { class: 'app__news', hidden: true }, h('span', { class: 'sr-only' }, ' — nouveau'));
  const appDots = new Map<NewsId, HTMLElement>();
  const home = h(
    'ul',
    { class: 'apps' },
    ...APPS.map((app) => {
      const dot = app.news ? newsDot() : null;
      if (app.news && dot) appDots.set(app.news, dot);
      const button = h('button', { type: 'button', class: 'app' }, h('span', { class: 'app__icon' }, icon(app.icon)), app.label, dot);
      button.addEventListener('click', () => show(app.view));
      return h('li', null, button);
    }),
  );

  // -------------------------------------------------------------- Chapitres
  const badgeCount = (chapterId: string): { earned: number; total: number } => {
    const badges = deps.getBadgesOf(chapterId);
    const earned = deps.getState().badges;
    return { earned: badges.filter((badge) => earned.includes(badge.id)).length, total: badges.length };
  };
  const chapters = createChaptersView({
    getProgress: () => {
      const state = deps.getState();
      return { phase: state.chapter.phase, chapterId: state.chapterId, record: state.record };
    },
    getBadgeCount: badgeCount,
    getFresh: (chapterId) => ({
      bilan: seenFresh.bilan.has(chapterId),
      badges: deps.getBadgesOf(chapterId).filter((badge) => seenFresh.badge.has(badge.id)).length,
    }),
    hasBilan: (chapterId) => deps.getAssessmentOf(chapterId) !== null,
    openBilan: (chapter) => showBilan(chapter.id),
    start: (chapter) => deps.startChapter(chapter),
    leave: () => dialog.close(),
  });

  function renderHome(): void {
    const { news } = deps.getState();
    for (const [id, dot] of appDots) dot.hidden = !news.includes(id);
  }

  // ------------------------------------------------------------------- Plan
  // La carte de la commune, et sous elle la liste des lieux, où l'on se rend d'un geste : la liste est
  // l'alternative à la carte. Les numéros de la carte sont ceux de la liste.
  const mapCanvas = h('canvas', { class: 'minimap', role: 'img' });
  const mapWhere = h('p', { class: 'phone__where' });
  // Couches de risque : une seule à la fois, comme sur les cartes officielles.
  const layerInputs = new Map<string, HTMLInputElement>();
  const layerChoice = (value: string, label: string): HTMLElement => {
    const id = `couche-${value}`;
    const input = h('input', { type: 'radio', name: 'couche', id, value });
    input.addEventListener('change', () => {
      deps.setLayer(value === 'aucune' ? null : (value as RiskId));
      renderMap();
    });
    layerInputs.set(value, input);
    return h('div', { class: 'check' }, input, h('label', { for: id }, label));
  };
  const mapZoneField = h(
    'fieldset',
    { class: 'choices' },
    h('legend', null, 'Carte de risque à afficher'),
    layerChoice('aucune', 'Aucune'),
    ...RISK_IDS.map((risk) => layerChoice(risk, RISK_NAMES[risk])),
  );
  // La légende se déplie ici même, sans quitter le téléphone ; elle se dessine la première fois qu'on l'ouvre.
  const legend = legendContent(
    { getLayer: () => (deps.getState().settings.hazardLayer as RiskId | null) ?? null, hideLayer: () => deps.setLayer(null) },
    { level: 'h4', changeHint: 'Vous pouvez en changer juste au-dessus.', afterHide: () => renderMap() },
  );
  const legendDetails = h('details', { class: 'legend-details' }, h('summary', null, 'Légende de la carte'), legend.element);
  legendDetails.addEventListener('toggle', () => {
    if (legendDetails.open) legend.render();
  });
  // La liste des lieux : la touche L y mène directement, le focus sur son titre.
  const placesHeading = h('h3', { tabindex: '-1' }, 'Lieux');
  const placesView = h('div', { class: 'stack' });
  const mapView = h(
    'div',
    { class: 'stack' },
    mapWhere,
    mapCanvas,
    h('p', { class: 'fine-print' }, 'Votre position est le point orange. Les numéros renvoient à la liste des lieux, plus bas.'),
    mapZoneField,
    legendDetails,
    placesHeading,
    placesView,
  );

  function renderMap(): void {
    const state = deps.getState();
    if (legendDetails.open) legend.render();
    const player = deps.getPlayer();
    mapZoneField.hidden = !deps.isDicrimRead();
    for (const [value, input] of layerInputs) input.checked = value === (state.settings.hazardLayer ?? 'aucune');
    setText(mapWhere, `Vous êtes ici : ${deps.getSectorName()}.`);
    mapCanvas.setAttribute(
      'aria-label',
      `Plan de ${commune.name}. Vous êtes dans le secteur ${deps.getSectorName()}. Les lieux du plan sont repris dans la liste des lieux qui suit.`,
    );
    renderPlaces();

    const cssWidth = mapCanvas.clientWidth || 300;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    mapCanvas.width = Math.round(cssWidth * pixelRatio);
    mapCanvas.height = Math.round((cssWidth * pixelRatio * commune.height) / commune.width);
    const ctx = mapCanvas.getContext('2d')!;
    const k = mapCanvas.width / commune.width;
    ctx.drawImage(deps.overview, 0, 0, mapCanvas.width, mapCanvas.height);
    ctx.save();
    ctx.scale(k, k);
    deps.paintWater(ctx);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${10 * pixelRatio}px system-ui, sans-serif`;
    commune.places.forEach((place, index) => {
      const x = place.pos.x * k;
      const y = place.pos.y * k;
      const visited = state.visited.includes(place.id);
      ctx.beginPath();
      ctx.arc(x, y, 8.5 * pixelRatio, 0, Math.PI * 2);
      // Visité : pastille pleine. À découvrir : pastille claire cerclée. Le numéro reste lisible dans les deux cas.
      ctx.fillStyle = visited ? '#1b2733' : '#ffffff';
      ctx.fill();
      ctx.lineWidth = 1.5 * pixelRatio;
      ctx.strokeStyle = visited ? '#ffffff' : '#1b2733';
      ctx.stroke();
      ctx.fillStyle = visited ? '#ffffff' : '#1b2733';
      ctx.fillText(String(index + 1), x, y + 0.5 * pixelRatio);
    });

    ctx.beginPath();
    ctx.arc(player.x * k, player.y * k, 6 * pixelRatio, 0, Math.PI * 2);
    ctx.fillStyle = '#ea6a22';
    ctx.fill();
    ctx.lineWidth = 2.5 * pixelRatio;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 1 * pixelRatio;
    ctx.strokeStyle = '#1b2733';
    ctx.beginPath();
    ctx.arc(player.x * k, player.y * k, 7.5 * pixelRatio, 0, Math.PI * 2);
    ctx.stroke();
  }

  // ------------------------------------------------------------------ Lieux
  // La liste de tous les lieux, groupés par secteur : c'est l'alternative à la carte.
  // Tout ce que la carte permet d'atteindre doit rester atteignable d'ici.
  function renderPlaces(): void {
    const { visited } = deps.getState();
    const player = deps.getPlayer();
    const groups = commune.sectors.flatMap((sector) => {
      const places = commune.places.filter((place) => place.sectorId === sector.id);
      if (places.length === 0) return [];
      const items = places.map((place) => {
        const seen = visited.includes(place.id);
        const { pending, exposed } = deps.getPlaceInfo(place);
        const button = h(
          'button',
          { type: 'button', class: 'place-row' },
          h(
            'span',
            { class: 'place-row__name' },
            // Le numéro du lieu sur la carte, juste au-dessus : un repère pour l'œil, que la liste n'a pas besoin de lire.
            h('span', { class: 'place-row__number', 'aria-hidden': 'true' }, String(commune.places.indexOf(place) + 1)),
            place.name,
            pending > 0 ? h('span', { class: 'tag tag--todo' }, pending > 1 ? `${pending} gestes possibles` : '1 geste possible') : null,
            exposed ? h('span', { class: 'tag tag--alert' }, 'en zone de risque') : null,
          ),
          h('span', { class: 'place-row__meta' }, formatDistance(distance(place.pos, player)), seen ? h('span', { class: 'tag' }, icon('coche'), 'déjà visité') : null),
        );
        button.addEventListener('click', () => {
          dialog.close();
          deps.travel(place);
        });
        return h('li', null, button, seen ? h('p', { class: 'place-row__about' }, PLACE_TEXTS[place.id]?.description ?? '') : null);
      });
      return [h('section', null, h('h3', null, sector.name), h('ul', { class: 'place-list' }, ...items))];
    });
    placesView.replaceChildren(
      h('p', null, `Choisissez un lieu pour vous y rendre : le trajet prend le même temps qu'à pied. ${visited.length} lieu${visited.length > 1 ? 'x' : ''} sur ${commune.places.length} déjà visité${visited.length > 1 ? 's' : ''}.`),
      h('div', { class: 'place-groups' }, ...groups),
    );
  }

  /** Pastille d'un niveau de danger : sa couleur est doublée par sa forme, et par le texte qui la suit. */
  const swatch = (level: VigilanceLevel): HTMLElement => h('span', { class: 'swatch', 'data-level': level, 'aria-hidden': 'true' });

  // ---------------------------------------------------- Messages et bulletins
  /** Le message, l'alerte ou le bulletin qui vient d'arriver, tant que le joueur est en train de le lire. */
  let reading: Bulletin | null = null;

  const bulletinCard = (bulletin: Bulletin): HTMLElement => h('article', { class: `bulletin bulletin--${bulletin.kind}` }, h('h4', null, bulletin.title), bulletinContent(bulletin));

  const ARRIVALS: Record<Bulletin['kind'], string> = { message: 'Nouveau message', alerte: 'Nouvelle alerte', vigilance: 'Nouveau bulletin de vigilance' };

  /** Ce qui vient d'arriver, seul à l'écran, avec de quoi dire qu'on l'a lu. */
  function arrival(bulletin: Bulletin): HTMLElement[] {
    const ok = h('button', { type: 'button', class: 'button button--primary' }, 'Compris');
    ok.addEventListener('click', () => dialog.close());
    return [h('p', { class: 'phone__arrival' }, ARRIVALS[bulletin.kind]), bulletinCard(bulletin), h('div', { class: 'dialog__actions' }, ok)];
  }

  // ------------------------------------------------------------------ Météo
  // Le temps qu'il fait et celui qui vient ; et les dangers qui se lisent avec la météo : la vigilance crues, avec
  // ses bulletins, et la Météo des forêts.
  const weatherView = h('div', { class: 'stack' });
  /** Le titre de la première partie « danger » de la Météo, tel que le dernier affichage l'a posé. */
  let dangerHeading: HTMLElement | null = null;

  /** La vigilance crues : le niveau du moment, les bulletins reçus, et l'échelle des quatre niveaux. */
  function vigilanceSection(vigilance: VigilanceLevel): HTMLElement[] {
    const current = VIGILANCE_SCALE.levels.find((level) => level.id === vigilance) ?? VIGILANCE_SCALE.levels[0];
    const bulletins = deps.getBulletins().filter((bulletin) => bulletin.kind === 'vigilance');
    return [
      h('h3', { tabindex: '-1', 'data-danger': '' }, 'Vigilance crues'),
      h('p', null, h('span', { class: 'level-name' }, swatch(current.id), current.name), ` — ${current.meaning}`),
      ...(bulletins.length > 0 ? [h('h4', null, 'Bulletins reçus'), ...bulletins.map(bulletinCard)] : []),
      h('details', null, h('summary', null, 'Les quatre niveaux de vigilance'), h('p', null, VIGILANCE_SCALE.intro), h(
        'ul',
        { class: 'scale' },
        ...VIGILANCE_SCALE.levels.map((level) =>
          h(
            'li',
            { class: 'scale__level' },
            h('p', { class: 'level-name' }, swatch(level.id), level.name, level.id === current.id ? h('span', { class: 'tag' }, 'niveau actuel') : null),
            h('p', null, level.meaning),
          ),
        ),
      ), sourceList(VIGILANCE_SCALE.sources)),
    ];
  }

  function renderWeather(): void {
    if (reading?.kind === 'vigilance') {
      weatherView.replaceChildren(...arrival(reading));
      return;
    }
    const weather = deps.getWeather();
    const vigilance = deps.getVigilance();
    weatherView.replaceChildren(
      h('p', { class: 'weather-now' }, h('span', { class: 'weather-now__icon' }, icon(weather.icon)), weather.label),
      h('dl', { class: 'facts' }, h('dt', null, 'La Follette'), h('dd', null, `${weather.river[0].toUpperCase()}${weather.river.slice(1)}.`)),
      h('h3', null, 'Prévisions'),
      weather.forecast.length === 0
        ? h('p', null, 'Rien à signaler pour les jours qui viennent.')
        : h('ul', { class: 'forecast' }, ...weather.forecast.map((day) => h('li', null, h('span', { class: 'forecast__icon' }, icon(day.icon)), h('span', null, h('strong', null, `${day.when}. `), day.text)))),
      ...(vigilance !== null ? vigilanceSection(vigilance) : []),
      ...(weather.hazard
        ? [
            h('h3', { tabindex: '-1', 'data-danger': '' }, weather.hazard.title),
            h('p', { class: 'level-name' }, swatch(weather.hazard.level), weather.hazard.indicator),
            h('p', null, weather.hazard.text),
            sourceList(weather.hazard.sources),
          ]
        : []),
      h('p', { class: 'fine-print' }, 'Les messages de la mairie et les alertes (FR-Alert) sont dans l’application Messages.'),
    );
    dangerHeading = weatherView.querySelector<HTMLElement>('[data-danger]');
  }

  // --------------------------------------------------------------- Messages
  // La mairie, et les alertes : FR-Alert, l'usine. Pendant l'accident industriel, l'alerte en cours et ce que
  // signifie la sirène viennent en tête.
  const messagesView = h('div', { class: 'stack' });

  function renderMessages(): void {
    if (reading && reading.kind !== 'vigilance') {
      messagesView.replaceChildren(...arrival(reading));
      return;
    }
    const alert = deps.getAlert();
    const messages = deps.getBulletins().filter((bulletin) => bulletin.kind !== 'vigilance');
    messagesView.replaceChildren(
      ...(alert
        ? [
            h('h3', null, 'En ce moment'),
            h('p', { class: 'level-name' }, swatch(alert.level), alert.indicator),
            h('details', null, h('summary', null, alert.title), h('p', null, alert.text), sourceList(alert.sources)),
            h('h3', null, 'Reçus'),
          ]
        : []),
      ...(messages.length === 0 ? [h('p', null, 'Aucun message pour le moment. C’est ici que la mairie vous écrira, et qu’arriveront les alertes.')] : messages.map(bulletinCard)),
      h('p', { class: 'fine-print' }, 'Les bulletins de vigilance sont dans l’application Météo.'),
    );
  }

  // -------------------------------------------------------------- Documents
  const documentsList = h('div', { class: 'stack' });
  // Le lexique, à la suite : les mots de la prévention, expliqués simplement.
  const lexiconSection = h('section', { class: 'stack' }, h('h3', null, 'Lexique'), h('p', null, 'Les mots de la prévention, expliqués simplement.'), ...LEXICON.map((entry) => lexiconEntry(entry, 'h4')));
  const documentsView = h('div', { class: 'stack' }, documentsList, lexiconSection);

  function renderDocuments(): void {
    const { owned, total } = deps.getDocuments();
    if (owned.length === 0) {
      documentsList.replaceChildren(
        h('p', { class: 'lead' }, "Vous n'avez encore aucun document."),
        h('p', null, "Le premier vous attend à la mairie : le DICRIM, le document d'information communal sur les risques majeurs. Une fois consulté, il reste disponible ici."),
      );
      return;
    }
    const card = (info: DocumentInfo): HTMLElement => {
      const source = info.source ? SOURCES[info.source] : undefined;
      const open = h('button', { type: 'button', class: 'button button--primary button--small' }, 'Ouvrir');
      open.addEventListener('click', () => deps.openDocument(info.id));
      return h(
        'li',
        { class: `document-card document-card--${info.kind}` },
        h('h4', null, info.title, seenFresh.document.has(info.id) ? newTag() : null),
        h('p', { class: 'dialog__kicker' }, info.from),
        h('p', null, info.summary),
        // Un livret s'ouvre dans le jeu ; une fiche officielle, sur sa page d'origine.
        source ? h('p', null, h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir la page officielle', h('span', { class: 'sr-only' }, ' (nouvelle fenêtre)'))) : h('div', { class: 'document-card__actions' }, open),
      );
    };
    const booklets = owned.filter((info) => info.kind === 'livret');
    const sheets = owned.filter((info) => info.kind === 'fiche');
    const missing = total - owned.length;
    // Ce qui vient d'arriver, dit en tête : un document nouveau peut être plus bas que l'écran.
    const arrived = owned.filter((info) => seenFresh.document.has(info.id)).map((info) => quoted(info.title));
    documentsList.replaceChildren(
      ...(arrived.length > 0 ? [h('div', { class: 'news-note' }, h('p', null, h('strong', null, 'Nouveau : '), `${arrived.join(' ; ')}.`))] : []),
      h('p', { class: 'lead' }, 'Les documents que vous avez reçus. Ils restent ici.'),
      h('h3', null, "Livrets de Val-d'Aléa"),
      h('p', { class: 'fine-print' }, 'Des documents du jeu, fictifs : ils se lisent, s’impriment et s’enregistrent en PDF.'),
      h('ul', { class: 'document-cards' }, ...booklets.map(card)),
      ...(sheets.length > 0
        ? [
            h('h3', null, 'Fiches officielles'),
            h('p', { class: 'fine-print' }, 'Le jeu ne reproduit pas ces fiches : il renvoie à leur page officielle. Leurs consignes sont aussi dans le DICRIM.'),
            h('ul', { class: 'document-cards' }, ...sheets.map(card)),
          ]
        : []),
      h(
        'p',
        { class: 'fine-print' },
        missing > 0
          ? `${owned.length} document${owned.length > 1 ? 's' : ''} sur ${total}. Les autres s'obtiennent au fil des chapitres.`
          : `Vous avez les ${total} documents du jeu.`,
      ),
    );
  }

  // --------------------------------------------------------- Bilan et badges
  /** Le chapitre dont le bilan est montré. */
  let bilanOf: string | null = null;
  const bilanView = h('div', { class: 'stack' });

  function renderBilan(): void {
    const info = findChapter(bilanOf);
    const assessment = bilanOf ? deps.getAssessmentOf(bilanOf) : null;
    if (!info || !assessment) {
      bilanView.replaceChildren(h('p', { class: 'lead' }, 'Le bilan d’un chapitre est établi à la fin de celui-ci.'));
      return;
    }
    dialog.setTitle(`Bilan — ${info.title}`);
    const again = h('button', { type: 'button', class: 'button' }, 'Rejouer ce chapitre');
    again.addEventListener('click', () => void deps.startChapter(info).then((started) => (started ? dialog.close() : undefined)));
    bilanView.replaceChildren(
      h('p', { class: 'fine-print' }, `C'est le bilan de votre dernière partie.${deps.getState().record[info.id] !== undefined ? ` Votre meilleur indice de préparation sur ce chapitre : ${deps.getState().record[info.id]} sur 100.` : ''}`),
      bilanContent(assessment, deps.getBadgesOf(info.id), deps.getState().badges, []),
      feedbackBox(info.title),
      again,
    );
  }

  function showBilan(chapterId: string): void {
    bilanOf = chapterId;
    show('bilan');
  }

  // Les badges, à la suite des chapitres : ceux de toute la partie, puis chapitre par chapitre.
  const badgesView = h('section', { class: 'stack' });
  /** Ce qui est nouveau dans l'application, dit en tête : les badges sont loin sous la liste des chapitres. */
  const chaptersNews = h('div', { class: 'news-note', hidden: true });
  const chaptersView = h('div', { class: 'stack' }, chaptersNews, chapters.element, badgesView);
  let badgesHeading: HTMLElement | null = null;

  function renderChaptersNews(): void {
    const bilans = CHAPTERS.filter((chapter) => seenFresh.bilan.has(chapter.id)).map((chapter) => `le bilan de ${quoted(chapter.title)}`);
    const badges = deps
      .getBadgeGroups()
      .flatMap((group) => group.badges)
      .filter((badge) => seenFresh.badge.has(badge.id))
      .map((badge) => quoted(badge.title));
    const parts = [...bilans, ...(badges.length === 1 ? [`le badge ${badges[0]}`] : badges.length > 1 ? [`${badges.length} badges : ${badges.join(', ')}`] : [])];
    chaptersNews.hidden = parts.length === 0;
    if (parts.length === 0) return;
    const toBadges = h('button', { type: 'button', class: 'button button--small' }, 'Voir les badges');
    toBadges.addEventListener('click', () => {
      badgesHeading?.focus();
      badgesHeading?.scrollIntoView({ block: 'start' });
    });
    chaptersNews.replaceChildren(h('p', null, h('strong', null, 'Nouveau : '), `${parts.join(' ; ')}.`), ...(badges.length > 0 ? [h('p', null, toBadges)] : []));
  }

  function renderBadges(): void {
    const earned = deps.getState().badges;
    const groups = deps.getBadgeGroups();
    const total = groups.reduce((sum, group) => sum + group.badges.length, 0);
    const got = groups.reduce((sum, group) => sum + group.badges.filter((badge) => earned.includes(badge.id)).length, 0);
    badgesHeading = h('h3', { tabindex: '-1' }, 'Badges');
    badgesView.replaceChildren(
      badgesHeading,
      h('p', null, `${got} badge${got > 1 ? 's' : ''} sur ${total}.`),
      ...groups.flatMap((group) => [h('h4', null, group.title), badgeList(group.badges, earned, [...seenFresh.badge])]),
    );
  }

  // --------------------------------------------------------------- Réglages
  const motion = h('input', { type: 'checkbox', id: 'reglage-animations' });
  motion.addEventListener('change', () => deps.setReducedMotion(motion.checked));
  const soundBox = h('input', { type: 'checkbox', id: 'reglage-son' });
  // Le volume : un curseur, que les flèches du clavier déplacent d'un palier. Sa valeur est écrite à côté, et
  // dite par le curseur lui-même aux lecteurs d'écran.
  const volume = h('input', { type: 'range', id: 'reglage-volume', min: String(VOLUME_STEP), max: '100', step: String(VOLUME_STEP) });
  const volumeText = h('span', { class: 'volume__value', 'aria-hidden': 'true' });
  function showVolume(value: number): void {
    const text = `${value}\u00a0%`;
    volume.setAttribute('aria-valuetext', text);
    volumeText.textContent = text;
  }
  volume.addEventListener('input', () => showVolume(Number(volume.value)));
  volume.addEventListener('change', () => deps.setVolume(Number(volume.value)));
  soundBox.addEventListener('change', () => {
    deps.setSound(soundBox.checked);
    // Son coupé : il n'y a plus de volume à régler.
    volume.disabled = !soundBox.checked;
  });
  const statsBox = h('input', { type: 'checkbox', id: 'reglage-mesure' });
  statsBox.addEventListener('change', () => deps.setStats(statsBox.checked));
  const statsField = h(
    'div',
    { class: 'field' },
    statsBox,
    h('label', { for: 'reglage-mesure' }, 'Mesure d’audience anonyme'),
    h(
      'p',
      { class: 'fine-print' },
      'Le jeu compte, sans savoir qui vous êtes, les visites et les étapes des chapitres : on voit ainsi où les joueurs s’arrêtent. Ni compte, ni cookie, ni adresse IP conservée. ',
      newTabLink('Données personnelles', `${CREDITS.pages.legal.url}#mesure`),
      deps.statsRefusedByBrowser ? ' Votre navigateur demande à ne pas être suivi : rien n’est compté, quel que soit ce réglage.' : null,
    ),
  );
  const stickBox = h('input', { type: 'checkbox', id: 'reglage-manette' });
  stickBox.addEventListener('change', () => deps.setStick(stickBox.checked));
  // La manette ne sert qu'au doigt : le réglage n'est proposé que sur un écran tactile (vérifié à chaque ouverture).
  const stickField = h(
    'div',
    { class: 'field' },
    stickBox,
    h('label', { for: 'reglage-manette' }, 'Afficher la manette de déplacement'),
    h('p', { class: 'fine-print' }, 'Une manette en bas de la carte, pour diriger le personnage du pouce ; poussée à fond, il court. Sans elle, touchez la carte : le personnage s’y rend par les rues.'),
  );
  const replayChapter = h('button', { type: 'button', class: 'button' }, 'Rejouer le chapitre');
  replayChapter.addEventListener('click', async () => {
    if (await deps.replayChapter()) dialog.close();
  });
  const restart = h('button', { type: 'button', class: 'button' }, 'Tout recommencer');
  restart.addEventListener('click', async () => {
    if (await deps.restart()) dialog.close();
  });
  // La partie dans un fichier : pour la mettre à l'abri, changer d'appareil, ou la joindre à un signalement.
  // Ce que chaque geste a donné est écrit sous les deux boutons, et lu par les lecteurs d'écran.
  const fileStatus = h('p', { class: 'file-status', role: 'status' });
  /** Le message s'écrit sous les deux boutons : sur un petit écran, on l'amène sous les yeux. */
  function tellFile(message: string): void {
    setText(fileStatus, message);
    if (message) fileStatus.scrollIntoView({ block: 'nearest' });
  }
  const saveFile = h('button', { type: 'button', class: 'button' }, 'Enregistrer dans un fichier');
  saveFile.addEventListener('click', () => tellFile(`Votre partie est dans le fichier ${quoted(deps.saveToFile())}, avec vos téléchargements.`));
  const [loadFile, loadInput] = filePicker('Reprendre depuis un fichier', 'button', async (file) => {
    tellFile('');
    // Reprise : c'est le jeu qui referme le téléphone. Refusée : on dit pourquoi, ici même.
    const outcome = await deps.loadFromFile(file);
    if (!outcome.done && outcome.problem) tellFile(outcome.problem);
  });
  const settingsView = h(
    'div',
    { class: 'stack' },
    h(
      'div',
      { class: 'field' },
      motion,
      h('label', { for: 'reglage-animations' }, 'Réduire les animations'),
      h('p', { class: 'fine-print' }, 'La caméra suit le personnage sans glissement, les repères ne clignotent plus, et la crue comme le feu changent de niveau sans transition. Par défaut, le jeu reprend le réglage de votre système.'),
    ),
    h(
      'div',
      { class: 'field' },
      soundBox,
      h('label', { for: 'reglage-son' }, 'Son du jeu'),
      h('p', { class: 'fine-print' }, "Ambiance (pluie, rivière, forêt…) et signaux du récit. Tout ce que dit le son est aussi écrit à l'écran. Le signal d'alerte est inventé : ce n'est pas le vrai signal de FR-Alert."),
      h('div', { class: 'volume' }, h('label', { for: 'reglage-volume' }, 'Volume'), volume, volumeText),
    ),
    stickField,
    statsField,
    h('h3', null, 'Partie'),
    h('p', null, 'La partie est enregistrée automatiquement dans ce navigateur. Aucune limite de temps réel : le temps du jeu n’avance que lorsque vous agissez ou vous déplacez.'),
    h(
      'dl',
      { class: 'restart' },
      h('dt', null, saveFile),
      h('dd', null, 'Pour mettre votre partie à l’abri, la reprendre sur un autre appareil, ou la joindre à un signalement. Le fichier ne contient que l’état de la partie : aucune donnée personnelle.'),
      h('dt', null, loadFile, loadInput),
      h('dd', null, 'Remplace la partie en cours par celle d’un fichier. Une confirmation vous est demandée.'),
    ),
    fileStatus,
    h(
      'dl',
      { class: 'restart' },
      h('dt', null, replayChapter),
      h('dd', null, 'Reprend le chapitre en cours à son début. Vos badges et les lieux découverts sont conservés. L’application Chapitres permet de changer de chapitre.'),
      h('dt', null, restart),
      h('dd', null, 'Efface toute la partie : badges, lieux découverts et chapitre en cours.'),
    ),
  );

  // -------------------------------------------------------------- Nouveautés
  // Ce qui change à chaque version, la plus récente en premier : le journal que tirent aussi les notes de version.
  const releasesView = h('div', { class: 'stack' });
  function renderReleases(): void {
    const current = currentRelease();
    releasesView.replaceChildren(
      h('p', { class: 'lead' }, current ? `Vous jouez à la ${current.nom.toLowerCase()} du jeu (version ${CURRENT_VERSION}).` : `Vous jouez à la version ${CURRENT_VERSION} du jeu.`),
      ...RELEASES.map((release) =>
        h(
          'section',
          { class: 'release' },
          h('h3', null, release.nom, freshRelease && release.version === CURRENT_VERSION ? newTag() : null),
          h('p', { class: 'fine-print' }, release.date ? `Version ${release.version}, publiée le ${formatReleaseDate(release.date)}.` : `Version ${release.version}, en préparation.`),
          h('ul', { class: 'bullets' }, ...release.changements.map((change) => h('li', null, change))),
        ),
      ),
    );
  }

  // ------------------------------------------------------------------- Avis
  const feedbackView = h(
    'div',
    { class: 'stack' },
    h('p', { class: 'lead' }, 'Une remarque, un problème, une idée ?'),
    h('p', null, 'Écrivez à l’auteur du jeu : ', contactLink(), '. Ce qui vous a plu, ce qui vous a gêné ou bloqué, ce qui vous a semblé faux : tout aide à améliorer le jeu.'),
    h('p', null, 'Pour un problème, vous pouvez joindre votre partie à votre message : dans Paramètres puis Réglages, «\u00a0Enregistrer dans un fichier\u00a0». Le fichier ne contient que l’état de la partie.'),
    h('p', null, 'Vous avez un compte GitHub ? Vous pouvez aussi ', newTabLink('ouvrir un ticket', `${CREDITS.repository}/issues`), '.'),
    // Le guide du testeur n'est publié que pendant une préversion (voir site/layout).
    PRERELEASE && h('p', null, 'Le ', newTabLink(CREDITS.pages.guide.label.toLowerCase(), CREDITS.pages.guide.url), ' dit quoi essayer avant la sortie du jeu, ce qu’il est utile de signaler, et les problèmes déjà connus.'),
  );

  // ---------------------------------------------------------------- À propos
  /** Lien vers l'extérieur : il s'ouvre dans un nouvel onglet, et le dit. */
  const external = newTabLink;
  const aboutView = h(
    'div',
    { class: 'stack about' },
    h('p', { class: 'lead' }, `${CREDITS.name}, un jeu pour se préparer aux risques majeurs.`),
    h('p', null, 'Un jeu de ', external(CREDITS.author, CREDITS.authorUrl), `. Version ${CREDITS.version}.`),
    h('p', null, external(CREDITS.pages.home.label, CREDITS.pages.home.url), ', sur la page d’accueil du site.'),
    h('h3', null, 'Votre avis'),
    h('p', null, 'Une remarque, un problème, une idée ? Écrivez à ', contactLink(), '.'),
    h('h3', null, 'Un jeu libre'),
    h('p', null, 'Le code source est public : chacun peut le lire, le réutiliser, l’améliorer.'),
    h(
      'ul',
      { class: 'bullets' },
      h('li', null, external('Le code source, sur GitHub', CREDITS.repository)),
      h('li', null, external('Les tickets du projet, sur GitHub (compte nécessaire)', CREDITS.issues)),
      h('li', null, 'Code : ', external(`licence ${CREDITS.licences.code.name}`, CREDITS.licences.code.url)),
      h('li', null, 'Textes, contenus et illustrations : ', external(`licence ${CREDITS.licences.contents.name}`, CREDITS.licences.contents.url)),
    ),
    h('h3', null, 'Les consignes'),
    h(
      'p',
      null,
      "Val-d'Aléa est une commune fictive : ses habitants, son histoire et son DICRIM sont inventés. Les consignes de sécurité, elles, reprennent les pages officielles citées à côté de chaque geste : Géorisques, le ministère chargé de la Transition écologique, Vigicrues, Météo-France, FR-Alert.",
    ),
    h('p', null, CREDITS.portraits),
    h('p', null, "Projet indépendant, sans lien avec les services de l'État. En cas de doute, la source officielle fait foi."),
    h('h3', null, 'Vos données'),
    h('p', null, "Pas de compte, pas de cookie, pas de publicité. La partie est enregistrée dans votre navigateur, et nulle part ailleurs ; si vous l'enregistrez dans un fichier, ce fichier reste sur votre appareil."),
    h('p', null, `Le jeu compte, sans savoir qui vous êtes, les visites et les étapes des chapitres (avec ${CREDITS.stats.service}) : on voit ainsi où les joueurs s’arrêtent. Cette mesure se coupe dans Paramètres, puis Réglages.`),
    h('p', null, 'Comme tout hébergeur, GitHub, qui héberge le site, enregistre l’adresse IP des visiteurs, pour des raisons de sécurité.'),
    h('p', null, `Si vous écrivez à ${CREDITS.contact}, votre message part de votre messagerie : le jeu, lui, n’envoie rien.`),
    h('h3', null, 'Informations légales'),
    h('ul', { class: 'bullets' }, h('li', null, external(CREDITS.pages.legal.label, CREDITS.pages.legal.url)), h('li', null, external(CREDITS.pages.accessibility.label, CREDITS.pages.accessibility.url))),
  );

  // ------------------------------------------------------------- Paramètres
  // Un petit menu : réglages, nouveautés, avis, à propos. La pastille des nouveautés se retrouve sur leur entrée.
  const settingsDots = new Map<NewsId, HTMLElement>();
  const settingsMenu = h(
    'ul',
    { class: 'menu' },
    ...SETTINGS_PAGES.map((page) => {
      const dot = page.news ? newsDot() : null;
      if (page.news && dot) settingsDots.set(page.news, dot);
      const button = h('button', { type: 'button', class: 'menu__item' }, h('span', { class: 'menu__icon' }, icon(page.icon)), h('span', { class: 'menu__label' }, page.label), dot, icon('suite'));
      button.addEventListener('click', () => show(page.view));
      return h('li', null, button);
    }),
  );

  function renderSettingsMenu(): void {
    const { news } = deps.getState();
    for (const [id, dot] of settingsDots) dot.hidden = !news.includes(id);
  }

  // ------------------------------------------------------------ Navigation
  const views: Record<View, HTMLElement> = {
    accueil: home,
    chapitres: chaptersView,
    bilan: bilanView,
    plan: mapView,
    meteo: weatherView,
    messages: messagesView,
    documents: documentsView,
    parametres: settingsMenu,
    reglages: settingsView,
    nouveautes: releasesView,
    avis: feedbackView,
    apropos: aboutView,
  };
  const renderers: Partial<Record<View, () => void>> = {
    accueil: renderHome,
    chapitres: () => {
      renderChaptersNews();
      chapters.render();
      renderBadges();
    },
    bilan: renderBilan,
    plan: renderMap,
    meteo: renderWeather,
    messages: renderMessages,
    documents: renderDocuments,
    parametres: renderSettingsMenu,
    nouveautes: renderReleases,
    reglages: () => {
      motion.checked = deps.isReducedMotion();
      soundBox.checked = deps.isSoundOn();
      volume.value = String(deps.volume());
      volume.disabled = !soundBox.checked;
      showVolume(deps.volume());
      stickBox.checked = deps.isStickShown();
      statsBox.checked = deps.isStatsOn();
      stickField.hidden = !isTouchScreen();
      // Ce qu'un fichier a donné la dernière fois n'a plus cours.
      fileStatus.textContent = '';
    },
  };
  dialog.body.append(back, ...Object.values(views));

  function show(view: View, moveFocus = true): void {
    shown = view;
    for (const [name, element] of Object.entries(views)) element.hidden = name !== view;
    // Pendant la lecture d'un message qui vient d'arriver, le récit attend : on ne part pas dans une autre application.
    back.hidden = view === 'accueil' || reading !== null;
    backLabel.textContent = TITLES[parentOf(view)] === TITLES.accueil ? 'Applications' : TITLES[parentOf(view)];
    dialog.setTitle(TITLES[view]);
    // Ouvrir une application, c'est en avoir vu la nouveauté : sa pastille s'efface. Ce qui y était nouveau reste
    // marqué « nouveau » le temps de cette visite.
    if (isNews(view)) {
      noteFresh(view);
      deps.clearNews(view);
    }
    renderers[view]?.();
    if (moveFocus) dialog.focusTitle();
  }

  return {
    open(returnFocus, view = 'accueil') {
      // La liste des lieux et le danger du moment sont plus bas dans leur application : on y mène le focus.
      const target = view === 'lieux' ? 'plan' : view === 'vigilance' ? 'meteo' : view;
      show(target, false);
      dialog.open(returnFocus);
      const anchor = view === 'lieux' ? placesHeading : view === 'vigilance' ? dangerHeading : null;
      if (anchor) {
        anchor.focus();
        anchor.scrollIntoView({ block: 'start' });
      }
    },

    openBilan(returnFocus, chapterId) {
      bilanOf = chapterId;
      show('bilan', false);
      dialog.open(returnFocus);
    },

    close: () => dialog.close(),

    read(bulletin, returnFocus) {
      reading = bulletin;
      show(bulletin.kind === 'vigilance' ? 'meteo' : 'messages', false);
      dialog.open(returnFocus);
      return new Promise((resolve) => {
        dialog.onClose(
          () => {
            reading = null;
            resolve();
          },
          { once: true },
        );
      });
    },
  };
}
