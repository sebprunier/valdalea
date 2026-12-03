import { GUIDE_STEPS, GUIDE_WALK, guideDid, guideRank, guideStep, newGuide, type GuideFacts, type GuideProgress, type GuideStep } from '../core/guide';
import { h, isTouchScreen } from './dom';
import { arrowKeys, keys } from './screens';

/**
 * La découverte guidée, à l'écran : une bulle à la fois, près de ce qu'elle montre (le bouton du lieu, le
 * téléphone, la barre de mission), qui est mis en évidence. Le jeu reste jouable : la bulle ne prend pas le focus,
 * ne bloque rien, et s'efface dès qu'une fenêtre s'ouvre. Chaque étape passe quand le joueur a fait le geste.
 *
 * Accessibilité : chaque étape est annoncée aux lecteurs d'écran ; la mise en évidence est un contour, pas une
 * couleur seule ; rien ne bouge et rien n'est chronométré.
 */

export interface GuideDeps {
  /** La zone de la carte : la bulle s'y place. */
  stage: HTMLElement;
  getProgress(): GuideProgress;
  setProgress(progress: GuideProgress): void;
  getFacts(): GuideFacts & {
    /** Le maire a été rencontré. */
    mayorMet: boolean;
    /** Le prologue vient de finir : aucun chapitre n'a encore été choisi. */
    choosing: boolean;
    /** Le joueur est devant un lieu : son bouton est à l'écran. */
    near: boolean;
    /** La manette de déplacement est affichée (écran tactile). */
    stick: boolean;
  };
  /** Ce que chaque étape montre du doigt. */
  targets: { place: HTMLElement; phone: HTMLElement; mission: HTMLElement };
  announce(message: string): void;
  toast(message: string): void;
  /** La bulle occupe cette hauteur en haut de la carte (0 : aucune) : ce qui s'y dessine lui laisse la place. */
  reserveTop(pixels: number): void;
}

export interface Guide {
  /** Le joueur vient de faire le geste de cette étape. */
  did(step: GuideStep): void;
  /** Le joueur vient de parcourir cette distance. */
  walked(units: number): void;
  /** L'état du jeu a changé : la bulle se met à jour. */
  refresh(): void;
  /** Rien ne s'affiche tant que la partie n'a pas commencé, ni par-dessus une fenêtre. */
  setShown(shown: boolean): void;
  /** Reprend la découverte à son début (depuis l'aide). */
  restart(): void;
  /** L'étape en cours, s'il y en a une. */
  current(): GuideStep | null;
}

interface StepView {
  /** Le texte de la bulle, avec ses touches. */
  content: Array<Node | string>;
  /** Le même texte, tel qu'il est annoncé aux lecteurs d'écran. */
  spoken: string;
  /** L'élément montré ; `null` quand l'étape parle de la carte elle-même. */
  target: HTMLElement | null;
  /** Où se place la bulle par rapport à lui. */
  side: 'haut' | 'bas';
}

