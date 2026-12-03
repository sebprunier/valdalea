/**
 * La découverte guidée du jeu, au fil du prologue : quelques étapes courtes, chacune validée par le geste qu'elle
 * montre (se déplacer, ouvrir un lieu, ouvrir le carnet de mission, ouvrir le téléphone), jamais par un bouton
 * « Suivant ». Le joueur peut la passer à tout moment, et la revoir depuis l'aide.
 *
 * Ici, seulement l'enchaînement des étapes : ce que chacune dit et montre est dans `ui/guide`. Sans DOM.
 */

/** Les étapes, dans l'ordre où elles se présentent à une nouvelle partie. */
export const GUIDE_STEPS = ['deplacer', 'ouvrir', 'mission', 'telephone'] as const;
export type GuideStep = (typeof GUIDE_STEPS)[number];

/**
 * Où en est la découverte : les étapes dont le geste a été fait. `null` : elle est terminée, ou le joueur l'a
 * passée ; c'est aussi l'état d'une partie commencée avant qu'elle n'existe, qui ne la voit pas d'office.
 */
export type GuideProgress = GuideStep[] | null;

/** Ce que la découverte a besoin de savoir de la partie. */
export interface GuideFacts {
  /** Le prologue est fini : le maire rencontré, le DICRIM lu. */
  prologueDone: boolean;
  /** Un chapitre est en cours, avec des gestes à accomplir. */
  underway: boolean;
}

/** Distance à parcourir, en unités de la carte, pour que « se déplacer » soit acquis : quelques pas ne suffisent pas. */
export const GUIDE_WALK = 150;

/** Une nouvelle partie : rien n'est encore fait. */
export const newGuide = (): GuideProgress => [];

function eligible(step: GuideStep, done: readonly GuideStep[], facts: GuideFacts): boolean {
  switch (step) {
    case 'deplacer':
      return true;
    // On ouvre un lieu après s'en être approché.
    case 'ouvrir':
      return done.includes('deplacer');
    // Le carnet de mission dit où aller : il vient juste après le premier lieu ouvert, car ce n'est pas toujours la
    // mairie (le pont, juste à côté, n'a rien à proposer pendant le prologue). Pendant le prologue, donc, ou dans un
    // chapitre ; pas entre les deux, quand il n'y a qu'un chapitre à choisir : c'est alors le tour du téléphone.
    case 'mission':
      return !facts.prologueDone || facts.underway;
    // Le téléphone sert à choisir son premier chapitre : pas avant la fin du prologue.
    case 'telephone':
      return facts.prologueDone;
  }
}

/** L'étape à montrer maintenant. `null` : rien pour l'instant (la suite viendra plus tard dans la partie), ou plus rien du tout. */
export function guideStep(progress: GuideProgress, facts: GuideFacts): GuideStep | null {
  if (progress === null) return null;
  return GUIDE_STEPS.find((step) => !progress.includes(step) && eligible(step, progress, facts)) ?? null;
}

/**
 * Le joueur vient de faire le geste d'une étape, qu'elle lui ait été montrée ou non : qui ouvre le téléphone de
 * lui-même n'a pas besoin qu'on le lui montre. La dernière étape faite, la découverte est terminée.
 */
export function guideDid(progress: GuideProgress, step: GuideStep): GuideProgress {
  if (progress === null || progress.includes(step)) return progress;
  const done = GUIDE_STEPS.filter((other) => other === step || progress.includes(other));
  return done.length === GUIDE_STEPS.length ? null : done;
}

/** Rang d'une étape, à partir de 1 : « 2 sur 4 ». */
export const guideRank = (step: GuideStep): number => GUIDE_STEPS.indexOf(step) + 1;

/** Relit la progression d'une sauvegarde. Tout ce qui n'est pas une liste d'étapes connues vaut « terminée ». */
export function readGuide(data: unknown): GuideProgress {
  if (!Array.isArray(data)) return null;
  const done = GUIDE_STEPS.filter((step) => data.includes(step));
  return done.length === GUIDE_STEPS.length ? null : done;
}
