// Refait les portraits du jeu à partir des originaux : recadrage sur le visage et
// les épaules, puis WebP de 192 pixels de côté, affichés en cercle dans le jeu.
// Un portrait inquiet (`<personnage>-inquiet.png`) reprend le recadrage du portrait habituel.
// Usage : npm run portraits (demande cwebp, de libwebp : `brew install webp`).
import { execFileSync } from 'node:child_process';

/** Pour chaque personnage, le carré gardé dans l'original de 1254 pixels : coin haut gauche, côté. */
const CROPS = {
  maire: [230, 60, 820],
  jeanne: [180, 60, 900],
  lucien: [170, 70, 880],
  directrice: [160, 40, 860],
  gerant: [170, 90, 860],
  nadia: [120, 20, 960],
  ines: [180, 50, 880],
  colette: [190, 60, 920],
  malo: [180, 30, 900],
  karim: [150, 0, 940],
};

/** Ceux qu'on retrouve dans l'alerte et la crise ont un second original, le visage inquiet : même image, même cadrage. */
const WORRIED = ['jeanne', 'lucien', 'nadia', 'ines', 'colette'];

function crop(name, [x, y, side]) {
  const source = new URL(`../illustrations/portraits/${name}.png`, import.meta.url).pathname;
  const target = new URL(`../src/assets/portraits/${name}.webp`, import.meta.url).pathname;
  execFileSync('cwebp', ['-quiet', '-q', '82', '-crop', String(x), String(y), String(side), String(side), '-resize', '192', '192', source, '-o', target]);
  console.log(`${name} : fait`);
}

for (const [id, square] of Object.entries(CROPS)) {
  crop(id, square);
  if (WORRIED.includes(id)) crop(`${id}-inquiet`, square);
}
