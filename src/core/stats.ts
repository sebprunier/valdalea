/**
 * La mesure d'audience, anonyme : combien de visites, combien de parties commencent et finissent chaque chapitre.
 *
 * Le jeu appelle lui-même l'adresse de comptage de GoatCounter (son « pixel »), sans charger de script venu
 * d'ailleurs. Rien n'est déposé dans le navigateur ; GoatCounter n'enregistre ni l'adresse IP ni le navigateur
 * complet, seulement des compteurs. Le joueur peut couper la mesure dans les réglages ; un navigateur qui demande
 * à ne pas être suivi n'est pas compté. Sans DOM.
 */

/** Un comptage : la visite (l'ouverture du jeu), ou un événement de la partie. */
export interface Hit {
  /** `/` pour la visite ; pour un événement, son nom (qui ne commence pas par `/`). */
  path: string;
  title: string;
  event: boolean;
  /** « largeur,hauteur,échelle » de l'écran. */
  screen?: string;
  /** D'où vient le visiteur : une adresse sans ses paramètres. */
  referrer?: string;
}

/** L'adresse à appeler pour compter, d'après la documentation du pixel de GoatCounter (`p`, `t`, `e`, `s`, `r`, `rnd`). */
export function countUrl(endpoint: string, hit: Hit, rnd: string): string {
  const params = new URLSearchParams({ p: hit.path, t: hit.title });
  if (hit.event) params.set('e', 'true');
  if (hit.screen) params.set('s', hit.screen);
  if (hit.referrer) params.set('r', hit.referrer);
  // Ignoré par GoatCounter : empêche seulement le navigateur de resservir une réponse en cache.
  params.set('rnd', rnd);
  return `${endpoint}?${params.toString()}`;
}

/** Une adresse de provenance, sans ce qui pourrait dire quelque chose du visiteur : ni paramètres, ni ancre. */
export function cleanReferrer(referrer: string): string | undefined {
  if (!referrer) return undefined;
  try {
    const url = new URL(referrer);
    return `${url.origin}${url.pathname}`;
  } catch {
    return undefined;
  }
}

export interface CountContext {
  /** Le jeu publié, pas le serveur de développement. */
  production: boolean;
  hostname: string;
  /** Le réglage du joueur. */
  enabled: boolean;
  /** Le navigateur demande à ne pas être suivi (Do Not Track, Global Privacy Control). */
  doNotTrack: boolean;
  /** L'adresse de comptage ; `null` tant qu'aucun service n'est configuré. */
  endpoint: string | null;
}

/** Compter, ou non : seulement le jeu publié, sur son domaine, si le joueur ne l'a pas refusé, et si son navigateur ne le refuse pas. */
export function mayCount(context: CountContext): boolean {
  const local = /^(localhost|127\.0\.0\.1|\[::1\]|::1)$/.test(context.hostname) || context.hostname.endsWith('.localhost') || context.hostname.endsWith('.test');
  return context.production && !local && context.enabled && !context.doNotTrack && context.endpoint !== null;
}

/** Les étapes d'un chapitre que l'on compte : on y voit où les joueurs s'arrêtent. */
export type ChapterStep = 'commence' | 'vigilance' | 'crise' | 'bilan';

/** Le nom d'un événement de chapitre : « chapitre-automne-commence ». */
export function chapterEvent(chapterId: string, step: ChapterStep): string {
  return `chapitre-${chapterId}-${step}`;
}

/** L'indice de préparation d'un bilan, par tranche de 25 : assez pour voir si l'on apprend, sans suivre personne. */
export function scoreEvent(chapterId: string, score: number): string {
  const low = Math.min(75, Math.max(0, Math.floor(score / 25) * 25));
  return `chapitre-${chapterId}-indice-${low}-${low === 75 ? 100 : low + 24}`;
}
