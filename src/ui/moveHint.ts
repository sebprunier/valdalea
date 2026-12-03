import { h, isTouchScreen } from './dom';
import { arrowKeys, keys } from './screens';

/**
 * Au début d'une nouvelle partie, comment se déplacer, au clavier ou au doigt : la seule chose que le jeu ne montre
 * pas de lui-même. Une bulle en haut de la carte, sans bouton, qui s'efface quand le joueur a fait quelques pas et
 * ne revient pas. Le reste se découvre en jouant : la flèche orange mène au maire, le nom d'un lieu et son bouton
 * apparaissent quand on s'en approche, la barre « Mission » dit toujours quoi faire ensuite ; l'aide rappelle toutes
 * les commandes. (Elle remplace une découverte guidée en quatre étapes, jugée trop lourde aux essais.)
 *
 * Le jeu reste jouable : la bulle ne prend pas le focus, ne bloque rien, et s'efface dès qu'une fenêtre s'ouvre.
 * Rien ne bouge et rien n'est chronométré.
 */

/** Distance à parcourir, en unités de la carte, pour que la consigne s'efface : quelques pas ne suffisent pas. */
const WALK = 150;

/** Écart entre la bulle et le haut de la carte, en pixels (voir `.move-hint`). */
const GAP = 14;

export interface MoveHintDeps {
  /** La zone de la carte : la bulle s'y place. */
  stage: HTMLElement;
  /** La consigne est encore à montrer : elle est retenue dans la partie. */
  isPending(): boolean;
  /** Le joueur s'est déplacé : la consigne ne reviendra pas. */
  done(): void;
  /** La manette de déplacement est affichée (écran tactile). */
  isStickShown(): boolean;
  /** La bulle occupe cette hauteur en haut de la carte (0 : aucune) : ce qui s'y dessine lui laisse la place. */
  reserveTop(pixels: number): void;
}

export interface MoveHint {
  /** Le joueur vient de parcourir cette distance. */
  walked(units: number): void;
  /** L'état du jeu a changé (la manette affichée ou non) : la bulle se met à jour. */
  refresh(): void;
  /** Rien ne s'affiche tant que la partie n'a pas commencé, ni par-dessus une fenêtre. */
  setShown(shown: boolean): void;
  /** La consigne, telle qu'elle s'annonce aux lecteurs d'écran, si elle est à montrer ; `null` sinon. */
  spoken(): string | null;
}

interface View {
  /** Ce qui distingue une variante d'une autre : rien n'est réécrit sans raison. */
  key: string;
  /** Le texte de la bulle, avec ses touches. */
  content: Array<Node | string>;
  /** Le même texte, tel qu'il est annoncé. */
  spoken: string;
}

function view(stick: boolean): View {
  if (isTouchScreen()) {
    const how = stick ? 'touchez la carte, ou poussez la manette, en bas de l’écran' : 'touchez la carte : le personnage s’y rend par les rues. Gardez le doigt appuyé et glissez pour le diriger';
    const sentence = `Pour vous déplacer, ${how}.`;
    return { key: `tactile/${stick}`, content: [sentence], spoken: sentence };
  }
  return {
    key: 'clavier',
    content: ['Pour vous déplacer : ', arrowKeys(), ' ou ', keys('Z', 'Q', 'S', 'D'), ', ou cliquez un point de la carte.'],
    spoken: 'Pour vous déplacer : les flèches du clavier, ou Z, Q, S, D, ou cliquez un point de la carte.',
  };
}

export function createMoveHint(deps: MoveHintDeps): MoveHint {
  const text = h('p', { class: 'move-hint__text' });
  const bubble = h('aside', { class: 'move-hint', 'aria-label': 'Se déplacer', hidden: true }, text);
  deps.stage.append(bubble);

  let shown = false;
  let walkedSoFar = 0;
  /** La variante à l'écran ; `null` : la bulle est cachée. */
  let displayed: string | null = null;

  /** En haut de la carte, les messages brefs et les flèches de bord passent sous la bulle. */
  function reserve(pixels: number): void {
    deps.stage.style.setProperty('--hint-space', `${pixels}px`);
    deps.reserveTop(pixels);
  }

  function refresh(): void {
    if (!shown || !deps.isPending()) {
      if (displayed === null) return;
      bubble.hidden = true;
      displayed = null;
      reserve(0);
      return;
    }
    const next = view(deps.isStickShown());
    if (next.key !== displayed) {
      displayed = next.key;
      text.replaceChildren(...next.content);
    }
    bubble.hidden = false;
    reserve(bubble.offsetHeight + GAP);
  }

  // La bulle change de hauteur (fenêtre redimensionnée, téléphone tourné) : la place réservée suit.
  new ResizeObserver(() => {
    if (displayed !== null) reserve(bubble.offsetHeight + GAP);
  }).observe(bubble);

  return {
    walked(units) {
      if (!deps.isPending()) return;
      walkedSoFar += units;
      if (walkedSoFar < WALK) return;
      deps.done();
      refresh();
    },
    refresh,
    setShown(next) {
      if (shown === next) return;
      shown = next;
      refresh();
    },
    spoken: () => (deps.isPending() ? view(deps.isStickShown()).spoken : null),
  };
}
