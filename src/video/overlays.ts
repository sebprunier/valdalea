import { CHARACTERS, portraitOf } from '../content/personnages';
import { SKIES } from '../render/weather';
import { h, icon } from '../ui/dom';
import type { CaptionShot, CardShot, HudShot } from './model';

/**
 * Ce qui se pose sur la carte filmée, en HTML, avec l'allure du jeu (src/styles/bande-annonce.css) : la barre du
 * haut, les phrases, et les fenêtres de décision. Chaque image règle tout d'un coup : pas de transition CSS, le
 * même instant donne toujours la même image.
 */

/** La barre du jeu, réduite à ce qui situe l'image (voir HudShot). */
export function hudOverlay(commune: string): { element: HTMLElement; show(shot: HudShot | null): void } {
  const sector = h('span', { class: 'film-hud__sector' });
  const chapter = h('span', { class: 'film-hud__chapter' });
  const weatherIcon = h('span', { class: 'chip__icon' });
  const weatherText = h('span');
  const vigilanceText = h('span');
  const vigilance = h('span', { class: 'chip chip--vigilance' }, h('span', { class: 'swatch' }), vigilanceText);
  const element = h(
    'div',
    { class: 'film-hud' },
    h('p', { class: 'film-hud__where' }, h('span', { class: 'film-hud__commune' }, commune), sector, chapter),
    h('p', { class: 'film-hud__status' }, h('span', { class: 'chip' }, weatherIcon, weatherText), vigilance),
  );
  let shownSky: string | null = null;
  return {
    element,
    show(shot) {
      element.hidden = shot === null;
      if (!shot) return;
      element.style.opacity = String(shot.opacity);
      sector.textContent = shot.sector;
      chapter.textContent = shot.chapter;
      if (shot.sky !== shownSky) {
        shownSky = shot.sky;
        weatherIcon.replaceChildren(icon(SKIES[shot.sky].icon));
        weatherText.textContent = SKIES[shot.sky].label;
      }
      vigilance.dataset.level = shot.vigilance.level;
      vigilanceText.textContent = shot.vigilance.text;
    },
  };
}

/** Les phrases du film : le titre, une phrase en bas de l'image, ou la carte de fin. */
export function captionOverlay(): { element: HTMLElement; show(shot: CaptionShot | null): void } {
  const element = h('div', { class: 'film-caption' });
  let shownLines = '';
  return {
    element,
    show(shot) {
      element.hidden = shot === null;
      if (!shot) return;
      element.dataset.kind = shot.kind;
      element.style.opacity = String(shot.opacity);
      const lines = shot.lines.join('\n');
      if (lines !== shownLines) {
        shownLines = lines;
        element.replaceChildren(...shot.lines.map((line, index) => h('span', { class: `film-caption__line film-caption__line--${index + 1}` }, line)));
      }
    },
  };
}

interface CardParts {
  card: HTMLElement;
  /** Tout ce que contient la fenêtre : il défile quand il ne tient plus, comme dans le jeu. */
  content: HTMLElement;
  /** Chaque choix, dans un cadre qui se replie quand il est écarté. */
  choices: Map<string, { slot: HTMLElement; row: HTMLElement; height: number }>;
  /** Le verdict et ce qu'il faut retenir, dans un cadre qui se déplie. */
  reveal: HTMLElement;
  revealHeight: number;
}

/** Écart entre deux choix, en em, comme dans le jeu. */
const CHOICE_GAP = 0.5;

/**
 * Les fenêtres de décision, comme celles de la crise dans le jeu (ui/documents) : la mise en situation, avec le
 * portrait inquiet de qui parle, la question, les choix. Puis le choix fait, les autres qui s'effacent, le verdict
 * et ce qu'il faut retenir. Après un mauvais choix, comme dans le jeu, ce qui arrive et ce qu'il fallait répondre ;
 * après le bon, le film va droit à ce qu'il faut retenir. Quand tout ne tient plus dans la fenêtre, son contenu
 * défile jusqu'en bas, comme la fenêtre du jeu défile jusqu'au verdict.
 */
