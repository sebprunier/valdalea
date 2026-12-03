// Refait les images du jeu que montre la page d'accueil (src/assets/accueil/) : une journée de préparation, et une
// décision de chacune des trois crises. À relancer quand l'apparence du jeu change.
//
// Usage : npm run dev, puis, dans un autre terminal : npm run captures
// Il faut Chrome (ou Chromium : variable CHROME) et cwebp. Le jeu est ouvert dans un Chrome sans fenêtre, avec un
// profil à lui, vide : la partie de votre navigateur n'est ni lue ni touchée.
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { launchChrome, sleep } from './chrome.mjs';

const run = promisify(execFile);

const SITE = process.argv[2] ?? 'http://localhost:5173';
const PORT = 9335;
const OUT = fileURLToPath(new URL('../src/assets/accueil/', import.meta.url));
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));

/** Une partie qui a passé le prologue et la découverte guidée ; chaque image y ajoute où elle en est. */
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
  guide: null,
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

/** Photographie la page (ou une partie : `clip`, en pixels CSS), et l'enregistre en WebP, à cette largeur. */
async function capture(name, width, clip) {
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', ...(clip ? { clip: { ...clip, scale: 1 } } : {}) });
  const png = join(page.dir, `${name}.png`);
  await writeFile(png, Buffer.from(data, 'base64'));
  await run('cwebp', ['-quiet', '-q', '80', '-resize', String(width), '0', png, '-o', join(OUT, `${name}.webp`)]);
  console.log(`${name}.webp`);
}

try {
  // Une journée de préparation, telle qu'on la joue : la mission, l'heure, la carte et ses repères.
  await open({ chapterId: 'automne', chapter: { phase: 'preparation', minutesLeft: 250, done: ['mairie-accueil', 'mairie-dicrim', 'jeanne-refuge'] } }, 1000, 640);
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
    await capture(`crise-${chapterId}`, 1200, { x: 200, y: 104, width: 880, height: 696 });
  }
} finally {
  await page.close();
}
