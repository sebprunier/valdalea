import { findChapter, type BadgeInfo, type ChapterInfo } from '../content/chapitres';
import { CREDITS } from '../content/credits';
import { FEEDBACK_QUESTIONS, feedbackSummary, type FeedbackInput } from '../core/feedback';
import { CURRENT_VERSION, currentRelease, formatReleaseDate, RELEASES } from '../content/nouveautes';
import { VIGILANCE_SCALE } from '../content/inondation';
import { LEXICON } from '../content/lexique';
import type { DocumentInfo } from '../content/documents';
import { SOURCES, type Bulletin, type VigilanceLevel } from '../content/model';
import { PLACE_TEXTS } from '../content/places';
import type { Assessment } from '../core/chapter';
import { distance, type Vec } from '../core/geometry';
import { NEWS_IDS, type GameState, type NewsId } from '../core/state';
import { RISK_NAMES } from '../render/riskmap';
import { RISK_IDS, type Commune, type Place, type RiskId } from '../world/model';
import { feedbackActions } from './avis';
import { createChaptersView } from './chapters';
import { createDialog } from './dialog';
import { badgeList, bilanContent, bulletinContent, lexiconEntry, sourceList } from './documents';
import { h, icon, isTouchScreen, type IconName } from './dom';
import { formatDistance, type PlaceInfo } from './screens';

/**
 * Le téléphone du joueur : c'est la télécommande du jeu. On y choisit ses
 * chapitres, on y retrouve le plan et la liste des lieux, la météo, la vigilance
 * et les alertes reçues, le DICRIM, le lexique, le bilan et les réglages. Une
 * pastille signale les applications où quelque chose de nouveau attend d'être regardé.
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
  /** Ce que contiendra l'avis du joueur : la version, où en est sa partie, son appareil. */
  getFeedbackInput(): FeedbackInput;
  /** L'encadré « Votre avis » d'un bilan, pour le chapitre nommé. */
  feedbackBox(chapterTitle: string): HTMLElement;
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
  /** Ouvre la légende de la carte par-dessus le téléphone. */
  openLegend(): void;
  /** Affiche une carte de risque sur le plan du jeu, ou aucune. */
  setLayer(risk: RiskId | null): void;
  isReducedMotion(): boolean;
  setReducedMotion(reduced: boolean): void;
  /** La manette de déplacement, sur un écran tactile. */
  isStickShown(): boolean;
  setStick(shown: boolean): void;
  isSoundOn(): boolean;
  setSound(on: boolean): void;
  /** Le joueur demande à rejouer le chapitre en cours ; renvoie vrai s'il a confirmé. */
  replayChapter(): Promise<boolean>;
  /** Le joueur demande à tout recommencer ; renvoie vrai si la partie a bien été remise à zéro. */
  restart(): Promise<boolean>;
}

export type PhoneView = 'accueil' | 'chapitres' | 'bilan' | 'carte' | 'carnet' | 'meteo' | 'messages' | 'alertes' | 'documents' | 'lexique' | 'badges' | 'nouveautes' | 'avis' | 'reglages' | 'apropos';

export interface Phone {
  /** Ouvre le téléphone, sur l'écran des applications ou directement dans l'une d'elles. */
  open(returnFocus: HTMLElement | null, view?: PhoneView): void;
  /**
   * Un message ou une alerte vient d'arriver : le téléphone s'ouvre dessus, dans la
   * messagerie ou dans l'application Alertes. Rendu quand le joueur l'a refermé.
   */
  read(bulletin: Bulletin, returnFocus: HTMLElement | null): Promise<void>;
  /** Ouvre le téléphone sur le bilan d'un chapitre mené au bout. */
  openBilan(returnFocus: HTMLElement | null, chapterId: string): void;
}

type View = PhoneView;

const isNews = (view: string): view is NewsId => (NEWS_IDS as readonly string[]).includes(view);

