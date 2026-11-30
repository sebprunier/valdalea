import type { PlayerPose } from './actors';

/**
 * Le personnage du joueur, sur la carte : un réserviste en chasuble orange à bande réfléchissante, sans genre
 * marqué, vu de trois quarts face et debout, les pieds sur sa position. Il se tourne vers l'une des quatre
 * directions (de face, de dos, de profil) : on voit son visage, et il se reconnaît comme une personne, même petit.
 *
 * Un liseré blanc, puis un contour sombre : il ressort sur l'herbe, la route, l'eau, le feu, le nuage, la fumée et
 * la nuit. La marche, la course et l'arrêt se distinguent ; à l'arrêt, une respiration à peine visible, que les
 * animations réduites figent. Le pas, lui, suit le déplacement : c'est ce qui montre que le personnage avance.
 */

export interface PlayerLook {
  /** Le personnage court : foulée plus longue, bras pliés, buste penché de profil. */
  running: boolean;
  /** Temps, en secondes : la respiration à l'arrêt. */
  clock: number;
  /** Animations réduites : rien ne bouge à l'arrêt. */
  still: boolean;
}

/** Hauteur du personnage, des pieds au sommet de la tête, en unités de dessin (avant l'échelle). */
export const PLAYER_HEIGHT = 33;

/** Ses couleurs : aussi celles du réserviste qui sert d'échelle à côté du repère de crue (ui/figures). */
export const PLAYER_COLORS = {
  ink: '#1b2733',
  vest: '#ea6a22',
  vestDark: '#b8501a',
  band: '#fbe9a0',
  sleeve: '#31506b',
  trousers: '#2f3f55',
  shoes: '#22262c',
  skin: '#d9a982',
  hair: '#3a2d26',
} as const;

const HALO = '#ffffff';
const { ink: INK, vest: VEST, vestDark: VEST_DARK, band: BAND, sleeve: SLEEVE, trousers: TROUSERS, shoes: SHOES, skin: SKIN, hair: HAIR } = PLAYER_COLORS;

type Facing = 'face' | 'dos' | 'gauche' | 'droite';

/** La direction la plus proche parmi quatre : de face (vers le bas de l'écran), de dos, ou de profil. */
export function facingOf(angle: number): Facing {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  // Pile en diagonale, la face ou le dos l'emportent (la tolérance absorbe l'arrondi des calculs) : on voit le visage.
  if (Math.abs(dy) >= Math.abs(dx) - 1e-9) return dy > 0 ? 'face' : 'dos';
  return dx > 0 ? 'droite' : 'gauche';
}

/**
 * Une forme, dessinée deux fois : en blanc, épaissie, pour le liseré ; puis dans sa couleur, avec son contour.
 * `after` ajoute ce qui se dessine dessus (la bande de la chasuble, les yeux), seulement au second passage.
 */
interface Shape {
  path(ctx: CanvasRenderingContext2D): void;
  fill: string;
  after?(ctx: CanvasRenderingContext2D): void;
}

function paintShapes(ctx: CanvasRenderingContext2D, shapes: readonly Shape[]): void {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  for (const halo of [true, false]) {
    for (const shape of shapes) {
      ctx.beginPath();
      shape.path(ctx);
      ctx.fillStyle = halo ? HALO : shape.fill;
      ctx.strokeStyle = halo ? HALO : INK;
      ctx.lineWidth = halo ? 4.2 : 1.3;
      ctx.fill();
      ctx.stroke();
      if (!halo) shape.after?.(ctx);
    }
  }
}

const box = (x: number, y: number, w: number, h: number, r: number, fill: string, after?: Shape['after']): Shape => ({
  path: (ctx) => ctx.roundRect(x, y, w, h, r),
  fill,
  after,
});

const oval = (x: number, y: number, rx: number, ry: number, fill: string, after?: Shape['after']): Shape => ({
  path: (ctx) => ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2),
  fill,
  after,
});

