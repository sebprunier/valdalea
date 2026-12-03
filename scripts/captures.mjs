// Refait les vues du jeu : une journée de préparation, et une décision de chacune des trois crises. À relancer quand
// l'apparence du jeu change.
//
// Usage : npm run dev, puis, dans un autre terminal : npm run captures [-- presse] [adresse du site]
//   (sans rien) : les images de la page d'accueil (src/assets/accueil/), en WebP, cadrées pour elle.
//   presse : le kit presse (public/presse/), en haute définition : l'écran entier du jeu, en JPEG ; le blason, en SVG
//     et en PNG ; et la vidéo de présentation, reprise de bande-annonce/videos/ (npm run video -- reseaux, avant).
// Il faut Chrome (ou Chromium : variable CHROME) et cwebp. Le jeu est ouvert dans un Chrome sans fenêtre, avec un
// profil à lui, vide : la partie de votre navigateur n'est ni lue ni touchée.
import { execFile } from 'node:child_process';
import { copyFile, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { emblemFile } from '../src/site/layout.ts';
import { launchChrome, sleep } from './chrome.mjs';

const run = promisify(execFile);

const PRESS = process.argv.includes('presse');
const SITE = process.argv.slice(2).find((arg) => arg.startsWith('http')) ?? 'http://localhost:5173';
const PORT = 9335;
const OUT = fileURLToPath(new URL(PRESS ? '../public/presse/' : '../src/assets/accueil/', import.meta.url));
const VIDEO = fileURLToPath(new URL('../bande-annonce/videos/', import.meta.url));
await mkdir(OUT, { recursive: true });
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

/** Une partie qui a passé le prologue, et où le joueur s'est déjà déplacé ; chaque image y ajoute où elle en est. */
const GAME = {
  version: 3,
  player: { x: 2230, y: 2064 },
  visited: ['mairie'],
  chapter: { phase: 'libre', minutesLeft: 0, done: ['mairie-accueil', 'mairie-dicrim'], answers: {} },
  chapterId: null,
  record: {},
  results: {},
  badges: [],
  assets: {},
  documents: ['dicrim'],
  news: [],
  fresh: [],
  // Les nouveautés de cette version sont déjà vues : pas de pastille sur le téléphone.
  seenVersion: version,
  moveHint: false,
  settings: { reducedMotion: null, hazardLayer: null, zoom: null, sound: true, volume: 100, stick: false, stats: false },
};

// --------------------------------------------------------------------- Jeu
const page = await launchChrome(PORT);
const { evaluate } = page;

/** Clique le bouton de la fenêtre ouverte dont le libellé commence ainsi. */
async function click(label) {
  const found = await evaluate(
    `(() => { const button = [...document.querySelectorAll('dialog[open] button')].find((b) => b.offsetParent !== null && b.textContent.trim().startsWith(${JSON.stringify(label)})); button?.click(); return Boolean(button); })()`,
  );
  if (!found) throw new Error(`Bouton introuvable : « ${label} ». Le jeu a peut-être changé : voir scripts/captures.mjs.`);
}

const dialogTitle = () => evaluate(`document.querySelector('dialog[open] h2')?.textContent ?? ''`);

/** Ouvre le jeu sur une partie donnée, dans une fenêtre de cette taille, et la continue. */
async function open(patch, width, height) {
  const game = { ...GAME, ...patch, chapter: { ...GAME.chapter, ...patch.chapter } };
  await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: false });
  const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('valdalea:partie', ${JSON.stringify(JSON.stringify(game))});` });
  const loaded = page.once('Page.loadEventFired');
  await page.send('Page.navigate', { url: `${SITE}/jouer/` });
  await loaded;
  await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier });
  await sleep(800);
  await click('Continuer la partie');
  await sleep(1500);
}

/**
 * Photographie la page (ou une partie : `clip`, en pixels CSS). Pour la page d'accueil, en WebP, à cette largeur ;
 * pour la presse, l'écran entier, tel quel (deux pixels par pixel CSS), en JPEG.
 */
async function capture(name, width, clip) {
  if (PRESS) {
    const { data } = await page.send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
    const file = join(OUT, `val-d-alea-${name}.jpg`);
    await writeFile(file, Buffer.from(data, 'base64'));
    console.log(`${file} : ${Math.round((await stat(file)).size / 1e3)} ko`);
    return;
  }
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  const png = join(page.dir, `${name}.png`);
  await writeFile(png, Buffer.from(data, 'base64'));
  await run('cwebp', ['-quiet', '-q', '80', '-resize', String(width), '0', png, '-o', join(OUT, `${name}.webp`)]);
  console.log(`${name}.webp`);
}

/** Le blason, en SVG (celui du site, tel quel) et en PNG sur fond transparent, haut de 1 120 pixels. */
async function emblem() {
  const svg = emblemFile();
  await writeFile(join(OUT, 'val-d-alea-blason.svg'), svg);
  await page.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 560, deviceScaleFactor: 2, mobile: false });
  await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const loaded = page.once('Page.loadEventFired');
  await page.send('Page.navigate', { url: `data:text/html;charset=utf-8,${encodeURIComponent(`<style>html,body{margin:0;background:transparent}svg{display:block}</style>${svg}`)}` });
  await loaded;
  await sleep(200);
  const { data } = await page.send('Page.captureScreenshot', { format: 'png' });
  await writeFile(join(OUT, 'val-d-alea-blason.png'), Buffer.from(data, 'base64'));
  await page.send('Emulation.setDefaultBackgroundColorOverride', {});
  console.log('val-d-alea-blason.svg, val-d-alea-blason.png');
}

/** La vidéo de présentation et sa vignette, telles que `npm run video -- reseaux` les a faites. */
async function video() {
  for (const name of ['val-d-alea-presentation.mp4', 'val-d-alea-presentation.jpg']) {
    await copyFile(join(VIDEO, name), join(OUT, name)).catch(() => {
      throw new Error(`${name} manque dans bande-annonce/videos/ : lancer d'abord npm run video -- reseaux.`);
    });
  }
  console.log('val-d-alea-presentation.mp4, val-d-alea-presentation.jpg');
}

