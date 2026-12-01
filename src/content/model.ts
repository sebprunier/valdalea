import type { CharacterId } from './personnages';
import sourcesData from './sources.json';

/**
 * Formes des contenus de prévention.
 *
 * Règle du projet : toute consigne de sécurité affichée dans le jeu reprend une
 * source officielle, citée par son identifiant dans `sources.json` et relue sur
 * la page d'origine. Les scènes et dialogues, eux, sont de la fiction.
 */

export interface Source {
  titre: string;
  editeur: string;
  url: string;
  /** Date de la dernière relecture de la page, au format AAAA-MM-JJ. */
  consulte: string;
  /** La page refuse les lectures automatiques : elle se relit à la main, dans un navigateur. */
  manuel?: boolean;
}

export const SOURCES: Record<string, Source> = sourcesData;

/**
 * Phase où un geste est proposé. `libre` : hors chapitre, quand on veut — avant
 * d'en choisir un, ou une fois son bilan établi.
 */
export type ActionPhase = 'accueil' | 'libre' | 'preparation' | 'vigilance';

/**
 * Ce que le joueur garde d'un chapitre à l'autre. Le kit d'urgence sert pour
 * tous les risques : on le prépare une fois, dans le premier chapitre joué, quel
 * qu'il soit ; dans les suivants, on le vérifie.
 */
export const ASSET_IDS = ['kit'] as const;
export type AssetId = (typeof ASSET_IDS)[number];

/** Un geste de prévention que le joueur peut accomplir dans un lieu. */
export interface ActionDef {
  id: string;
  /** Identifiant du lieu où l'action se déroule. */
  place: string;
  /** Phase du chapitre pendant laquelle l'action est proposée. */
  phase: ActionPhase;
  /** Durée, en minutes de jeu. */
  minutes: number;
  /** Action de préparation indispensable : sans elle, l'action reste impossible. */
  requires?: string;
  /** Durée réduite si l'action de préparation indiquée a été faite. */
  eased?: { by: string; minutes: number };
  /** Questions à traiter pour accomplir l'action (composition du kit, par exemple). */
  questions?: string[];
  /** Mettre fin à la phase en cours une fois l'action accomplie. */
  endsPhase?: boolean;
  /** Action de pur récit (finir la journée) : elle ne porte aucune consigne, donc aucune source. */
  narrative?: boolean;
  /** Mots du lexique expliqués avec ce geste. */
  lexicon?: string[];
  /** Illustration du geste : le repère de crue, montré une fois lu ; le terrain à débroussailler, sur lequel on agit. */
  figure?: 'repere' | 'debroussaillement';
  /** Libellé du bouton qui accomplit le geste, quand « Le faire » ne dit pas assez bien ce qui va se passer. */
  go?: string;
  /** Ce que ce geste laisse au joueur pour la suite de la partie : le kit d'urgence, une fois préparé. */
  grants?: AssetId;
  /** Le même geste quand le joueur a déjà cet acquis, obtenu dans un autre chapitre : on ne prépare pas deux fois son kit, on le vérifie. */
  owned?: Partial<Pick<ActionDef, 'title' | 'why' | 'who' | 'done' | 'minutes' | 'questions' | 'sources'>>;
  title: string;
  /** Pourquoi ce geste compte. */
  why: string;
  /** Qui en a la charge. */
  who: string;
  /** Ce qui se passe une fois le geste accompli. */
  done: string;
  /** Le personnage avec qui le geste se fait : son portrait accompagne le résultat ; son portrait inquiet, quand le geste est de ceux de l'alerte. */
  speaker?: CharacterId;
  /** Message affiché quand l'action préalable manque. */
  locked?: string;
  sources: string[];
}

export interface Choice {
  id: string;
  label: string;
  correct: boolean;
  /** Conséquence ou explication propre à ce choix. */
  outcome?: string;
}

/** Une question à choix, ou une situation de crise à trancher. */
export interface Question {
  id: string;
  /** Mise en situation, lue avant la question. */
  context?: string;
  /**
   * Le personnage que la mise en situation fait parler ou agir : son portrait l'accompagne. Dans une question de
   * préparation, son portrait de tous les jours ; dès que l'alerte est donnée et dans une décision de crise, son
   * portrait inquiet.
   */
  speaker?: CharacterId;
  prompt: string;
  /** Plusieurs réponses à cocher. */
  multiple?: boolean;
  choices: Choice[];
  /** Ce qu'il faut retenir, d'après les sources. */
  lesson: string;
  sources: string[];
}