/** Les applications. (Le bilan d'un chapitre n'en est pas une : on y arrive par son chapitre.) */
const APPS: Array<{ view: Exclude<View, 'accueil' | 'bilan'>; label: string; icon: IconName }> = [
  { view: 'chapitres', label: 'Chapitres', icon: 'carnet' },
  { view: 'carte', label: 'Carte', icon: 'carte' },
  { view: 'carnet', label: 'Lieux', icon: 'lieux' },
  { view: 'meteo', label: 'Météo', icon: 'eclaircie' },
  { view: 'messages', label: 'Messages', icon: 'message' },
  { view: 'alertes', label: 'Alertes', icon: 'alerte' },
  { view: 'documents', label: 'Documents', icon: 'document' },
  { view: 'lexique', label: 'Lexique', icon: 'aide' },
  { view: 'badges', label: 'Badges', icon: 'medaille' },
  { view: 'nouveautes', label: 'Nouveautés', icon: 'etoile' },
  { view: 'avis', label: 'Mon avis', icon: 'avis' },
  { view: 'reglages', label: 'Réglages', icon: 'reglages' },
  { view: 'apropos', label: 'À propos', icon: 'info' },
];

const TITLES: Record<View, string> = {
  accueil: 'Téléphone',
  chapitres: 'Chapitres',
  carte: 'Carte',
  carnet: 'Lieux de la commune',
  meteo: 'Météo',
  messages: 'Messages',
  alertes: 'Vigilance et alertes',
  documents: 'Documents',
  lexique: 'Lexique',
  bilan: 'Bilan',
  badges: 'Badges',
  nouveautes: 'Nouveautés',
  avis: 'Donner mon avis',
  reglages: 'Réglages',
  apropos: 'À propos',
};

