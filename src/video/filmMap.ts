import { distance, type Rect } from '../core/geometry';
import { INTERACT_RADIUS } from '../game/constants';
import { paintPlaceMarker } from '../render/actors';
import { FireLayer } from '../render/fire';
import { floodLayer, type WaterLayer } from '../render/flood';
import { MAP_BACKGROUND, paintAboveWater, paintMap } from '../render/painter';
import { paintPlayer } from '../render/player';
import { PlumeLayer } from '../render/plume';
import { TILE_SIZE, TileCache } from '../render/tiles';
import { paintRain } from '../render/weather';
import type { Elevation } from '../world/elevation';
import type { FireField } from '../world/fire';
import type { Commune, Place } from '../world/model';
import { skyAt, type FilmFrame, type View } from './model';

/**
 * La carte du jeu, filmée : le même plan, la même crue, le même feu, le même nuage, les mêmes repères et le même
 * personnage, avec les fonctions de dessin du jeu. Seule la caméra change : elle va où le montage le dit, et son zoom
 * varie sans à-coups (le jeu, lui, a quelques niveaux de zoom fixes).
 *
 * Le plan est préparé en tuiles à quelques échelles, comme des mipmaps : chaque image prend l'échelle juste au-dessus
 * de la sienne, et la réduit. Une image se dessine entièrement d'un coup : le même instant donne toujours la même image.
 */

/** Les échelles des tuiles, en pixels par mètre. */
const LEVELS = [0.25, 0.5, 1, 2] as const;
/** Nombre de tuiles gardées à chaque échelle : de quoi couvrir la commune, sauf à la plus fine. */
const CAPACITY: Record<(typeof LEVELS)[number], number> = { 0.25: 300, 0.5: 300, 1: 300, 2: 160 };
/** Distance au personnage en deçà de laquelle un lieu montre son nom, comme dans le jeu. */
const NAMED_WITHIN = 320;

export interface FilmMapOptions {
  commune: Commune;
  elevation: Elevation;
  /** Ce qui brûle, si le film montre le feu. */
  fireField: FireField | null;
  /** Taille de ce qui se dessine par-dessus le plan : pixels de la vidéo pour un pixel d'écran du jeu (voir `Cut`). */
  unit: number;
}

