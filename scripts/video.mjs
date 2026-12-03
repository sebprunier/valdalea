// Enregistre un montage de la bande-annonce (src/video), image par image, et en fait une vidéo. Chaque image est
// dessinée entièrement avant d'être photographiée : la vidéo est fluide quelle que soit la machine, et se refait à
// l'identique tant que le jeu et le montage ne changent pas. À relancer quand l'un ou l'autre change.
//
// Usage : npm run dev, puis, dans un autre terminal : npm run video [-- montage [adresse du site]]
//   accueil (par défaut) : la boucle de la page d'accueil, sans son. Elle est rangée avec les images de la page
//     (src/assets/accueil/) : bande-annonce.mp4 et son image d'attente, bande-annonce.webp.
//   reseaux : la présentation pour les réseaux, avec sa bande-son. Elle ne fait pas partie du site : elle va dans
//     bande-annonce/videos/ (que git ignore), avec une vignette en JPEG, à proposer au réseau.
// Il faut Chrome (ou Chromium : variable CHROME), ffmpeg (variable FFMPEG, sinon celui du système) et cwebp. La page
// de tournage est ouverte dans un Chrome sans fenêtre, avec un profil à lui.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { launchChrome, sleep } from './chrome.mjs';

const run = promisify(execFile);

const MONTAGE = process.argv[2] ?? 'accueil';
const SITE = process.argv[3] ?? 'http://localhost:5173';
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const PORT = 9336;

/** H.264 : se lit partout, et c'est ce qu'attendent les réseaux. La vidéo démarre dès son début chargé (`faststart`). */
const h264 = (crf) => ['-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart'];

/**
 * Chaque montage : où va la vidéo, sous quel nom, comment elle est encodée, et son image d'attente.
 * - La boucle de la page d'accueil est légère (environ 3 Mo ; VP9, essayé, ne pesait pas moins) ; son image
 *   d'attente, en WebP, est montrée par la page avant qu'elle ne se lance.
 * - Pour les réseaux, la qualité prime : le réseau réencode la vidéo. La vignette est en JPEG, que tous acceptent.
 */
const OUTPUTS = {
  accueil: { dir: fileURLToPath(new URL('../src/assets/accueil/', import.meta.url)), name: 'bande-annonce', video: h264(27), poster: 'webp' },
  reseaux: { dir: fileURLToPath(new URL('../bande-annonce/videos/', import.meta.url)), name: 'val-d-alea-presentation', video: h264(20), poster: 'jpg' },
};

/**
 * Le niveau sonore visé, celui des plateformes : -16 LUFS intégrés, sans dépasser -1,5 dBTP. L'écart entre les moments
 * calmes et les plus forts (LRA) est laissé large : la nappe seule, au début, doit rester légère sous la crise.
 */
const LOUDNESS = 'I=-16:TP=-1.5:LRA=20';

const output = OUTPUTS[MONTAGE];
if (!output) throw new Error(`Montage inconnu : ${MONTAGE}. Montages : ${Object.keys(OUTPUTS).join(', ')}`);
for (const [tool, hint] of [
  [FFMPEG, 'installez-le, ou donnez son chemin dans la variable FFMPEG'],
  ['cwebp', 'il vient avec libwebp'],
]) {
  await run(tool, ['-version']).catch(() => {
    throw new Error(`${tool} est introuvable : ${hint}.`);
  });
}
await mkdir(output.dir, { recursive: true });

/** Ce que ffmpeg mesure d'un son : son intensité intégrée, ses crêtes, et de quoi le corriger. */
async function measure(source, filter = `loudnorm=${LOUDNESS}:print_format=json`) {
  const { stderr } = await run(FFMPEG, ['-hide_banner', '-i', source, '-af', filter, '-f', 'null', '-'], { maxBuffer: 1 << 24 });
  return JSON.parse(stderr.slice(stderr.lastIndexOf('{'), stderr.lastIndexOf('}') + 1));
}

/**
 * Met la bande-son au niveau visé d'un seul gain, sans en changer les nuances : le début calme reste calme. Ses
 * crêtes, s'il le faut, sont d'abord écrêtées en douceur, juste assez pour que ce gain ne les fasse pas dépasser.
 * @returns l'intensité mesurée au départ, et la façon dont elle a été corrigée (`linear` : d'un seul gain)
 */