/** Situation de crise : une question, et l'état du danger sur la carte à ce moment-là. */
export interface Situation extends Question {
  /** Lieu où la décision se prend, quand la crise fait se déplacer le joueur (une évacuation) ; sinon, le lieu de la crise. */
  at?: string;
  /** Niveau du danger : hauteur de la crue, en mètres au-dessus du niveau normal de la rivière ; avancée du feu ou étendue du nuage, de 0 à 1 (au-delà, le feu est fixé, le nuage se dissipe). */
  hazard: number;
}

/** Ce que les règles du bilan peuvent lire du chapitre joué. */
export interface ChapterView {
  /** L'action a été accomplie. */
  did(actionId: string): boolean;
  /** La question ou la situation a reçu la bonne réponse. */
  right(questionId: string): boolean;
}

export type StakeLevel = 0 | 1 | 2;

/** Un enjeu du territoire, évalué dans le bilan : 0 touché, 1 en partie protégé, 2 protégé. */
export interface StakeDef {
  id: string;
  title: string;
  assess(view: ChapterView): StakeLevel;
  /** Le personnage dont cet enjeu raconte le sort : son portrait accompagne le récit, inquiet tant qu'il n'est pas tout à fait protégé. */
  character?: CharacterId;
  /** Récit du dénouement pour chacun des trois niveaux. */
  outcomes: [string, string, string];
  /** Ce qu'il fallait savoir. */
  lesson: string;
  sources: string[];
}

export interface BadgeDef {
  id: string;
  title: string;
  description: string;
  earned(view: ChapterView): boolean;
}

/** Niveaux de la vigilance crues. */
export type VigilanceLevel = 'verte' | 'jaune' | 'orange' | 'rouge';

/** Le temps qu'il fait, tel que la carte le montre. */
export type SkyId = 'sec' | 'soir' | 'nuit-pluie' | 'pluie' | 'forte-pluie' | 'eclaircie' | 'canicule' | 'fumee' | 'froid';

/**
 * Un moment de récit entre deux phases : il laisse au joueur le temps de voir
 * la situation changer avant qu'une alerte n'arrive. Fiction pure, sans consigne.
 */
export interface StoryCard {
  id: string;
  /** Jour et heure du récit. */
  when: string;
  title: string;
  /** Le personnage dont on rapporte les paroles : son portrait accompagne le récit. Seulement dans les moments calmes : les récits de l'alerte et le dénouement n'en ont pas. */
  speaker?: CharacterId;
  paragraphs: string[];
  /** Premier paragraphe quand la phase précédente s'est achevée faute de temps. */
  late?: string;
  /** Libellé du bouton qui fait avancer le récit. */
  next: string;
  /** Signal sonore de ce moment : le téléphone qui vibre, l'alerte, ou la sirène. */
  sound?: 'message' | 'alerte' | 'sirene';
  /** Ce que montrent la carte et la barre d'état pendant ce moment. */
  sky: SkyId;
  vigilance: VigilanceLevel;
}

export interface Bulletin {
  id: string;
  /**
   * Ce qu'il est, et donc où le téléphone le range : un message (la mairie écrit au réserviste) et une alerte
   * (FR-Alert) vont dans les Messages ; un bulletin de vigilance (Vigicrues), dans l'application Météo.
   */
  kind: 'message' | 'alerte' | 'vigilance';
  /** Émetteur affiché en tête du message. */
  from: string;
  title: string;
  paragraphs: string[];
  /** Consignes à puces, reprises de la source. */
  advice?: string[];
  sources: string[];
}

/** Un temps du récit qui ouvre une phase : un moment raconté, ou un message reçu. */
export type Beat =
  | {
      tell: StoryCard;
      /** Niveau du danger que la carte montre à partir de ce moment. */
      hazard?: number;
    }
  | {
      bulletin: Bulletin;
      /** Niveau que prend l'indicateur pendant la lecture. Sans lui, la barre d'état montre déjà la phase qui commence. */
      vigilance?: VigilanceLevel;
    };

/**
 * La seconde moitié d'un chapitre : la vigilance, la crise et son bilan. Le
 * déroulé (`ui/flow`) est le même pour tous les risques ; ce script lui dit quoi
 * raconter, quoi montrer sur la carte et comment juger le résultat.
 */
