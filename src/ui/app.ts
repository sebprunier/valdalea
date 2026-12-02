import { assessChapter, BADGE_GROUPS, badgesOf, findChapter, finishedAt, globalBadges, playbookOf, type ChapterInfo, type Playbook } from '../content/chapitres';
import { DOCUMENTS, earnedIn, shelf } from '../content/documents';
import { mixOf } from '../audio/mix';
import type { Sound } from '../audio/sound';
import type { SkyId } from '../content/model';
import { CURRENT_VERSION, formatReleaseDate } from '../content/nouveautes';
import { chapterEvent, scoreEvent } from '../core/stats';
import {
  clockParts,
  formatDuration,
  isTimed,
  isUnderway,
  leaveChapter,
  MINUTES_PER_UNIT,
  pendingAt,
  perform,
  spend,
  startChapter,
  timeAlert,
  TIME_ALERTS,
  type Chapter,
  type Phase,
} from '../core/chapter';
import { clampVolume, DEFAULT_SETTINGS, markVisited, newGame, newsSeen, OFF_CHAPTER, onlyNews, openedIn, withAsset, withBadges, withChapter, withDocuments, withFresh, withNews, withoutNews, withRecord, withResult, type GameState, type NewsId } from '../core/state';
import { distToPolygon, type Vec } from '../core/geometry';
import type { LoadContext } from '../core/save';
import { adoptGame, readGameFile } from '../core/saveFile';
import type { Store } from '../core/store';
import { ZOOM_LEVELS } from '../game/constants';
import type { Game } from '../game/game';
import { RISK_NAMES } from '../render/riskmap';
import { SKIES, type WeatherLayer } from '../render/weather';
import type { Elevation } from '../world/elevation';
import { buildFireField, FIRE_OUT, FIRE_SPENT, type FireField } from '../world/fire';
import { exposuresAt, isExposed } from '../world/hazards';
import { findPlace, RISK_IDS, type Commune, type Place, type RiskId, type Sector } from '../world/model';
import { createConfirm, onModalChange, setFallbackFocus } from './dialog';
import type { Booklet } from './booklet';
import { createBrochureViewer } from './brochure';
import { createDicrimViewer } from './dicrim';
import { feedbackBox } from './avis';
import { createAnnouncer, h, icon, requireElement, setText } from './dom';
import type { Stats } from './stats';
import { createFlow, type Scene } from './flow';
import { downloadGame, readFileText, type LoadOutcome } from './gameFile';
import { createGuide } from './guide';
import { guardBack, guardUnload } from './leave';
import { createMapLegend } from './legend';
import { createMission } from './mission';
import { createPhone, type PhoneView } from './phone';
import { createPlaceUi } from './place';
import { createHelpDialog, createStartDialog } from './screens';
import { createToaster } from './toast';

/** Ce dont l'interface a besoin du reste du jeu. */
export interface UiDeps {
  commune: Commune;
  elevation: Elevation;
  store: Store<GameState>;
  game: Game;
  /** Le temps qu'il fait, dessiné par-dessus la carte. */
  weather: WeatherLayer;
  /** Le son du jeu. */
  sound: Sound;
  hasSave: boolean;
  persistent: boolean;
  /** Ce que le jeu sait de lui-même pour relire une partie : celle d'un fichier passe par là, comme celle du navigateur. */
  loadContext: LoadContext;
  isReducedMotion(): boolean;
  setReducedMotion(reduced: boolean): void;
  /** La manette de déplacement est-elle affichée (écran tactile) ? */
  isStickShown(): boolean;
  setStick(shown: boolean): void;
  /** La mesure d'audience, anonyme. */
  stats: Stats;
}

export type Panel = 'phone' | 'places' | 'help' | 'mission' | 'legend';

export interface Ui {
  setNearPlace(place: Place | null): void;
  setSector(sector: Sector | null): void;
  openPlace(place: Place): void;
  openPanel(panel: Panel, trigger?: HTMLElement | null): void;
  /** Le joueur vient de parcourir cette distance à pied : le temps du jeu avance. */
  walked(units: number): void;
  /** Le niveau de zoom de la carte vient de changer. */
  zoomChanged(level: number): void;
  /** Nombre de gestes à signaler sur le repère d'un lieu. */
  pendingAt(placeId: string): number;
  showStart(): void;
}