async function normalize(source, target, scratch) {
  let input = source;
  let measured = await measure(input);
  const gain = -16 - Number(measured.input_i);
  if (Number(measured.input_tp) + gain > -2) {
    const limit = 10 ** ((-2.5 - gain) / 20);
    input = join(scratch, 'bande-son-ecretee.wav');
    await run(FFMPEG, ['-y', '-loglevel', 'error', '-i', source, '-af', `alimiter=limit=${limit.toFixed(4)}:attack=2:release=60:level=0`, input]);
    measured = await measure(input);
  }
  const filter = `loudnorm=${LOUDNESS}:measured_I=${measured.input_i}:measured_TP=${measured.input_tp}:measured_LRA=${measured.input_lra}:measured_thresh=${measured.input_thresh}:offset=${measured.target_offset}:linear=true`;
  const done = await measure(input, `${filter}:print_format=json`);
  await run(FFMPEG, ['-y', '-loglevel', 'error', '-i', input, '-af', filter, '-ar', '48000', target]);
  return { loudness: Number(measured.input_i), type: done.normalization_type };
}

const page = await launchChrome(PORT);
let encoder = null;
try {
  // La page de tournage, à la taille exacte de la vidéo.
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const loaded = page.once('Page.loadEventFired');
  await page.send('Page.navigate', { url: `${SITE}/bande-annonce/?montage=${MONTAGE}&enregistrement` });
  await loaded;
  // Le serveur de développement peut recharger la page juste après son ouverture : on attend qu'elle soit là.
  for (let wait = 0; wait < 50 && !(await page.evaluate(`typeof film !== 'undefined'`)); wait++) await sleep(200);
  const cut = await page.evaluate('film.ready.then(() => film.cut)');
  await page.send('Emulation.setDeviceMetricsOverride', { width: cut.width, height: cut.height, deviceScaleFactor: 1, mobile: false });
  const clip = { x: 0, y: 0, width: cut.width, height: cut.height, scale: 1 };

  /** L'image d'un instant, en PNG : dessinée, affichée, puis photographiée. */
  const frameAt = async (t) => {
    await page.evaluate(`(film.seek(${t}), new Promise((resolve) => requestAnimationFrame(() => resolve())))`);
    const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip, optimizeForSpeed: true });
    return Buffer.from(data, 'base64');
  };

  // L'image d'attente.
  const posterPng = join(page.dir, 'attente.png');
  await writeFile(posterPng, await frameAt(cut.poster));
  const poster = join(output.dir, `${output.name}.${output.poster}`);
  if (output.poster === 'webp') await run('cwebp', ['-quiet', '-q', '82', posterPng, '-o', poster]);
  else await run(FFMPEG, ['-y', '-loglevel', 'error', '-i', posterPng, '-q:v', '2', poster]);

  // La bande-son, fabriquée par la page, puis mise au niveau des plateformes.
  const audio = [];
  if (cut.sound) {
    const raw = join(page.dir, 'bande-son.wav');
    await writeFile(raw, Buffer.from(await page.evaluate('film.soundtrack()'), 'base64'));
    const level = join(page.dir, 'bande-son-niveau.wav');
    const { loudness, type } = await normalize(raw, level, page.dir);
    console.log(`Bande-son : ${loudness.toFixed(1).replace('.', ',')} LUFS, ramenée à -16 (${type === 'linear' ? "d'un seul gain" : `correction ${type}`})`);
    audio.push('-i', level, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000');
  }

  // La vidéo : chaque image va à ffmpeg à mesure qu'elle est photographiée.
  const file = join(output.dir, `${output.name}.mp4`);
  encoder = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(cut.fps), '-c:v', 'png', '-i', '-', ...audio, ...output.video, ...(cut.sound ? [] : ['-an']), file], {
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  const failure = { error: null };
  encoder.on('error', (error) => (failure.error = error));
  encoder.stdin.on('error', (error) => (failure.error = error));
  const done = new Promise((resolve) => encoder.on('close', resolve));
  // La dernière image précède la fin : une boucle ne répète pas sa première image, et la vidéo dure ce que dure le son.
  const count = Math.round(cut.duration * cut.fps);
  const started = Date.now();
  for (let i = 0; i < count; i++) {
    const png = await frameAt(i / cut.fps);
    if (failure.error) throw new Error(`ffmpeg s'est arrêté pendant ${file} : ${failure.error.message}`);
    if (!encoder.stdin.write(png)) await once(encoder.stdin, 'drain');
    if ((i + 1) % cut.fps === 0 || i === count - 1) process.stdout.write(`\r${cut.title} : ${i + 1} images sur ${count}`);
  }
  process.stdout.write(`, en ${Math.round((Date.now() - started) / 1000)} s\n`);
  encoder.stdin.end();
  const code = await done;
  if (code !== 0) throw new Error(`ffmpeg a échoué (code ${code}) pour ${file}`);
  console.log(`${file} : ${((await stat(file)).size / 1e6).toFixed(2).replace('.', ',')} Mo`);
  console.log(`${poster} : ${Math.round((await stat(poster)).size / 1e3)} ko`);
} finally {
  if (encoder && encoder.exitCode === null) encoder.kill();
  await page.close();
}