export interface CrisisScript {
  /** Ce que la carte met en scène : la crue de la rivière, le feu de forêt, ou le nuage toxique. */
  hazard: 'crue' | 'feu' | 'nuage';
  /** Nom de la crise dans le titre des décisions : « La crue », « Le feu ». */
  name: string;
  /** Lieux où se trouve le joueur quand la vigilance commence, puis pendant la crise. */
  places: { vigilance: string; crise: string };
  /**
   * Décalage vers le sud, en unités monde, du point que la caméra vise pendant les
   * séquences. La fenêtre du récit occupe le bas de l'écran : on règle ainsi ce
   * qui reste visible au-dessus d'elle (le quai et la rivière, ou la forêt).
   */
  lookSouth: number;
  /**
   * Pendant le récit qui ouvre la vigilance, la caméra vise le lieu où se trouve le joueur. Quand le danger naît
   * ailleurs (la fuite, à l'usine), elle vise plutôt son origine : c'est ce que demande ce réglage.
   */
  watchSource?: boolean;
  /** Récit d'entrée en vigilance. */
  vigilance: Beat[];
  /** Ce qui est annoncé quand le joueur reprend la main, au début de la vigilance. */
  ready: string;
  /** Récit d'entrée en crise, avant les décisions. */
  onset: Beat[];
  situations: Situation[];
  /** Le dénouement, raconté avant le bilan. */
  ending: StoryCard;
  /** Niveau du danger sur la carte : du début à la fin de la vigilance, au dénouement, puis une fois le bilan établi. */
  levels: { vigilance: readonly [number, number]; ending: number; after: number };
  /** Pour le feu : le geste qui, accompli, épargne la clairière. Sans lui, elle brûle avec le reste. */
  firebreak?: string;
  stakes: StakeDef[];
  badges: BadgeDef[];
  bilan: { title: string; lead: string };
}

/** Horaires des phases où le temps est compté : durée, jour, mois et heure de début. */
export type ChapterTiming = Record<'preparation' | 'vigilance', { minutes: number; day: string; month: string; startsAt: number }>;

/** Phases d'un chapitre, une fois le prologue passé. */
export type ChapterPhase = 'preparation' | 'vigilance' | 'crise' | 'bilan';

/**
 * Ce qui fait un chapitre, vu du jeu : ses gestes, ses horaires, ce que la barre
 * d'état et le téléphone en montrent. Les règles (`core/chapter`) et l'interface
 * sont les mêmes pour tous ; seul ce contenu change.
 */
export interface ChapterContent {
  id: string;
  /** Gestes du chapitre, prologue non compris. */
  actions: ActionDef[];
  questions: Question[];
  /** La mission de chaque phase, telle que le carnet la formule. */
  objectives: Record<ChapterPhase, string>;
  /**
   * Ce que la barre d'état et la carte montrent à chaque phase : le niveau de danger, son libellé, le temps qu'il
   * fait. Une fois le bilan établi, tout revient à la normale : la barre affiche la même chose que hors chapitre.
   */
  situation: Record<Exclude<ChapterPhase, 'bilan'>, { level: VigilanceLevel; indicator: string; sky: SkyId; river: string }>;
  /** Libellé de l'indicateur de danger pour chaque niveau, tel que la barre d'état l'affiche pendant le récit. */
  levels: Record<VigilanceLevel, string>;
  /** Prévisions de l'application Météo. Fiction : elles annoncent le récit. Après le bilan, il n'y en a plus. */
  forecast: Partial<Record<Exclude<ChapterPhase, 'bilan'>, Array<{ when: string; icon: 'soleil' | 'nuage' | 'pluie' | 'eclaircie'; text: string }>>>;
  timing: ChapterTiming;
  /** Baisse de la lumière en fin de préparation, quand la journée s'achève à la nuit. */
  dusk: { minutesLeft: number; sky: SkyId } | null;
  /** Le moment de récit qui ouvre le chapitre : la mission confiée par le maire. */
  opening: StoryCard;
  /** Comment le carnet nomme chaque phase minutée : « la journée », « la matinée »… */
  period: Record<'preparation' | 'vigilance', string>;
  /** Message « le temps presse » de chaque phase minutée ; `{reste}` y est remplacé par le temps restant. */
  alerts: Record<'preparation' | 'vigilance', string>;
  /** Application du téléphone qu'ouvre l'indicateur de danger. */
  hazardApp: 'meteo' | 'messages';
  /** Ce qu'est cet indicateur, d'après sa source officielle : affiché dans l'application Météo. */
  hazardInfo?: { title: string; text: string; sources: string[] };
  /**
   * Pour un risque sans échelle de vigilance (l'accident industriel) : ce qu'est son alerte, d'après sa source
   * officielle. L'application Messages l'affiche en tête, avec l'alerte en cours.
   */
  alertInfo?: { title: string; text: string; sources: string[] };
  /** La vigilance, la crise et le bilan. Sans ce script, seule la préparation du chapitre existe : la suite est en cours d'écriture. */
  crisis?: CrisisScript;
  /** Pour un chapitre sans suite : le moment de récit qui l'annonce. */
  toBeContinued?: StoryCard;
}
