import { paintPlaceMarker } from '../render/actors';
import { paintFireSample } from '../render/fire';
import { paintPlayer } from '../render/player';
import { paintPlumeSample } from '../render/plume';
import { paintFloodSample } from '../render/flood';
import { paintLegendSample, type LegendSample } from '../render/painter';
import { legendOf, RISK_NAMES } from '../render/riskmap';
import type { PlaceKind, RiskId } from '../world/model';
import { createDialog } from './dialog';
import { h } from './dom';

/**
 * Légende de la carte : ce que représentent les couleurs et les motifs du plan,
 * et les repères posés dessus. Les échantillons sont dessinés par le code même
 * qui dessine la carte.
 */

export interface MapLegendDeps {
  /** Carte de risque affichée sur le plan, ou `null`. */
  getLayer(): RiskId | null;
  hideLayer(): void;
}

export interface MapLegend {
  open(returnFocus: HTMLElement | null): void;
}

/** Le plan, partie par partie : chaque entrée, son échantillon et ce qu'il représente. */
export const LEGEND_GROUPS: ReadonlyArray<{ title: string; entries: ReadonlyArray<readonly [LegendSample, string]> }> = [
  {
    title: 'Le terrain',
    entries: [
      ['riviere', 'Rivière : la Follette'],
      ['pre', 'Prés et terrains ouverts'],
      ['champ', 'Champs cultivés'],
      ['foret', 'Forêt'],
      ['parc', 'Parc ou square'],
      ['falaise', 'Falaise'],
      ['eboulis', 'Éboulis, au pied de la falaise'],
    ],
  },
  {
    title: 'La commune',
    entries: [
      ['maison', 'Maison et son jardin'],
      ['commerce', 'Commerce : son store sur le trottoir, et son enseigne'],
      ['activite', "Zone d'activité : hangars et ateliers"],
      ['camping', 'Camping'],
      ['place', 'Place ou cour'],
      ['parking', 'Parking : ses places, droites ou en épi'],
      ['route', 'Route principale'],
      ['rue', 'Rue'],
      ['passage', 'Passage piéton'],
      ['chemin', 'Chemin'],
    ],
  },
];

/** Petite image d'un morceau de carte : `world` unités monde par pixel d'écran. */
function sample(width: number, height: number, world: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): HTMLCanvasElement {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = h('canvas', { class: 'legend-sample', 'aria-hidden': 'true' });
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(ratio / world, ratio / world);
  draw(ctx, width * world, height * world);
  return canvas;
}

const terrain = (kind: LegendSample): HTMLCanvasElement => sample(64, 40, 2, (ctx, w, hh) => paintLegendSample(ctx, kind, w, hh));

function marker(kind: PlaceKind, state: { todo: number; visited: boolean }): HTMLCanvasElement {
  return sample(48, 60, 1.25, (ctx, w, hh) => {
    paintLegendSample(ctx, 'pre', w, hh);
    paintPlaceMarker(ctx, { id: '', name: '', kind, sectorId: '', pos: { x: w / 2, y: hh - 20 } }, { active: false, named: false, size: 1, clock: 0, still: true, ...state });
  });
}

/** Un morceau de carte, et par-dessus ce qu'une crise y ajoute : l'eau, le feu. */
const overlay = (kind: LegendSample, draw: (ctx: CanvasRenderingContext2D, w: number, hh: number) => void): HTMLCanvasElement =>
  sample(64, 40, 2, (ctx, w, hh) => {
    paintLegendSample(ctx, kind, w, hh);
    draw(ctx, w, hh);
  });

const row = (image: HTMLCanvasElement, label: string): HTMLElement => h('li', null, image, h('span', null, label));

/** La légende, telle qu'on peut la poser dans une fenêtre ou dans le téléphone. */
export interface LegendContent {
  readonly element: HTMLElement;
  /** Met à jour la légende de la carte de risque affichée ; dessine le reste la première fois. */
  render(): void;
}

export interface LegendContentOptions {
  /** Niveau des titres de la légende : `h3` sous le titre d'une fenêtre, `h4` dans une partie du téléphone. */
  level: 'h3' | 'h4';
  /** Où l'on change de carte de risque, dit à côté de sa légende. */
  changeHint: string;
  /** Après « Masquer cette carte » : rendre le focus, mettre à jour ce qui l'entoure. */
  afterHide(): void;
}