export function createPhone(deps: PhoneDeps): Phone {
  const { commune } = deps;
  const dialog = createDialog({ id: 'telephone', title: TITLES.accueil, className: 'dialog--phone' });

  /** D'où l'on vient : le bilan d'un chapitre se referme sur la liste des chapitres, le reste sur les applications. */
  const parentOf = (view: View): View => (view === 'bilan' ? 'chapitres' : 'accueil');
  let shown: View = 'accueil';
  const backLabel = h('span', null, 'Applications');
  const back = h('button', { type: 'button', class: 'button button--small phone__back' }, icon('retour'), backLabel);
  back.addEventListener('click', () => show(parentOf(shown)));

  // ----------------------------------------------------------- Applications
  const appDots = new Map<string, HTMLElement>();
  const home = h(
    'ul',
    { class: 'apps' },
    ...APPS.map((app) => {
      // La pastille est doublée d'un texte : « nouveau », lu par les lecteurs d'écran.
      const dot = h('span', { class: 'app__news', hidden: true }, h('span', { class: 'sr-only' }, ' — nouveau'));
      appDots.set(app.view, dot);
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
    hasBilan: (chapterId) => deps.getAssessmentOf(chapterId) !== null,
    openBilan: (chapter) => showBilan(chapter.id),
    start: (chapter) => deps.startChapter(chapter),
    leave: () => dialog.close(),
  });

  function renderHome(): void {
    const { news } = deps.getState();
    for (const [view, dot] of appDots) dot.hidden = !news.some((id) => id === view);
  }

  // ------------------------------------------------------------------ Carte
  const mapCanvas = h('canvas', { class: 'minimap', role: 'img' });
  const mapWhere = h('p', { class: 'phone__where' });
  const mapLegend = h('ol', { class: 'legend' });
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
  const legendButton = h('button', { type: 'button', class: 'button button--small' }, 'Légende de la carte');
  legendButton.addEventListener('click', () => deps.openLegend());
  const mapView = h(
    'div',
    { class: 'stack' },
    mapWhere,
    mapCanvas,
    h('p', { class: 'fine-print' }, 'Votre position est le point orange. Les numéros renvoient à la liste ci-dessous.'),
    legendButton,
    mapZoneField,
    mapLegend,
  );

  function renderMap(): void {
    const state = deps.getState();
    const player = deps.getPlayer();
    mapZoneField.hidden = !deps.isDicrimRead();
    for (const [value, input] of layerInputs) input.checked = value === (state.settings.hazardLayer ?? 'aucune');
    mapWhere.textContent = `Vous êtes ici : ${deps.getSectorName()}.`;
    mapCanvas.setAttribute(
      'aria-label',
      `Plan de ${commune.name}. Vous êtes dans le secteur ${deps.getSectorName()}. Les lieux du plan sont repris dans la liste numérotée qui suit.`,
    );

    mapLegend.replaceChildren(
      ...commune.places.map((place) =>
        h('li', null, place.name, state.visited.includes(place.id) ? h('span', { class: 'tag' }, icon('coche'), 'déjà visité') : null),
      ),
    );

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
  const placesView = h('div', { class: 'stack' });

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

  // ------------------------------------------------------------------ Météo
  const weatherView = h('div', { class: 'stack' });

  function renderWeather(): void {
    const weather = deps.getWeather();
    weatherView.replaceChildren(
      h('p', { class: 'weather-now' }, h('span', { class: 'weather-now__icon' }, icon(weather.icon)), weather.label),
      h('dl', { class: 'facts' }, h('dt', null, 'La Follette'), h('dd', null, `${weather.river[0].toUpperCase()}${weather.river.slice(1)}.`)),
      h('h3', null, 'Prévisions'),
      weather.forecast.length === 0
        ? h('p', null, 'Rien à signaler pour les jours qui viennent.')
        : h('ul', { class: 'forecast' }, ...weather.forecast.map((day) => h('li', null, h('span', { class: 'forecast__icon' }, icon(day.icon)), h('span', null, h('strong', null, `${day.when}. `), day.text)))),
      ...(weather.hazard
        ? [
            h('h3', null, weather.hazard.title),
            h('p', { class: 'level-name' }, swatch(weather.hazard.level), weather.hazard.indicator),
            h('p', null, weather.hazard.text),
            sourceList(weather.hazard.sources),
          ]
        : []),
      h('p', { class: 'fine-print' }, 'Les messages des autorités sont dans l’application Alertes.'),
    );
  }

  // ---------------------------------------------------- Messages et alertes
  /** Le message ou l'alerte qui vient d'arriver, tant que le joueur est en train de le lire. */
  let reading: Bulletin | null = null;

  const bulletinCard = (bulletin: Bulletin): HTMLElement => h('article', { class: `bulletin bulletin--${bulletin.kind}` }, h('h4', null, bulletin.title), bulletinContent(bulletin));

  /** Ce qui vient d'arriver, seul à l'écran, avec de quoi dire qu'on l'a lu. */
  function arrival(bulletin: Bulletin): HTMLElement[] {
    const ok = h('button', { type: 'button', class: 'button button--primary' }, 'Compris');
    ok.addEventListener('click', () => dialog.close());
    return [h('p', { class: 'phone__arrival' }, bulletin.kind === 'alerte' ? 'Nouvelle alerte' : 'Nouveau message'), bulletinCard(bulletin), h('div', { class: 'dialog__actions' }, ok)];
  }

  const messagesView = h('div', { class: 'stack' });

  function renderMessages(): void {
    if (reading?.kind === 'message') {
      messagesView.replaceChildren(...arrival(reading));
      return;
    }
    const messages = deps.getBulletins().filter((bulletin) => bulletin.kind === 'message');
    messagesView.replaceChildren(
      ...(messages.length === 0 ? [h('p', null, 'Aucun message pour le moment. C’est ici que la mairie vous écrira.')] : messages.map(bulletinCard)),
      h('p', { class: 'fine-print' }, 'Les bulletins de vigilance et les alertes sont dans l’application Alertes.'),
    );
  }

  const alertsView = h('div', { class: 'stack' });

  function renderAlerts(): void {
    if (reading?.kind === 'alerte') {
      alertsView.replaceChildren(...arrival(reading));
      return;
    }
    const vigilance = deps.getVigilance();
    const bulletins = deps.getBulletins().filter((bulletin) => bulletin.kind === 'alerte');
    const received = [h('h3', null, 'Alertes reçues'), ...(bulletins.length === 0 ? [h('p', null, 'Aucune alerte pour le moment.')] : bulletins.map(bulletinCard))];
    const alert = deps.getAlert();
    if (alert) {
      // Accident industriel : pas de niveaux de vigilance, mais une alerte, et un signal à reconnaître.
      alertsView.replaceChildren(
        h('h3', null, 'En ce moment'),
        h('p', { class: 'level-name' }, swatch(alert.level), alert.indicator),
        ...received,
        h('h3', null, alert.title),
        h('p', null, alert.text),
        sourceList(alert.sources),
        h('p', { class: 'fine-print' }, 'Les messages de la mairie sont dans l’application Messages.'),
      );
      return;
    }
    if (vigilance === null) {
      // Chapitre sans vigilance crues : l'application ne garde que les alertes.
      alertsView.replaceChildren(...received, h('p', { class: 'fine-print' }, 'Le niveau de danger de feu de forêt est dans l’application Météo ; les messages de la mairie, dans l’application Messages.'));
      return;
    }
    const current = VIGILANCE_SCALE.levels.find((level) => level.id === vigilance) ?? VIGILANCE_SCALE.levels[0];
    alertsView.replaceChildren(
      h('h3', null, 'En ce moment'),
      h(
        'dl',
        { class: 'facts' },
        h('dt', null, 'Vigilance crues'),
        h('dd', null, h('span', { class: 'level-name' }, swatch(current.id), current.name), ` — ${current.meaning}`),
      ),
      ...received,
      h('h3', null, 'Les quatre niveaux de vigilance'),
      h('p', null, VIGILANCE_SCALE.intro),
      h(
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
      ),
      sourceList(VIGILANCE_SCALE.sources),
    );
  }

  // -------------------------------------------------------------- Documents
  const documentsView = h('div', { class: 'stack' });

  function renderDocuments(): void {
    const { owned, total } = deps.getDocuments();
    if (owned.length === 0) {
      documentsView.replaceChildren(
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
        h('h4', null, info.title),
        h('p', { class: 'dialog__kicker' }, info.from),
        h('p', null, info.summary),
        // Un livret s'ouvre dans le jeu ; une fiche officielle, sur sa page d'origine.
        source ? h('p', null, h('a', { href: source.url, target: '_blank', rel: 'noopener noreferrer' }, 'Ouvrir la page officielle', h('span', { class: 'sr-only' }, ' (nouvelle fenêtre)'))) : h('div', { class: 'document-card__actions' }, open),
      );
    };
    const booklets = owned.filter((info) => info.kind === 'livret');
    const sheets = owned.filter((info) => info.kind === 'fiche');
    const missing = total - owned.length;
    documentsView.replaceChildren(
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

  // ---------------------------------------------------------------- Lexique
  const lexiconView = h('div', { class: 'stack' }, h('p', null, 'Les mots de la prévention, expliqués simplement.'), ...LEXICON.map((entry) => lexiconEntry(entry, 'h3')));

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
      deps.feedbackBox(info.title),
      again,
    );
  }

  function showBilan(chapterId: string): void {
    bilanOf = chapterId;
    show('bilan');
  }

  const badgesView = h('div', { class: 'stack' });

  function renderBadges(): void {
    const earned = deps.getState().badges;
    const groups = deps.getBadgeGroups();
    const total = groups.reduce((sum, group) => sum + group.badges.length, 0);
    const got = groups.reduce((sum, group) => sum + group.badges.filter((badge) => earned.includes(badge.id)).length, 0);
    badgesView.replaceChildren(
      h('p', { class: 'lead' }, `${got} badge${got > 1 ? 's' : ''} sur ${total}.`),
      ...groups.flatMap((group) => [h('h3', null, group.title), badgeList(group.badges, earned)]),
    );
  }

  // --------------------------------------------------------------- Réglages
  const motion = h('input', { type: 'checkbox', id: 'reglage-animations' });
  motion.addEventListener('change', () => deps.setReducedMotion(motion.checked));
  const soundBox = h('input', { type: 'checkbox', id: 'reglage-son' });
  soundBox.addEventListener('change', () => deps.setSound(soundBox.checked));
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
    ),
    stickField,
    h('h3', null, 'Partie'),
    h('p', null, 'La partie est enregistrée automatiquement dans ce navigateur. Aucune limite de temps réel : le temps du jeu n’avance que lorsque vous agissez ou vous déplacez.'),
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
          h('h3', null, release.nom),
          h('p', { class: 'fine-print' }, release.date ? `Version ${release.version}, publiée le ${formatReleaseDate(release.date)}.` : `Version ${release.version}, en préparation.`),
          h('ul', { class: 'bullets' }, ...release.changements.map((change) => h('li', null, change))),
        ),
      ),
    );
  }

  // ------------------------------------------------------------------- Avis
  // Le joueur écrit son avis dans sa messagerie, et l'envoie lui-même : on lui dit ce que contient le message.
  const feedbackView = h('div', { class: 'stack' });
  function renderFeedback(): void {
    const input = deps.getFeedbackInput();
    feedbackView.replaceChildren(
      h('p', { class: 'lead' }, 'Votre avis aide à améliorer le jeu : ce qui vous a plu, ce qui vous a gêné ou bloqué, ce qui vous a semblé faux.'),
      h('p', null, `Le bouton ouvre votre messagerie avec un message prêt à compléter, adressé à l’auteur du jeu (${CREDITS.contact}). Vous le relisez, le modifiez, puis l’envoyez vous-même : rien ne part sans vous.`),
      feedbackActions(input),
      h(
        'details',
        null,
        h('summary', null, 'Ce que contient le message'),
        h('p', null, 'Trois questions, sous lesquelles vous écrivez :'),
        h('ul', { class: 'bullets' }, ...FEEDBACK_QUESTIONS.map((question) => h('li', null, question.replace(/ :$/, '')))),
        h('p', null, 'Puis un résumé de votre partie, qui aide à comprendre ce que vous décrivez. Vous pouvez l’effacer avant d’envoyer :'),
        h('ul', { class: 'bullets' }, ...feedbackSummary(input).map((line) => h('li', null, line))),
      ),
      h('p', { class: 'fine-print' }, 'Vous avez un compte GitHub ? Vous pouvez aussi ', external('ouvrir un ticket', CREDITS.issues), ' pour signaler un problème ou proposer une amélioration.'),
    );
  }

  // ---------------------------------------------------------------- À propos
  /** Lien vers l'extérieur : il s'ouvre dans un nouvel onglet, et le dit. */
  const external = (label: string, url: string): HTMLElement => h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label, h('span', { class: 'sr-only' }, ' (nouvelle fenêtre)'));
  const aboutFeedback = h('button', { type: 'button', class: 'button' }, icon('avis'), 'Donner mon avis');
  aboutFeedback.addEventListener('click', () => show('avis'));
  const aboutView = h(
    'div',
    { class: 'stack about' },
    h('p', { class: 'lead' }, `${CREDITS.name}, un jeu pour se préparer aux risques majeurs.`),
    h('p', null, `Un jeu de ${CREDITS.author}. Version ${CREDITS.version}.`),
    h('h3', null, 'Votre avis'),
    h('p', null, 'Ce qui vous a plu, gêné ou semblé faux : l’application « Mon avis » prépare un message à l’auteur du jeu, que vous relisez et envoyez vous-même.'),
    aboutFeedback,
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
    h('p', null, "Le jeu ne collecte rien : pas de compte, pas de traceur, pas de serveur. La partie est enregistrée dans votre navigateur, et nulle part ailleurs."),
    h('p', null, `Si vous donnez votre avis, le message part de votre messagerie, vers ${CREDITS.contact}, et seulement quand vous l’envoyez ; vous voyez avant tout ce qu’il contient.`),
  );

  // ------------------------------------------------------------ Navigation
  const views: Record<View, HTMLElement> = {
    accueil: home,
    chapitres: chapters.element,
    carte: mapView,
    carnet: placesView,
    meteo: weatherView,
    messages: messagesView,
    alertes: alertsView,
    documents: documentsView,
    lexique: lexiconView,
    bilan: bilanView,
    badges: badgesView,
    nouveautes: releasesView,
    avis: feedbackView,
    reglages: settingsView,
    apropos: aboutView,
  };
  const renderers: Partial<Record<View, () => void>> = {
    accueil: renderHome,
    chapitres: chapters.render,
    carte: renderMap,
    carnet: renderPlaces,
    meteo: renderWeather,
    messages: renderMessages,
    alertes: renderAlerts,
    documents: renderDocuments,
    bilan: renderBilan,
    badges: renderBadges,
    nouveautes: renderReleases,
    avis: renderFeedback,
    reglages: () => {
      motion.checked = deps.isReducedMotion();
      soundBox.checked = deps.isSoundOn();
      stickBox.checked = deps.isStickShown();
      stickField.hidden = !isTouchScreen();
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
    // Ouvrir une application, c'est en avoir vu la nouveauté.
    if (isNews(view)) deps.clearNews(view);
    renderers[view]?.();
    if (moveFocus) dialog.focusTitle();
  }

  return {
    open(returnFocus, view = 'accueil') {
      show(view, false);
      dialog.open(returnFocus);
    },

    openBilan(returnFocus, chapterId) {
      bilanOf = chapterId;
      show('bilan', false);
      dialog.open(returnFocus);
    },

    read(bulletin, returnFocus) {
      reading = bulletin;
      show(bulletin.kind === 'alerte' ? 'alertes' : 'messages', false);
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