export function createGuide(deps: GuideDeps): Guide {
  const label = h('p', { class: 'guide__step' });
  const text = h('p', { class: 'guide__text' });
  const skip = h('button', { type: 'button', class: 'guide__skip' }, 'Passer la découverte');
  const arrow = h('span', { class: 'guide__arrow', 'aria-hidden': 'true' });
  const bubble = h('aside', { class: 'guide', 'aria-label': 'Découverte du jeu', hidden: true }, arrow, label, text, skip);
  deps.stage.append(bubble);

  let shown = false;
  let walkedSoFar = 0;
  /** Ce qui est à l'écran : l'étape, et sa variante (devant un lieu ou non), pour ne rien réécrire sans raison. */
  let displayed: string | null = null;
  let announced: GuideStep | null = null;
  let highlighted: HTMLElement | null = null;

  function view(step: GuideStep): StepView {
    const facts = deps.getFacts();
    const touch = isTouchScreen();
    switch (step) {
      case 'deplacer':
        if (touch) {
          const how = facts.stick ? 'touchez la carte, ou poussez la manette, en bas de l’écran' : 'touchez la carte : le personnage s’y rend par les rues. Gardez le doigt appuyé et glissez pour le diriger';
          return { content: [`Pour vous déplacer, ${how}.`], spoken: `Pour vous déplacer, ${how}.`, target: null, side: 'haut' };
        }
        return {
          content: ['Pour vous déplacer : ', arrowKeys(), ' ou ', keys('Z', 'Q', 'S', 'D'), ', ou cliquez un point de la carte.'],
          spoken: 'Pour vous déplacer : les flèches du clavier, ou Z, Q, S, D, ou cliquez un point de la carte.',
          target: null,
          side: 'haut',
        };
      case 'ouvrir': {
        if (facts.near) {
          if (touch) {
            const sentence = 'Vous êtes devant un lieu. Pour l’ouvrir, touchez ce bouton, ou son repère sur la carte.';
            return { content: [sentence], spoken: sentence, target: deps.targets.place, side: 'bas' };
          }
          return {
            content: ['Vous êtes devant un lieu. Pour l’ouvrir : ', keys('Entrée'), ', ou ce bouton.'],
            spoken: 'Vous êtes devant un lieu. Pour l’ouvrir : la touche Entrée, ou ce bouton.',
            target: deps.targets.place,
            side: 'bas',
          };
        }
        const sentence = facts.mayorMet
          ? 'Approchez-vous d’un lieu : une pastille le signale sur la carte, et son nom apparaît en bas de l’écran.'
          : 'Le maire vous attend à la mairie : une flèche orange, sur la carte, en montre la direction.';
        return { content: [sentence], spoken: sentence, target: null, side: 'haut' };
      }
      case 'telephone': {
        const what = facts.choosing ? 'votre première mission se choisit dans l’application Chapitres' : 'vous y trouverez les chapitres, vos messages, la météo, vos documents, et la liste des lieux, pour jouer sans la carte';
        if (touch) {
          const sentence = `Le téléphone est la télécommande du jeu. Touchez-le : ${what}.`;
          return { content: [sentence], spoken: sentence, target: deps.targets.phone, side: 'haut' };
        }
        return {
          content: ['Le téléphone est la télécommande du jeu. Ouvrez-le (', keys('T'), `) : ${what}.`],
          spoken: `Le téléphone est la télécommande du jeu. Ouvrez-le, touche T : ${what}.`,
          target: deps.targets.phone,
          side: 'haut',
        };
      }
      case 'mission': {
        const what = 'il dit ce qu’il reste à faire, et vous conduit au prochain lieu';
        if (touch) {
          const sentence = `La barre « Mission » dit toujours quoi faire ensuite. Touchez-la pour ouvrir le carnet : ${what}.`;
          return { content: [sentence], spoken: sentence, target: deps.targets.mission, side: 'haut' };
        }
        return {
          content: ['La barre « Mission » dit toujours quoi faire ensuite. Ouvrez le carnet (', keys('M'), `, ou un clic sur la barre) : ${what}.`],
          spoken: `La barre « Mission » dit toujours quoi faire ensuite. Ouvrez le carnet, touche M, ou un clic sur la barre : ${what}.`,
          target: deps.targets.mission,
          side: 'haut',
        };
      }
    }
  }

  /** En haut de la carte, les messages brefs et les flèches de bord passent sous la bulle. */
  function reserve(pixels: number): void {
    deps.stage.style.setProperty('--guide-space', `${pixels}px`);
    deps.reserveTop(pixels);
  }

  function highlight(target: HTMLElement | null): void {
    if (highlighted === target) return;
    highlighted?.classList.remove('guide-target');
    target?.classList.add('guide-target');
    highlighted = target;
  }

  /** Place la bulle : sa pointe vise le milieu de l'élément montré, et elle ne sort pas de la carte. */
  function place(target: HTMLElement | null, side: 'haut' | 'bas'): void {
    const stage = deps.stage.getBoundingClientRect();
    const width = bubble.offsetWidth;
    const margin = 12;
    const box = target?.getBoundingClientRect();
    const center = box ? box.left + box.width / 2 - stage.left : stage.width / 2;
    const left = Math.max(margin, Math.min(center - width / 2, stage.width - width - margin));
    bubble.style.left = `${Math.round(left)}px`;
    bubble.style.setProperty('--pointe', `${Math.round(Math.max(18, Math.min(center - left, width - 18)))}px`);
    if (side === 'bas' && box) {
      bubble.style.top = '';
      bubble.style.bottom = `${Math.round(stage.bottom - box.top + 14)}px`;
    } else {
      bubble.style.bottom = '';
      bubble.style.top = '14px';
    }
    bubble.dataset.side = side;
    bubble.dataset.pointe = String(target !== null);
    reserve(side === 'haut' ? bubble.offsetHeight + 14 : 0);
  }

  /** La variante d'une étape, sans rien construire : `refresh` est appelé à chaque pas du joueur. */
  function variantOf(step: GuideStep): string {
    const facts = deps.getFacts();
    return `${step}/${isTouchScreen()}/${facts.stick}/${facts.near}/${facts.mayorMet}/${facts.choosing}`;
  }

  /** @param again replacer la bulle même si rien n'a changé : la mise en page a bougé */
  function refresh(again = false): void {
    const step = shown ? guideStep(deps.getProgress(), deps.getFacts()) : null;
    if (step === null) {
      if (displayed === null) return;
      bubble.hidden = true;
      displayed = null;
      highlight(null);
      reserve(0);
      return;
    }
    const key = variantOf(step);
    if (key === displayed && !again) return;
    const next = view(step);
    if (key !== displayed) {
      displayed = key;
      label.textContent = `Découverte du jeu · ${guideRank(step)} sur ${GUIDE_STEPS.length}`;
      text.replaceChildren(...next.content);
      // Une étape n'est annoncée qu'une fois : devant un lieu, le jeu dit déjà son nom et comment l'ouvrir.
      if (announced !== step) {
        announced = step;
        deps.announce(`Découverte du jeu, étape ${guideRank(step)} sur ${GUIDE_STEPS.length}. ${next.spoken}`);
      }
    }
    bubble.hidden = false;
    highlight(next.target);
    place(next.target, next.side);
  }

  function did(step: GuideStep): void {
    const before = deps.getProgress();
    const after = guideDid(before, step);
    if (after === before) return;
    deps.setProgress(after);
    if (after === null) deps.toast('Découverte terminée. L’aide rappelle toutes les commandes, et permet de la revoir.');
    refresh();
  }

  skip.addEventListener('click', () => {
    deps.setProgress(null);
    deps.toast('Découverte passée. Vous pourrez la revoir depuis l’aide.');
    refresh();
  });

  // La mise en page change (fenêtre redimensionnée, téléphone tourné) : la bulle suit ce qu'elle montre.
  new ResizeObserver(() => refresh(true)).observe(deps.stage);

  return {
    did,
    walked(units) {
      const progress = deps.getProgress();
      if (progress === null || progress.includes('deplacer')) return;
      walkedSoFar += units;
      if (walkedSoFar >= GUIDE_WALK) did('deplacer');
    },
    refresh: () => refresh(),
    setShown(next) {
      if (shown === next) return;
      shown = next;
      refresh();
    },
    restart() {
      walkedSoFar = 0;
      announced = null;
      displayed = null;
      deps.setProgress(newGuide());
      refresh();
    },
    current: () => (shown ? guideStep(deps.getProgress(), deps.getFacts()) : null),
  };
}