/** Le contenu de la légende : la carte de risque affichée, s'il y en a une, puis le plan, la crise et les repères. */
export function legendContent(deps: MapLegendDeps, options: LegendContentOptions): LegendContent {
  const title = (text: string): HTMLElement => h(options.level, null, text);
  const layerBox = h('div', { class: 'stack' });
  const element = h('div', { class: 'stack' }, layerBox);
  let built = false;

  function build(): void {
    const groups = LEGEND_GROUPS.flatMap((group) => [title(group.title), h('ul', { class: 'map-legend' }, ...group.entries.map(([kind, label]) => row(terrain(kind), label)))]);
    const you = sample(48, 48, 0.75, (ctx, w, hh) => {
      paintLegendSample(ctx, 'pre', w, hh);
      // De face, les pieds en bas de l'échantillon : il tient debout dans la case.
      paintPlayer(ctx, { x: w / 2, y: hh - 5, facing: Math.PI / 2, phase: 0, moving: false }, 1, { running: false, clock: 0, still: true });
    });
    element.append(
      ...groups,
      title('Pendant une crise'),
      h(
        'ul',
        { class: 'map-legend' },
        row(overlay('maison', paintFloodSample), "Crue : l'eau qui a débordé"),
        row(overlay('foret', (ctx, w, hh) => paintFireSample(ctx, 'front', w, hh)), 'Feu de forêt : le front des flammes'),
        row(overlay('foret', (ctx, w, hh) => paintFireSample(ctx, 'brule', w, hh)), 'Feu de forêt : ce qui a brûlé'),
        row(overlay('maison', paintPlumeSample), 'Accident industriel : le nuage toxique'),
      ),
      title('Les repères'),
      h(
        'ul',
        { class: 'map-legend map-legend--tall' },
        row(you, 'Vous'),
        row(marker('quartier', { todo: 0, visited: false }), "Un lieu : approchez-vous, puis ouvrez-le."),
        row(marker('domicile', { todo: 2, visited: false }), 'Des gestes vous y attendent : le chiffre dit combien.'),
        row(marker('mairie', { todo: 0, visited: true }), 'La coche : vous y êtes déjà passé.'),
      ),
      h('p', { class: 'fine-print' }, "Au bord de l'écran, une flèche orange pointe vers un lieu où il reste quelque chose à faire, quand il est hors champ."),
    );
  }

  /** La carte de risque affichée, s'il y en a une : sa légende vient en tête. */
  function renderLayer(): void {
    const risk = deps.getLayer();
    if (!risk) {
      layerBox.replaceChildren();
      layerBox.hidden = true;
      return;
    }
    const hide = h('button', { type: 'button', class: 'button button--small' }, 'Masquer cette carte');
    hide.addEventListener('click', () => {
      deps.hideLayer();
      renderLayer();
      options.afterHide();
    });
    layerBox.hidden = false;
    layerBox.replaceChildren(
      title(`Carte de risque affichée : ${RISK_NAMES[risk].toLowerCase()}`),
      h('ul', { class: 'legend-list' }, ...legendOf(risk).map((entry) => h('li', null, h('span', { class: 'legend-list__swatch', style: entry.swatch, 'aria-hidden': 'true' }), entry.label))),
      h('p', { class: 'fine-print' }, `C'est une carte du DICRIM, posée sur le plan : elle montre où le risque existe, pas ce qui se passe en ce moment. ${options.changeHint}`),
      hide,
    );
  }

  return {
    element,
    render() {
      if (!built) {
        build();
        built = true;
      }
      renderLayer();
    },
  };
}

/** La légende dans sa fenêtre, ouverte depuis la carte (bouton « Légende », touche G). */
export function createMapLegend(deps: MapLegendDeps): MapLegend {
  const dialog = createDialog({ id: 'legende', title: 'Légende de la carte' });
  const content = legendContent(deps, {
    level: 'h3',
    changeHint: 'Vous pouvez en changer dans le téléphone, application Plan.',
    afterHide: () => dialog.focusTitle(),
  });
  dialog.body.append(content.element);
  return {
    open(returnFocus) {
      content.render();
      dialog.open(returnFocus);
    },
  };
}