/** Dessine le joueur. `size` le grossit quand la carte est dézoomée, pour qu'il reste lisible. */
export function paintPlayer(ctx: CanvasRenderingContext2D, pose: PlayerPose, size: number, look: PlayerLook): void {
  const facing = facingOf(pose.facing);
  const side = facing === 'gauche' || facing === 'droite';
  const running = look.running && pose.moving;
  const stride = running ? 1.6 : 1;
  const step = pose.moving ? Math.sin(pose.phase) * stride : 0;
  // Le corps monte un peu à chaque pas ; à l'arrêt, il respire.
  const bob = pose.moving ? Math.abs(Math.cos(pose.phase)) * 1.1 * stride : look.still ? 0 : (Math.sin(look.clock * 2.2) + 1) * 0.25;
  const lean = running && side ? 2.2 : 0;
  const top = -bob;

  ctx.save();
  ctx.translate(pose.x, pose.y);
  ctx.scale(1.15 * size, 1.15 * size);
  // De profil vers la gauche : le même dessin, retourné.
  if (facing === 'gauche') ctx.scale(-1, 1);

  ctx.fillStyle = 'rgba(20, 24, 30, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 0.5, 8.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Les jambes : de face ou de dos, l'une remonte quand l'autre descend ; de profil, elles se croisent.
  const lift = (sign: number): number => Math.max(0, sign * step) * 1.6;
  const legs: Shape[] = side
    ? [
        box(-1.6 - step * 3, top - 9.5, 3.4, 9.5, 1.6, TROUSERS),
        box(-1.6 + step * 3, top - 9.5, 3.4, 9.5, 1.6, TROUSERS),
        oval(1.6 - step * 3, -1 + Math.max(0, step) * 0.6, 2.6, 1.4, SHOES),
        oval(1.6 + step * 3, -1 + Math.max(0, -step) * 0.6, 2.6, 1.4, SHOES),
      ]
    : [
        box(-4.2, top - 9.5 + lift(1), 3.6, 9.5 - lift(1), 1.6, TROUSERS),
        box(0.6, top - 9.5 + lift(-1), 3.6, 9.5 - lift(-1), 1.6, TROUSERS),
        oval(-2.4, -0.9 - lift(1) * 0.9, 2.4, 1.4, SHOES),
        oval(2.4, -0.9 - lift(-1) * 0.9, 2.4, 1.4, SHOES),
      ];

  // La chasuble, avec sa bande réfléchissante ; de face, son ouverture.
  const vestX = side ? -4 + lean * 0.6 : -5.4;
  const vestW = side ? 8 : 10.8;
  const vest = box(vestX, top - 21, vestW, 12.5, side ? 3 : 3.2, VEST, (c) => {
    c.fillStyle = BAND;
    c.fillRect(vestX + 0.6, top - 15.6, vestW - 1.2, 2);
    if (facing !== 'face') return;
    c.strokeStyle = VEST_DARK;
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(0, top - 20.4);
    c.lineTo(0, top - 13.8);
    c.moveTo(0, top - 13.4);
    c.lineTo(0, top - 9.2);
    c.stroke();
  });

  // Les bras balancent à l'opposé des jambes ; en courant, ils sont pliés et vont plus loin. De profil, on ne voit
  // que le bras le plus proche, devant la chasuble, plus fin pour en laisser voir l'avant.
  const arm = running ? 5.5 : 7.5;
  const arms: Shape[] = side
    ? [box(-2.4 + step * 2.4 + lean, top - 19.5, 2.8, arm, 1.4, SLEEVE)]
    : [box(-7.6, top - 19.5 + step * 1.2, 3, arm, 1.5, SLEEVE), box(4.6, top - 19.5 - step * 1.2, 3, arm, 1.5, SLEEVE)];

  // La tête : de dos, les cheveux ; sinon le visage, ses cheveux et ses yeux.
  const headY = top - 26.5;
  const head = oval(lean, headY, 5.6, 5.8, facing === 'dos' ? HAIR : SKIN, (c) => {
    if (facing === 'dos') return;
    c.fillStyle = HAIR;
    c.beginPath();
    if (side) c.arc(lean, headY - 0.3, 5.6, Math.PI * 0.62, Math.PI * 1.9);
    else c.arc(lean, headY - 0.7, 5.6, Math.PI * 1.02, Math.PI * 1.98);
    c.closePath();
    c.fill();
    c.fillStyle = INK;
    c.beginPath();
    if (side) {
      c.arc(lean + 2.6, headY + 0.7, 0.75, 0, Math.PI * 2);
    } else {
      c.arc(lean - 2, headY + 0.9, 0.75, 0, Math.PI * 2);
      c.arc(lean + 2, headY + 0.9, 0.75, 0, Math.PI * 2);
    }
    c.fill();
  });

  paintShapes(ctx, [...legs, vest, ...arms, head]);
  ctx.restore();
}