export class FilmMap {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly commune: Commune;
  private readonly elevation: Elevation;
  private readonly unit: number;
  private readonly caches = new Map<number, TileCache>();
  /** Le plan à l'échelle des tuiles, avant d'être réduit à celle de l'image : sans raccord visible entre les tuiles. */
  private readonly backdrop = document.createElement('canvas');
  private readonly flood: WaterLayer;
  private readonly fire: FireLayer | null;
  private readonly plume: PlumeLayer | null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    options: FilmMapOptions,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!;
    this.commune = options.commune;
    this.elevation = options.elevation;
    this.unit = options.unit;
    this.flood = floodLayer(options.elevation);
    this.fire = options.fireField ? new FireLayer(options.fireField) : null;
    this.plume = options.commune.plume ? new PlumeLayer(options.commune.plume) : null;
    const cols = Math.ceil(this.commune.width / TILE_SIZE);
    const rows = Math.ceil(this.commune.height / TILE_SIZE);
    for (const level of LEVELS) {
      const cache = new TileCache((ctx, view) => paintMap(ctx, this.commune, view), cols, rows);
      cache.setTilePixels(TILE_SIZE * level);
      cache.setCapacity(CAPACITY[level]);
      this.caches.set(level, cache);
    }
  }

  /** La vue, gardée dans la commune comme celle du jeu : on ne filme pas au-delà de ses bords. */
  private frameOf(view: View): Rect {
    const { width, height } = this.commune;
    const w = view.span;
    const h = (view.span * this.canvas.height) / this.canvas.width;
    const x = w < width ? Math.min(Math.max(view.x - w / 2, 0), width - w) : (width - w) / 2;
    const y = h < height ? Math.min(Math.max(view.y - h / 2, 0), height - h) : (height - h) / 2;
    return { x, y, w, h };
  }

  /** Dessine une image du film. @param clock l'instant, en secondes : les repères battent, le personnage respire, la pluie tombe. */
  draw(frame: FilmFrame, clock: number): void {
    const { ctx, canvas, commune } = this;
    const view = this.frameOf(frame.view);
    const scale = canvas.width / view.w;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = MAP_BACKGROUND;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    this.paintBackdrop(view, scale);

    ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
    const { flood, fire, plume } = frame;
    if (flood.level > 0.02 && flood.opacity > 0) {
      ctx.globalAlpha = flood.opacity;
      this.flood.setLevel(flood.level);
      this.flood.draw(ctx);
      paintAboveWater(ctx, commune, view, (p) => this.elevation.isFlooded(p, flood.level));
    }
    if (this.fire && fire.level > 0 && fire.opacity > 0) {
      ctx.globalAlpha = fire.opacity;
      this.fire.setLevel(fire.level);
      this.fire.draw(ctx);
    }
    if (this.plume && plume.level > 0 && plume.opacity > 0) {
      ctx.globalAlpha = plume.opacity;
      this.plume.setLevel(plume.level);
      this.plume.draw(ctx);
    }

    if (frame.actors > 0) {
      ctx.globalAlpha = frame.actors;
      // Comme dans le jeu : repères et personnage grossissent quand la carte est vue de loin, pour rester lisibles.
      const zoom = scale / this.unit;
      const player = frame.player;
      const near = player ? nearest(commune.places, player) : null;
      const reach = Math.hypot(view.w, view.h) / 2 + 80;
      const center = { x: view.x + view.w / 2, y: view.y + view.h / 2 };
      for (const place of commune.places) {
        if (distance(place.pos, center) > reach) continue;
        paintPlaceMarker(ctx, place, {
          active: place === near,
          visited: false,
          named: player !== null && distance(place.pos, player) < NAMED_WITHIN,
          todo: 0,
          size: Math.max(1, 1 / zoom),
          clock,
          still: false,
        });
      }
      if (player) paintPlayer(ctx, player, Math.max(1, 0.85 / zoom), { running: player.running, clock, still: false });
    }

    // Le temps qu'il fait, par-dessus tout le reste, comme le calque du jeu.
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const sky = skyAt(frame.sky.from, frame.sky.to, frame.sky.mix);
    ctx.fillStyle = sky.veil;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(this.unit, 0, 0, this.unit, 0, 0);
    paintRain(ctx, canvas.width / this.unit, canvas.height / this.unit, sky.rain, clock);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Le plan : les tuiles de l'échelle juste au-dessus de celle de l'image, assemblées, puis réduites d'un seul tenant. */
  private paintBackdrop(view: Rect, scale: number): void {
    const level = LEVELS.find((candidate) => candidate >= scale * 0.999) ?? LEVELS[LEVELS.length - 1];
    const cache = this.caches.get(level)!;
    const tilePx = TILE_SIZE * level;
    const left = Math.floor(view.x * level);
    const top = Math.floor(view.y * level);
    const right = Math.ceil((view.x + view.w) * level);
    const bottom = Math.ceil((view.y + view.h) * level);
    const { backdrop } = this;
    if (backdrop.width < right - left || backdrop.height < bottom - top) {
      backdrop.width = Math.max(backdrop.width, right - left);
      backdrop.height = Math.max(backdrop.height, bottom - top);
    }
    const bctx = backdrop.getContext('2d', { alpha: false })!;
    bctx.fillStyle = MAP_BACKGROUND;
    bctx.fillRect(0, 0, right - left, bottom - top);
    for (let ty = Math.floor(top / tilePx); ty <= Math.floor((bottom - 1) / tilePx); ty++) {
      for (let tx = Math.floor(left / tilePx); tx <= Math.floor((right - 1) / tilePx); tx++) {
        if (!cache.inRange(tx, ty)) continue;
        const tile = cache.peek(tx, ty) ?? cache.bake(tx, ty);
        bctx.drawImage(tile, tx * tilePx - left, ty * tilePx - top);
      }
    }
    const { ctx } = this;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const ratio = scale / level;
    ctx.drawImage(backdrop, 0, 0, right - left, bottom - top, (left / level - view.x) * scale, (top / level - view.y) * scale, (right - left) * ratio, (bottom - top) * ratio);
  }
}

/** Le lieu à portée du personnage, comme dans le jeu : son repère s'allume. */
function nearest(places: readonly Place[], from: { x: number; y: number }): Place | null {
  let found: Place | null = null;
  let best = INTERACT_RADIUS;
  for (const place of places) {
    const d = distance(place.pos, from);
    if (d <= best) {
      best = d;
      found = place;
    }
  }
  return found;
}