try {
  if (PRESS) {
    await video();
    await emblem();
  }
  // Une journée de préparation, telle qu'on la joue : la mission, l'heure, la carte et ses repères.
  await open({ chapterId: 'automne', chapter: { phase: 'preparation', minutesLeft: 250, done: ['mairie-accueil', 'mairie-dicrim', 'jeanne-refuge'] } }, PRESS ? 1280 : 1000, PRESS ? 800 : 640);
  await capture('jeu', 1600);

  // Une décision de chaque crise, cadrée sous la barre du haut : celle où le danger se voit le mieux sur la carte.
  for (const [chapterId, decision] of [
    ['automne', 4],
    ['ete', 2],
    ['hiver', 1],
  ]) {
    await open({ chapterId, chapter: { phase: 'crise' } }, 1280, 800);
    await click("Lire l'alerte");
    await sleep(1200);
    await click('Compris');
    await sleep(2000);
    for (let step = 1; step < decision; step++) {
      // N'importe quel choix : seule compte la décision suivante.
      await evaluate(`document.querySelector('dialog[open] .choice').click()`);
      await sleep(500);
      await click('Continuer');
      for (let wait = 0; wait < 20 && !(await dialogTitle()).includes(`décision ${step + 1} sur`); wait++) await sleep(500);
    }
    // Le danger gagne du terrain peu à peu : on le laisse arriver.
    await sleep(4000);
    // Pour la presse, le risque dans le nom du fichier : val-d-alea-crue.jpg, -feu.jpg, -nuage.jpg.
    await capture(PRESS ? { automne: 'crue', ete: 'feu', hiver: 'nuage' }[chapterId] : `crise-${chapterId}`, 1200, { x: 200, y: 104, width: 880, height: 696 });
  }
} finally {
  await page.close();
}