export function cardOverlay(frame: HTMLElement): { show(shot: CardShot | null): void } {
  const built = new Map<string, CardParts>();
  let current: CardParts | null = null;

  function build(shot: CardShot): CardParts {
    const { situation } = shot;
    const speaker = situation.speaker ? CHARACTERS[situation.speaker] : null;
    const context = situation.context ? h('p', { class: 'lead' }, situation.context) : null;
    const choices = new Map<string, { slot: HTMLElement; row: HTMLElement; height: number }>();
    const slots = shot.order.map((id) => {
      const choice = situation.choices.find((entry) => entry.id === id);
      if (!choice) throw new Error(`Choix inconnu : ${id}`);
      const row = h('div', { class: 'choice' }, h('span', null, choice.label, h('span', { class: 'choice__mark' }, ' — votre choix')));
      const slot = h('div', { class: 'film-card__slot' }, row);
      choices.set(id, { slot, row, height: 0 });
      return slot;
    });
    const answer = situation.choices.find((choice) => choice.id === shot.answer);
    const right = situation.choices.find((choice) => choice.correct);
    if (!answer || !right) throw new Error(`Décision incomplète : ${situation.id}`);
    const correct = answer === right;
    const reveal = h(
      'div',
      { class: 'film-card__reveal' },
      h(
        'div',
        { class: 'feedback' },
        h('p', { class: `verdict verdict--${correct ? 'ok' : 'ko'}` }, icon(correct ? 'coche' : 'fermer'), correct ? 'Bon réflexe' : 'Mauvais réflexe'),
        !correct && answer.outcome ? h('p', null, answer.outcome) : null,
        correct ? null : h('p', null, h('strong', null, 'Il fallait répondre : '), right.label, '.'),
        h('p', { class: 'lesson' }, h('strong', null, 'À retenir. '), situation.lesson),
      ),
    );
    const content = h(
      'div',
      { class: 'film-card__content' },
      h('h2', { class: 'film-card__title' }, shot.title),
      speaker
        ? h('div', { class: 'said' }, h('img', { class: 'portrait', src: portraitOf(speaker, 'inquiet'), alt: '' }), h('div', { class: 'said__text' }, h('p', { class: 'said__name' }, speaker.name), context))
        : context,
      h('p', { class: 'prompt-text' }, situation.prompt),
      h('div', { class: 'choices' }, ...slots),
      reveal,
    );
    const card = h('div', { class: `film-card film-card--${shot.side}` }, content);
    frame.append(card);
    // Les hauteurs, mesurées une fois : les choix écartés se replient, le verdict se déplie.
    for (const entry of choices.values()) entry.height = entry.slot.offsetHeight;
    const parts = { card, content, choices, reveal, revealHeight: reveal.offsetHeight };
    card.style.visibility = 'hidden';
    return parts;
  }

  return {
    show(shot) {
      const parts = shot ? (built.get(shot.situation.id) ?? build(shot)) : null;
      if (shot && parts) built.set(shot.situation.id, parts);
      if (current && current !== parts) current.card.style.visibility = 'hidden';
      current = parts;
      if (!shot || !parts) return;
      parts.card.style.visibility = 'visible';
      parts.card.style.opacity = String(shot.opacity);
      const fold = shot.reveal;
      for (const [id, { slot, row, height }] of parts.choices) {
        const picked = shot.answered && shot.answer === id;
        const other = shot.answered && !picked;
        row.classList.toggle('choice--picked', picked);
        row.classList.toggle('choice--other', other);
        // Les autres choix s'effacent en se repliant, avec l'écart qui les suit.
        const left = other ? 1 - fold : 1;
        slot.style.opacity = String(left);
        slot.style.height = other ? `${height * left}px` : '';
        slot.style.marginBottom = `${CHOICE_GAP * left}em`;
      }
      parts.reveal.style.height = `${parts.revealHeight * fold}px`;
      parts.reveal.style.opacity = String(fold);
      // Ce qui dépasse de la fenêtre : le contenu monte d'autant, et le verdict reste en vue.
      parts.content.style.transform = '';
      const overflow = Math.max(0, parts.content.offsetHeight - parts.card.clientHeight);
      parts.content.style.transform = overflow > 0 ? `translateY(${-overflow}px)` : '';
    },
  };
}