export function createUi(deps: UiDeps): Ui {
  const { commune, elevation, store, game, weather, sound } = deps;
  const map = requireElement<HTMLElement>('map');
  const sectorLabel = requireElement<HTMLElement>('hud-sector');
  const weatherChip = requireElement<HTMLButtonElement>('hud-weather');
  const weatherIcon = requireElement<HTMLElement>('hud-weather-icon');
  const weatherText = requireElement<HTMLElement>('hud-weather-text');
  const vigilanceChip = requireElement<HTMLButtonElement>('hud-vigilance');
  const vigilanceText = requireElement<HTMLElement>('hud-vigilance-text');
  const clock = requireElement<HTMLElement>('hud-clock');
  const clockDay = requireElement<HTMLElement>('hud-clock-day');
  const clockText = requireElement<HTMLElement>('hud-clock-text');
  const clockBar = requireElement<HTMLElement>('hud-clock-bar');
  const progress = requireElement<HTMLElement>('hud-progress');
  const objective = requireElement<HTMLElement>('hud-objective');
  const phoneNews = requireElement<HTMLElement>('phone-news');
  const zoomIn = requireElement<HTMLButtonElement>('zoom-in');
  const zoomOut = requireElement<HTMLButtonElement>('zoom-out');
  const layerChip = requireElement<HTMLElement>('layer-chip');
  const layerName = requireElement<HTMLElement>('layer-name');
  const layerHide = requireElement<HTMLButtonElement>('layer-hide');
  const chapterText = requireElement<HTMLElement>('hud-chapter-text');
  const soundButton = requireElement<HTMLButtonElement>('button-sound');
  const soundIcon = requireElement<HTMLElement>('sound-icon');
  const prompt = requireElement<HTMLElement>('prompt');
  const promptButton = requireElement<HTMLButtonElement>('prompt-button');
  const promptName = requireElement<HTMLElement>('prompt-name');
  const announce = createAnnouncer(requireElement<HTMLElement>('announcer'));
  const toasts = requireElement<HTMLElement>('toasts');
  const toast = createToaster(toasts);

  setFallbackFocus(map);
  /** Une fenêtre est ouverte : le jeu est en pause, et la découverte guidée s'efface. */
  let modalOpen = false;
  onModalChange((anyOpen) => {
    modalOpen = anyOpen;
    game.setPaused(anyOpen);
    // On lit : le décor sonore passe derrière.
    sound.setAside(anyOpen);
    showGuide();
  });

  const chapter = (): Chapter => store.get().chapter;
  /** Ce qui se joue en ce moment : le prologue, puis le chapitre choisi. */
  let bookKey: string | undefined;
  let book: Playbook = playbookOf(null);
  function playbook(): Playbook {
    const { chapterId, assets } = store.get();
    // Ce que le joueur a acquis change les gestes proposés : son kit se vérifie au lieu de se préparer.
    const key = `${chapterId ?? ''}|${JSON.stringify(assets)}`;
    if (key !== bookKey) {
      bookKey = key;
      book = playbookOf(chapterId, assets);
    }
    return book;
  }
  const dicrimRead = (): boolean => chapter().done.includes('mairie-dicrim');

  /**
   * Nouveautés à signaler sur le téléphone quand le chapitre arrive dans une phase :
   * les messages et les alertes que le récit va y faire arriver, puis le bilan.
   */
  function newsAt(phase: Phase): NewsId[] {
    if (phase === 'bilan') return ['chapitres'];
    const crisis = playbook().content?.crisis;
    const beats = phase === 'vigilance' ? crisis?.vigilance : phase === 'crise' ? crisis?.onset : undefined;
    // Un bulletin de vigilance se range avec la météo ; un message ou une alerte, dans les Messages.
    return (beats ?? []).flatMap((beat) => ('bulletin' in beat ? [beat.bulletin.kind === 'vigilance' ? ('meteo' as const) : ('messages' as const)] : []));
  }

  /**
   * Modifie le chapitre. Au passage : prévient le joueur si le temps commence à
   * manquer, et signale sur le téléphone ce qui vient d'y arriver.
   */
  function setChapter(recipe: (chapter: Chapter) => Chapter): void {
    const before = chapter();
    store.update((state) => withChapter(state, recipe(state.chapter)));
    const after = chapter();

    collectDocuments();
    if (after.phase !== before.phase) {
      for (const news of newsAt(after.phase)) store.update((state) => withNews(state, news));
      // Le bilan du chapitre rejoint l'application Chapitres : il y sera marqué « nouveau ».
      const finished = store.get().chapterId;
      if (after.phase === 'bilan' && finished) store.update((state) => withFresh(state, 'bilan', [finished]));
      countPhase(before.phase, after.phase);
      if (after.phase === 'bilan') keepRecord();
      return;
    }

    if (!isTimed(after.phase)) return;
    const threshold = timeAlert(before.minutesLeft, after.minutesLeft);
    if (threshold === null) return;
    const left = formatDuration(after.minutesLeft);
    const message = playbook().content?.alerts[after.phase];
    if (message) toast(message.replace('{reste}', left));
    // Une cloche double le message : un coup à une heure de la fin, deux à la demi-heure, trois aux dix dernières minutes.
    sound.toll(TIME_ALERTS.indexOf(threshold as (typeof TIME_ALERTS)[number]) + 1, 0.6);
  }

  /** Carte de risque réellement montrée sur le plan. Pendant la crue et les moments de récit, c'est le ciel et l'eau qui se voient : les zones théoriques s'effacent. */
  function shownLayer(): RiskId | null {
    const layer = store.get().settings.hazardLayer as RiskId | null;
    return layer && dicrimRead() && chapter().phase !== 'crise' && !scene ? layer : null;
  }

  /**
   * Garde le chapitre qui vient de s'achever : la partie jouée, d'où son bilan se retrouvera
   * dans le téléphone, et son indice de préparation s'il est meilleur que le précédent.
   */
  function keepRecord(): void {
    const result = flow.assessment();
    const id = store.get().chapterId;
    if (result && id) {
      store.update((state) => withRecord(withResult(state, id, state.chapter), id, result.score));
      deps.stats.event(scoreEvent(id, result.score), `Indice de préparation : ${findChapter(id)?.title ?? id}`);
    }
  }

  /** La mesure d'audience compte la fin du prologue, puis les étapes de chaque chapitre : on voit où les joueurs s'arrêtent. */
  function countPhase(before: Phase, after: Phase): void {
    if (before === 'accueil' && after === 'libre') {
      deps.stats.event('prologue-termine', 'Prologue terminé');
      return;
    }
    const id = store.get().chapterId;
    if (!id || (after !== 'vigilance' && after !== 'crise' && after !== 'bilan')) return;
    deps.stats.event(chapterEvent(id, after), `${findChapter(id)?.title ?? id} : ${after === 'bilan' ? 'terminé' : after}`);
  }

  /** Décerne les badges qui ne tiennent pas à un chapitre, dès qu'ils sont mérités, et le signale sur le téléphone. */
  function awardGlobalBadges(): void {
    const state = store.get();
    const earned = globalBadges({ assets: state.assets, visited: state.visited, places: commune.places.length, finished: Object.keys(state.record) });
    const fresh = earned.filter((id) => !state.badges.includes(id));
    if (fresh.length > 0) store.update((current) => withFresh(withBadges(current, fresh), 'badge', fresh));
  }

  let near: Place | null = null;
  let sectorName = commune.name;
  /** Moment de récit en cours : il remplace, dans la barre et sur la carte, l'état de la phase. */
  let scene: Scene | null = null;

  /** Le temps qu'il fait : celui du récit en cours, sinon celui de la phase. */
  function sky(): SkyId {
    if (scene) return scene.sky;
    const current = chapter();
    const { content, situation } = playbook();
    if (current.phase === 'preparation' && content?.dusk && current.minutesLeft <= content.dusk.minutesLeft) return content.dusk.sky;
    return situation(current.phase).sky;
  }

  // Ce que l'on entend dépend d'où l'on est : la forêt, l'usine, l'église, l'école.
  const forest = commune.grounds.find((ground) => ground.kind === 'foret')?.poly ?? null;
  const plant = commune.grounds.find((ground) => ground.kind === 'industrie')?.poly ?? null;

  // Le feu de forêt : ce qui brûle dépend de ce qui a été débroussaillé. Les maisons, elles, ne font pas partie du combustible.
  const fireFields = new Map<boolean, FireField>();
  function fireField(cleared: boolean): FireField | null {
    const { wildfire } = commune;
    if (!wildfire || !forest) return null;
    let field = fireFields.get(cleared);
    if (!field) {
      field = buildFireField(
        wildfire,
        cleared ? [forest] : [forest, wildfire.clearing],
        commune.buildings.map((building) => building.rect),
      );
      fireFields.set(cleared, field);
    }
    return field;
  }

  /** Niveau du danger montré sur la carte en ce moment : hauteur de la crue, avancée du feu, ou étendue du nuage. */
  let hazardNow = 0;
  const hazardKind = (): 'crue' | 'feu' | 'nuage' | null => playbook().content?.crisis?.hazard ?? null;

  /** Montre le danger du chapitre sur la carte : la crue, le feu, ou le nuage toxique. Les deux autres s'effacent. */
  function showHazard(level: number, immediate = false): void {
    const crisis = playbook().content?.crisis;
    hazardNow = level;
    const kind = crisis?.hazard ?? 'crue';
    // Une clairière débroussaillée ne brûle pas : le feu la contourne.
    const cleared = !crisis?.firebreak || chapter().done.includes(crisis.firebreak);
    if (kind === 'crue') game.setFlood(level, immediate);
    else game.setFlood(0, true);
    if (kind === 'feu') game.setFire(level, fireField(cleared), immediate);
    else game.setFire(0, null, true);
    if (kind === 'nuage') game.setPlume(level, commune.plume ?? null, immediate);
    else game.setPlume(0, null, true);
  }

  /** Hauteur de la crue en cours ; nulle dans les chapitres sans crue. */
  const floodNow = (): number => (hazardKind() === 'crue' ? hazardNow : 0);

  /** Force du feu, pour le son : il enfle en avançant, puis s'éteint une fois fixé. */
  function fireNow(): number {
    if (hazardKind() !== 'feu' || hazardNow <= 0) return 0;
    if (hazardNow > FIRE_SPENT) return Math.max(0, (FIRE_OUT - hazardNow) / (FIRE_OUT - FIRE_SPENT));
    return 0.35 + 0.65 * hazardNow;
  }

  /**
   * Hauteur du joueur au-dessus de la rivière, pour le son. On regarde aussi de
   * part et d'autre : sur le pont, dont le tablier est haut, c'est l'eau juste à
   * côté que l'on entend.
   */
  function heightAboveWater(p: Vec): number {
    return Math.min(elevation.at(p), elevation.at({ x: p.x - 70, y: p.y }), elevation.at({ x: p.x + 70, y: p.y }));
  }

  /** Active ou coupe le son. Le réglage est enregistré avec la partie. */
  function setSound(on: boolean): void {
    store.update((state) => (state.settings.sound === on ? state : { ...state, settings: { ...state.settings, sound: on } }));
  }

  /** Règle le volume, et fait entendre le téléphone à ce volume : le joueur sait ce qu'il vient de choisir. */
  function setVolume(volume: number): void {
    const chosen = clampVolume(volume);
    if (chosen === store.get().settings.volume) return;
    // Le changement d'état règle le son (voir `sync`) : le téléphone vibre déjà au nouveau volume.
    store.update((state) => ({ ...state, settings: { ...state.settings, volume: chosen } }));
    sound.play('message');
  }

  function setLayer(risk: RiskId | null): void {
    store.update((state) => (state.settings.hazardLayer === risk ? state : { ...state, settings: { ...state.settings, hazardLayer: risk } }));
  }

  // ------------------------------------------------------------- Documents
  const booklet = {
    commune,
    elevation,
    overview: game.overview,
    showOnMap: (risk: RiskId) => {
      setLayer(risk);
      toast(`Carte affichée sur le plan : ${RISK_NAMES[risk].toLowerCase()}. Vous pouvez la changer dans le téléphone, application Plan.`);
    },
  };
  /** Les livrets du jeu, par identifiant de document : ils s'ouvrent par-dessus tout le reste. */
  const booklets: Record<string, Booklet> = { dicrim: createDicrimViewer(booklet), 'brochure-usine': createBrochureViewer(booklet) };

  /** Range dans le téléphone les documents que la partie vient de valoir, et le signale sur l'application Documents. */
  function collectDocuments(): void {
    const state = store.get();
    const earned = earnedIn(state);
    const fresh = earned.filter((id) => !state.documents.includes(id));
    if (fresh.length > 0) store.update((current) => withFresh(withDocuments(current, earned), 'document', fresh));
  }

  // ------------------------------------------------------------- Déroulé
  const flow = createFlow({
    getChapter: chapter,
    getContent: () => playbook().content,
    leaveChapter: () => store.update((state) => onlyNews(withChapter(state, leaveChapter(state.chapter, playbook().actions)), ['documents'])),
    setChapter,
    getBadges: () => store.get().badges,
    feedbackBox: () => feedbackBox(findChapter(store.get().chapterId)?.title ?? 'ce chapitre'),
    // Un badge de plus : l'application Chapitres, où sont les badges, le signale.
    addBadges: (ids) =>
      store.update((state) => {
        const fresh = ids.filter((id) => !state.badges.includes(id));
        return fresh.length > 0 ? withFresh(withBadges(state, ids), 'badge', fresh) : state;
      }),
    replay,
    openChapters,
    closePlace: () => placeUi.close(),
    goTo: (placeId) => {
      const place = findPlace(commune, placeId);
      if (place) game.moveTo(place.pos);
    },
    stage: (next) => {
      scene = next;
      sync();
    },
    readBulletin: (bulletin) => phone.read(bulletin, map),
    play: (cue) => sound.play(cue),
    setHazard: showHazard,
    focusOnSource: (south) => {
      const source = commune.plume?.source;
      game.setFocus(source ? { x: source.x, y: source.y + south } : null);
    },
    setFocus: (placeId, south = 0) => {
      const place = placeId ? findPlace(commune, placeId) : undefined;
      game.setFocus(place ? { x: place.pos.x, y: place.pos.y + south } : null);
    },
    focusTarget: map,
    announce,
  });

  /**
   * Commence, ou recommence, un chapitre. Les acquis du prologue, les badges,
   * les lieux visités et les réglages sont conservés ; le récit ouvre le chapitre.
   */
  function begin(chapterId: string): void {
    deps.stats.event(chapterEvent(chapterId, 'commence'), `${findChapter(chapterId)?.title ?? chapterId} : commencé`);
    const next = playbookOf(chapterId, store.get().assets);
    store.update((state) => ({ ...onlyNews(withChapter(state, startChapter(state.chapter, next.actions, next.timing)), ['documents']), chapterId }));
    // Avec sa mission, le maire remet la fiche officielle du risque : elle rejoint les documents du téléphone.
    collectDocuments();
    showHazard(0, true);
    game.setFocus(null);
    flow.begin();
  }

  /** Recommence le chapitre en cours, ou le dernier joué. */
  function replay(): void {
    const id = store.get().chapterId;
    if (id) begin(id);
  }

  /** Le joueur choisit un chapitre dans le téléphone. Renvoie vrai s'il a bien commencé. */
  async function chooseChapter(info: ChapterInfo): Promise<boolean> {
    const { phase } = chapter();
    if (!info.playable || phase === 'accueil') return false;
    // Quitter un chapitre en cours le fait perdre : on le dit avant.
    if (isUnderway(phase)) {
      const confirmed = await confirm({
        title: info.id === store.get().chapterId ? 'Recommencer ce chapitre ?' : 'Changer de chapitre ?',
        message: 'Le chapitre en cours sera abandonné, et sa progression perdue. Vos badges et les lieux découverts sont conservés.',
        confirmLabel: 'Commencer',
      });
      if (!confirmed) return false;
    }
    begin(info.id);
    return true;
  }

  /** Les chapitres se choisissent dans le téléphone, application Chapitres. */
  function openChapters(): void {
    openPhone(map, 'chapitres');
  }

  // ---------------------------------------------------- Découverte guidée
  const guide = createGuide({
    stage: map.parentElement as HTMLElement,
    getProgress: () => store.get().guide,
    setProgress: (progress) => store.update((state) => (state.guide === progress ? state : { ...state, guide: progress })),
    getFacts: () => {
      const { phase, done } = chapter();
      return {
        prologueDone: phase !== 'accueil',
        underway: isTimed(phase),
        mayorMet: done.includes('mairie-accueil'),
        choosing: phase === 'libre' && store.get().chapterId === null,
        near: near !== null,
        stick: deps.isStickShown(),
      };
    },
    targets: { place: promptButton, phone: requireElement<HTMLElement>('button-phone'), mission: requireElement<HTMLElement>('button-mission') },
    announce,
    toast,
    reserveTop: (pixels) => game.setTopInset(pixels),
  });
  /** La découverte ne se montre qu'une fois la partie lancée, et jamais par-dessus une fenêtre. */
  function showGuide(): void {
    guide.setShown(playing && !modalOpen);
  }

  // -------------------------------------------------------------- Fenêtres
  const confirm = createConfirm();
  const helpDialog = createHelpDialog({ replayGuide: () => guide.restart() });

  const placeUi = createPlaceUi({
    commune,
    getChapter: chapter,
    getWater: (place) => ({ depth: elevation.depthAt(place.pos, floodNow()), flood: floodNow() }),
    getReferenceDepth: (place) => elevation.depthAt(place.pos, commune.relief.referenceFlood),
    getExposures: (place) => (dicrimRead() ? exposuresAt(commune, elevation, place.pos).map((risk) => RISK_NAMES[risk]) : null),
    hasKit: (place) => (place.id === 'domicile' ? 'kit' in store.get().assets : null),
    getFinishedChapters: (place) => finishedAt(place.id, Object.keys(store.get().results)).map((info) => info.title),
    getActions: () => playbook().actions,
    getQuestions: () => playbook().questions,
    perform: (action) => setChapter((current) => perform(current, action, playbook().timing)),
    performed: (action) => {
      // Consulter le DICRIM ou prendre la brochure de l'usine, c'est l'ouvrir : le document vient sous les yeux
      // du joueur au moment même du geste. Aucune carte de risque n'est posée d'office sur le plan : c'est lui qui choisit.
      const given = DOCUMENTS.find((document) => 'action' in document.earnedBy && document.earnedBy.action === action.id);
      if (given) booklets[given.id]?.open(null);
      // Le kit d'urgence, une fois préparé, suit le joueur dans les autres chapitres ; préparé hors chapitre, il vaut pour tous.
      const { grants } = action;
      const origin = action.phase === 'libre' ? OFF_CHAPTER : store.get().chapterId;
      if (grants && origin) store.update((state) => withAsset(state, grants, origin));
      // Avec le kit vient sa fiche officielle.
      collectDocuments();
    },
    afterAction: (action) => {
      // Le prologue s'achève avec la lecture du DICRIM : il reste à choisir une mission.
      if (action.endsPhase && chapter().phase === 'libre') {
        placeUi.close();
        // Pendant la découverte guidée, c'est le joueur qui ouvre le téléphone : la bulle le lui montre.
        const progress = store.get().guide;
        if (progress === null || progress.includes('telephone')) openChapters();
        // Une pastille sur l'application Chapitres l'aide à la trouver.
        else store.update((state) => withNews(state, 'chapitres'));
        return;
      }
      void flow.afterAction(action);
    },
  });

  /** Emmène le joueur dans un lieu (le trajet compte), puis l'ouvre. */
  function goTo(place: Place): void {
    game.travelTo(place);
    // Si le trajet a épuisé le temps de la phase, la suite du récit prend la main.
    if (!flow.isBusy()) openPlace(place);
  }


  const mission = createMission({
    commune,
    getChapter: chapter,
    getPlaybook: playbook,
    getPlayer: () => game.position,
    goTo,
    openBilan: () => {
      const id = store.get().chapterId;
      if (id && !flow.isBusy()) phone.openBilan(map, id);
    },
    openChapters,
    replay,
  });

  const legend = createMapLegend({
    getLayer: () => shownLayer(),
    hideLayer: () => setLayer(null),
  });

  /** Rejoue le chapitre en cours de route : la progression du chapitre est perdue, d'où la confirmation. */
  async function replayChapter(): Promise<boolean> {
    // Aucun chapitre en cours : il n'y a rien à rejouer, c'est la liste des chapitres qu'il faut.
    if (!store.get().chapterId || !isUnderway(chapter().phase)) {
      if (chapter().phase === 'bilan') replay();
      else openChapters();
      return true;
    }
    const confirmed = await confirm({
      title: 'Rejouer le chapitre ?',
      message: 'Le chapitre reprend à son début. Vos badges et les lieux découverts sont conservés.',
      confirmLabel: 'Rejouer le chapitre',
    });
    if (confirmed) replay();
    return confirmed;
  }

  async function restart(): Promise<boolean> {
    const confirmed = await confirm({
      title: 'Tout recommencer ?',
      message: 'Les lieux découverts, les badges et le chapitre en cours seront effacés.',
      confirmLabel: 'Tout recommencer',
    });
    if (confirmed) {
      const { reducedMotion, zoom, sound: soundOn, volume, stick, stats } = store.get().settings;
      store.update(() => openedIn(newGame(commune.spawn, { ...DEFAULT_SETTINGS, reducedMotion, zoom, sound: soundOn, volume, stick, stats }), CURRENT_VERSION, true));
      showHazard(0, true);
      game.setFocus(null);
      game.moveTo(commune.spawn);
    }
    return confirmed;
  }

  // ------------------------------------------------- Partie dans un fichier
  /** Une partie en quelques mots, pour qui s'apprête à la reprendre : où elle en est, et ce qu'elle a déjà valu. */
  function describeGame(state: GameState): string {
    const { phase } = state.chapter;
    const title = findChapter(state.chapterId)?.title;
    const parts = [phase === 'accueil' ? 'le prologue en cours' : title && isUnderway(phase) ? `«\u00a0${title}\u00a0» en cours` : 'aucun chapitre en cours'];
    const finished = Object.keys(state.record).length;
    if (finished > 0) parts.push(finished > 1 ? `${finished} chapitres terminés` : '1 chapitre terminé');
    const badges = state.badges.length;
    if (badges > 0) parts.push(badges > 1 ? `${badges} badges` : '1 badge');
    return parts.join(', ');
  }

  /**
   * Remplace la partie en cours par une autre, reprise d'un fichier : le joueur est replacé où elle l'avait laissé.
   * Le récit, lui, reprend ensuite là où elle en était (`flow.resume`), comme à l'ouverture du jeu.
   */
  function replaceGame(next: GameState): void {
    // Comme une partie qui revient : si elle n'a pas vu les nouveautés de cette version, la pastille le dit.
    store.update((state) => openedIn(adoptGame(next, state.settings), CURRENT_VERSION, false));
    walkDebt = 0;
    game.setFocus(null);
    game.moveTo(store.get().player);
    catchUpRecord();
  }

  /** Pourquoi un fichier n'a pas été repris. Dans tous les cas, la partie en cours n'a pas bougé. */
  const FILE_PROBLEMS = {
    invalide: 'Ce fichier n’est pas une partie de Val-d’Aléa, ou il est abîmé. Rien n’a été remplacé.',
    recent: 'Cette partie vient d’une version plus récente du jeu. Rechargez la page pour mettre le jeu à jour, puis réessayez. Rien n’a été remplacé.',
  } as const;

  /** Le joueur a choisi un fichier : s'il contient une partie, et s'il le confirme, elle remplace la partie en cours. */
  async function loadGameFile(file: File): Promise<LoadOutcome> {
    const text = await readFileText(file);
    const result = text === null ? ({ ok: false, reason: 'invalide' } as const) : readGameFile(text, deps.loadContext);
    if (!result.ok) return { done: false, problem: FILE_PROBLEMS[result.reason] };

    // Une partie existe déjà ici : elle va être remplacée, on le dit avant. Sur l'accueil d'un jeu jamais joué, rien à perdre.
    if (playing || deps.hasSave) {
      const confirmed = await confirm({
        title: 'Reprendre cette partie ?',
        message: `Ce fichier contient une partie${result.date ? ` enregistrée le ${formatReleaseDate(result.date)}` : ''} : ${describeGame(result.state)}. Elle remplacera la partie de ce navigateur. Pour garder celle-ci, enregistrez-la d’abord dans un fichier : téléphone, Paramètres puis Réglages.`,
        confirmLabel: 'Reprendre cette partie',
      });
      if (!confirmed) return { done: false, problem: null };
    }

    if (playing) {
      // Depuis le téléphone : il se referme, et le récit reprend là où la partie reprise en était.
      phone.close();
      replaceGame(result.state);
      flow.resume();
    } else {
      // Depuis l'accueil : c'est sa fermeture qui lance la partie, et le récit avec elle.
      replaceGame(result.state);
      startDialog.close();
    }
    toast('Partie reprise depuis le fichier.');
    return { done: true };
  }

  const phone = createPhone({
    commune,
    overview: game.overview,
    paintWater: (ctx) => game.paintWater(ctx),
    getPlayer: () => game.position,
    getSectorName: () => sectorName,
    getState: () => store.get(),
    getBulletins: () => flow.bulletins(),
    // La vigilance crues ne concerne que les chapitres dont l'indicateur est le sien.
    getVigilance: () => {
      const { content, situation } = playbook();
      // La vigilance crues, sauf pour un chapitre qui a son propre indicateur : la Météo des forêts, ou l'alerte de l'usine.
      return content?.hazardInfo || content?.alertInfo ? null : situation(chapter().phase).level;
    },
    getAlert: () => {
      const { content, situation } = playbook();
      const state = situation(chapter().phase);
      return content?.alertInfo ? { ...content.alertInfo, level: state.level, indicator: state.indicator } : null;
    },
    getWeather: () => {
      const { phase } = chapter();
      const now = SKIES[sky()];
      const { content, situation } = playbook();
      // Hors chapitre, et une fois le bilan établi : rien à signaler, ni prévisions ni indicateur de danger.
      const calm = phase === 'accueil' || phase === 'libre' || phase === 'bilan';
      const state = situation(phase);
      return {
        label: now.label,
        icon: now.icon,
        river: state.river,
        forecast: (calm ? undefined : content?.forecast[phase]) ?? [],
        hazard: content?.hazardInfo && !calm ? { ...content.hazardInfo, level: state.level, indicator: state.indicator } : null,
      };
    },
    getPlaceInfo: (place) => ({
      pending: pendingAt(playbook().actions, chapter(), place.id),
      exposed: dicrimRead() ? RISK_IDS.some((risk) => isExposed(commune, elevation, risk, place.pos)) : null,
    }),
    travel: goTo,
    startChapter: chooseChapter,
    getAssessmentOf: (chapterId) => {
      const run = store.get().results[chapterId];
      return run ? assessChapter(chapterId, run) : null;
    },
    getBadgesOf: badgesOf,
    getBadgeGroups: () => BADGE_GROUPS,
    // Ouvrir la page Nouveautés (dans Paramètres), c'est avoir vu celles de la version en cours.
    clearNews: (id) => store.update((state) => (id === 'nouveautes' ? newsSeen(state, CURRENT_VERSION) : withoutNews(state, id))),
    isDicrimRead: dicrimRead,
    getDocuments: () => ({ owned: shelf(store.get().documents), total: DOCUMENTS.length }),
    openDocument: (id) => booklets[id]?.open(null),
    setLayer,
    isReducedMotion: deps.isReducedMotion,
    setReducedMotion: deps.setReducedMotion,
    isStickShown: deps.isStickShown,
    setStick: deps.setStick,
    isStatsOn: () => store.get().settings.stats,
    setStats: (on) => store.update((state) => (state.settings.stats === on ? state : { ...state, settings: { ...state.settings, stats: on } })),
    statsRefusedByBrowser: deps.stats.refusedByBrowser,
    isSoundOn: () => store.get().settings.sound,
    setSound,
    volume: () => store.get().settings.volume,
    setVolume,
    replayChapter,
    restart,
    saveToFile: () => downloadGame(store.get()),
    loadFromFile: loadGameFile,
  });

  const startDialog = createStartDialog({
    hasSave: deps.hasSave,
    persistent: deps.persistent,
    sound: { isOn: () => store.get().settings.sound, set: setSound },
    onContinue: () => startDialog.close(),
    onLoadFile: loadGameFile,
    onNewGame: async () => {
      if (deps.hasSave && !(await restart())) return;
      startDialog.close();
      deps.stats.event('nouvelle-partie', 'Nouvelle partie');
      // Comment se déplacer, au doigt comme au clavier : c'est la première étape de la découverte guidée.
    },
  });
  /** La partie a commencé : l'écran d'accueil est refermé. */
  let playing = false;
  // Une fois l'accueil refermé, on reprend le récit là où il en était.
  startDialog.onClose(() => {
    playing = true;
    showGuide();
    announce(mission.hint().text);
    flow.resume();
  });

  function openPlace(place: Place): void {
    // Pendant un bulletin ou la crue, le récit a la main : on n'ouvre pas de lieu par-dessus.
    if (flow.isBusy()) return;
    store.update((state) => markVisited(state, place.id));
    placeUi.show(place, map);
    guide.did('ouvrir');
  }

  function openPhone(trigger: HTMLElement | null, view: PhoneView = 'accueil'): void {
    if (flow.isBusy()) return;
    phone.open(trigger, view);
  }

  function openPanel(panel: Panel, trigger: HTMLElement | null = map): void {
    if (flow.isBusy()) return;
    if (panel === 'phone') openPhone(trigger);
    else if (panel === 'help') helpDialog.open(trigger);
    else if (panel === 'mission') mission.open(trigger);
    else if (panel === 'legend') legend.open(trigger);
    else openPhone(trigger, 'lieux');
    // Le joueur a ouvert de lui-même le téléphone ou le carnet : la découverte n'a plus à le lui montrer.
    if (panel === 'phone' || panel === 'places') guide.did('telephone');
    else if (panel === 'mission') guide.did('mission');
  }

  // Boutons de la barre : au clavier, le focus revient sur le bouton ; à la souris, sur la carte.
  const onPress = (button: HTMLButtonElement, open: (trigger: HTMLElement) => void): void => {
    button.addEventListener('click', (event) => open(event.detail === 0 ? button : map));
  };
  const bind = (id: string, panel: Panel): void => onPress(requireElement<HTMLButtonElement>(id), (trigger) => openPanel(panel, trigger));
  bind('button-mission', 'mission');
  bind('button-phone', 'phone');
  bind('button-help', 'help');
  bind('button-legend', 'legend');
  layerHide.addEventListener('click', () => {
    setLayer(null);
    map.focus({ preventScroll: true });
  });

  soundButton.addEventListener('click', (event) => {
    const on = !store.get().settings.sound;
    setSound(on);
    announce(on ? 'Son activé.' : 'Son coupé.');
    if (event.detail !== 0) map.focus({ preventScroll: true });
  });
  // Les navigateurs ne laissent le son démarrer qu'après un premier geste du joueur.
  const unlock = (): void => sound.unlock();
  window.addEventListener('pointerup', unlock, { once: true, capture: true });
  window.addEventListener('keydown', unlock, { once: true, capture: true });

  // Un « retour » du navigateur ne quitte pas le jeu sans prévenir.
  guardBack(() =>
    confirm({
      title: 'Quitter le jeu ?',
      message: deps.persistent
        ? 'Votre partie est enregistrée dans ce navigateur : vous la retrouverez en revenant sur cette page.'
        : "Votre navigateur bloque l'enregistrement : la partie en cours sera perdue.",
      confirmLabel: 'Quitter',
      cancelLabel: 'Rester',
      preferCancel: true,
    }),
  );
  // Fermer l'onglet, recharger ou partir vers un autre site : c'est le navigateur qui pose la question, à sa façon.
  guardUnload(() => playing);
  // Le temps qu'il fait et la vigilance ouvrent leur application, dans le téléphone.
  onPress(weatherChip, (trigger) => openPhone(trigger, 'meteo'));
  // L'indicateur de danger ouvre l'application qui en parle, sur la bonne partie : la vigilance dans la Météo, ou les Messages.
  onPress(vigilanceChip, (trigger) => openPhone(trigger, playbook().content?.hazardApp === 'messages' ? 'messages' : 'vigilance'));

  promptButton.addEventListener('click', () => {
    if (near) openPlace(near);
  });

  // -------------------------------------------------------------------- Zoom
  const zoomButton = (button: HTMLButtonElement, step: number): void => {
    button.addEventListener('click', (event) => {
      // Un bouton en butée reste focalisable (il ne « disparaît » pas sous le clavier), mais ne fait rien.
      if (button.getAttribute('aria-disabled') !== 'true') game.setZoom(game.zoomLevel + step);
      if (event.detail !== 0) map.focus({ preventScroll: true });
    });
  };
  zoomButton(zoomIn, 1);
  zoomButton(zoomOut, -1);

  function showZoom(level: number): void {
    zoomIn.setAttribute('aria-disabled', String(level >= ZOOM_LEVELS.length - 1));
    zoomOut.setAttribute('aria-disabled', String(level <= 0));
  }
  showZoom(game.zoomLevel);

  // ------------------------------------------------------- Barre d'état
  let shownPhase: Phase | null = null;
  let shownSky: SkyId | null = null;
  let shownSound: boolean | null = null;
  let shownVolume: number | null = null;

  /** Reporte l'état du jeu sur la barre et sur la carte. Appelé à chaque changement. */
  function sync(): void {
    const state = store.get();
    const current = state.chapter;

    // Le chapitre en cours : son nom, ou ce qui tient lieu de chapitre avant d'en avoir choisi un.
    const info = current.phase === 'accueil' || current.phase === 'libre' ? undefined : findChapter(state.chapterId);
    if (info) chapterText.textContent = info.title;
    else chapterText.textContent = current.phase === 'accueil' ? 'Prologue' : 'Aucun chapitre en cours';

    const situation = playbook().situation(current.phase);
    const level = scene?.vigilance ?? situation.level;
    vigilanceChip.dataset.level = level;
    // Pendant un moment de récit, l'indicateur suit le récit ; sinon, il dit l'état de la phase.
    setText(vigilanceText, scene ? (playbook().content?.levels[scene.vigilance] ?? situation.indicator) : situation.indicator);

    // Pendant la vigilance, le danger grandit avec l'heure : le feu gagne du terrain pendant que le joueur s'active.
    if (current.phase === 'vigilance' && !scene && !flow.isBusy()) {
      const level = flow.hazardLevel();
      if (level !== hazardNow) showHazard(level);
    }

    const now = sky();
    if (now !== shownSky) {
      shownSky = now;
      weatherIcon.replaceChildren(icon(SKIES[now].icon));
      weatherText.textContent = SKIES[now].label;
      weather.set(now);
    }

    // Le son : son réglage, et une ambiance qui suit le ciel, la distance à la rivière et la crue.
    const soundOn = state.settings.sound;
    if (soundOn !== shownSound) {
      shownSound = soundOn;
      sound.setEnabled(soundOn);
      soundButton.setAttribute('aria-pressed', String(soundOn));
      soundIcon.replaceChildren(icon(soundOn ? 'son' : 'muet'));
    }
    // Le volume, quand il vient d'ailleurs que du réglage : une partie reprise, une partie recommencée.
    if (state.settings.volume !== shownVolume) {
      shownVolume = state.settings.volume;
      sound.setVolume(shownVolume);
    }
    sound.setMix(
      mixOf({
        sky: SKIES[now],
        height: heightAboveWater(state.player),
        flood: floodNow(),
        toForest: forest ? distToPolygon(state.player, forest) : Infinity,
        toPlant: plant ? distToPolygon(state.player, plant) : Infinity,
        fire: fireNow(),
      }),
    );

    // Le bandeau de mission : pendant un moment de récit, il dit où l'on en est ;
    // le reste du temps, quoi faire ensuite, avec l'heure et l'avancement.
    setText(objective, scene?.caption ?? mission.hint().text);
    const time = scene ? null : clockParts(current, playbook().timing);
    clock.hidden = time === null;
    if (time !== null && isTimed(current.phase)) {
      clockDay.textContent = `${time.day}, `;
      clockText.textContent = `${time.hour} — reste ${formatDuration(current.minutesLeft)}`;
      const share = current.minutesLeft / playbook().timing[current.phase].minutes;
      clockBar.style.width = `${Math.round(share * 100)}%`;
      // Le temps qui presse se lit dans le texte ; la couleur ne fait que le souligner.
      clock.dataset.urgent = String(current.minutesLeft <= 60);
    }
    const done = scene ? null : mission.progress();
    progress.hidden = done === null;
    if (done) progress.replaceChildren(`${done.done} sur ${done.total}`, h('span', { class: 'sr-only' }, ' gestes accomplis'));

    // Pastille du téléphone : le nombre d'applications où une nouveauté attend.
    const news = state.news.length;
    phoneNews.hidden = news === 0;
    if (news > 0) phoneNews.replaceChildren(h('span', { 'aria-hidden': 'true' }, String(news)), h('span', { class: 'sr-only' }, news > 1 ? ` — ${news} nouveautés` : ' — 1 nouveauté'));

    if (shownPhase !== null && shownPhase !== current.phase) {
      announce(playbook().objective(current.phase));
      // Les messages de la phase précédente (« le temps presse ») n'ont plus lieu d'être.
      toasts.replaceChildren();
    }
    shownPhase = current.phase;

    // La carte de risque posée sur le plan est nommée sur la carte elle-même : on sait ce qu'on regarde.
    const layer = shownLayer();
    game.setHazardLayer(layer);
    layerChip.hidden = layer === null;
    if (layer) layerName.textContent = RISK_NAMES[layer].toLowerCase();
    guide.refresh();
    game.invalidate();
  }
  /** Une partie terminée avant que les indices ne soient retenus : on rattrape le sien. */
  function catchUpRecord(): void {
    if (chapter().phase === 'bilan' && !(store.get().chapterId! in store.get().record)) keepRecord();
  }
  catchUpRecord();
  // Les badges de toute la partie se gagnent à tout moment : un lieu visité, un kit préparé, un chapitre achevé.
  store.subscribe(awardGlobalBadges);
  awardGlobalBadges();
  store.subscribe(sync);
  sync();

  // Temps de trajet : il s'accumule par fractions de minute et se décompte par minutes entières.
  let walkDebt = 0;

  return {
    setNearPlace(place) {
      near = place;
      prompt.hidden = place === null;
      guide.refresh();
      if (place) {
        promptName.textContent = place.name;
        const pending = pendingAt(playbook().actions, chapter(), place.id);
        announce(`${place.name}. ${pending > 0 ? `${pending > 1 ? `${pending} gestes possibles` : '1 geste possible'}. ` : ''}Appuyez sur Entrée pour ouvrir.`);
      }
    },
    setSector(sector) {
      sectorName = sector?.name ?? 'Campagne';
      sectorLabel.textContent = sectorName;
      // Si un lieu vient d'être annoncé, on ne le recouvre pas par l'annonce du secteur.
      if (near === null) announce(`Secteur : ${sectorName}.`);
    },
    openPlace,
    openPanel,
    walked(units) {
      guide.walked(units);
      if (!isTimed(chapter().phase)) {
        walkDebt = 0;
        return;
      }
      walkDebt += units * MINUTES_PER_UNIT;
      if (walkDebt < 1) return;
      const minutes = Math.floor(walkDebt);
      walkDebt -= minutes;
      setChapter((current) => spend(current, minutes));
      flow.check();
    },
    // Pendant un moment de récit, la carte ne réclame rien : les gestes de la phase qui s'ouvre attendront.
    pendingAt: (placeId) => (scene ? 0 : pendingAt(playbook().actions, chapter(), placeId)),
    zoomChanged(level) {
      showZoom(level);
      store.update((state) => (state.settings.zoom === level ? state : { ...state, settings: { ...state.settings, zoom: level } }));
      announce(`Zoom : niveau ${level + 1} sur ${ZOOM_LEVELS.length}.`);
    },
    showStart() {
      startDialog.open(map);
    },
  };
}
