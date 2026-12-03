// Enregistre un montage de la bande-annonce (src/video), image par image, et en fait des vidéos. Chaque image est
// dessinée entièrement avant d'être photographiée : la vidéo est fluide quelle que soit la machine, et se refait à
// l'identique tant que le jeu et le montage ne changent pas. À relancer quand l'un ou l'autre change.
//
// Usage : npm run dev, puis, dans un autre terminal : npm run video [-- montage [adresse du site]]
//   montage : accueil (par défaut), la boucle de la page d'accueil.
// Il faut Chrome (ou Chromium : variable CHROME), ffmpeg (variable FFMPEG, sinon celui du système) et cwebp. La page
// de tournage est ouverte dans un Chrome sans fenêtre, avec un profil à lui.
//
// La boucle de la page d'accueil est rangée avec les images de la page (src/assets/accueil/) : bande-annonce.mp4
// (H.264, que tous les navigateurs lisent) et son image d'attente, bande-annonce.webp.
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { launchChrome, sleep } from './chrome.mjs';

const run = promisify(execFile);

const MONTAGE = process.argv[2] ?? 'accueil';
const SITE = process.argv[3] ?? 'http://localhost:5173';
const FFMPEG = process.env.FFMPEG ?? 'ffmpeg';
const PORT = 9336;

/** Où va chaque montage, et sous quel nom. */
const OUTPUTS = {
  accueil: { dir: fileURLToPath(new URL('../src/assets/accueil/', import.meta.url)), name: 'bande-annonce' },
};

/**
 * Les vidéos produites : extension, et réglages de ffmpeg. Muettes : la boucle de la page d'accueil n'a pas de son.
 * H.264 se lit partout ; VP9, essayé, ne pesait pas moins pour cette boucle (environ 3 Mo chacune) : une seule suffit.
 * La vidéo démarre dès son début chargé (`faststart`).
 */
const ENCODINGS = [{ ext: 'mp4', args: ['-c:v', 'libx264', '-preset', 'slow', '-tune', 'animation', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart'] }];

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

const page = await launchChrome(PORT);
const encoders = [];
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
  const poster = join(output.dir, `${output.name}.webp`);
  await run('cwebp', ['-quiet', '-q', '82', posterPng, '-o', poster]);

  // Les vidéos : chaque image va à chaque encodeur.
  for (const { ext, args } of ENCODINGS) {
    const file = join(output.dir, `${output.name}.${ext}`);
    const encoder = spawn(FFMPEG, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(cut.fps), '-c:v', 'png', '-i', '-', ...args, '-an', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const failure = { error: null };
    encoder.on('error', (error) => (failure.error = error));
    encoder.stdin.on('error', (error) => (failure.error = error));
    encoders.push({ encoder, file, failure, done: new Promise((resolve) => encoder.on('close', resolve)) });
  }
  // Une boucle ne répète pas sa première image à la fin : la dernière image précède le retour au début.
  const count = Math.round(cut.duration * cut.fps) + (cut.loop ? 0 : 1);
  const started = Date.now();
  for (let i = 0; i < count; i++) {
    const png = await frameAt(i / cut.fps);
    for (const { encoder, file, failure } of encoders) {
      if (failure.error) throw new Error(`ffmpeg s'est arrêté pendant ${file} : ${failure.error.message}`);
      if (!encoder.stdin.write(png)) await once(encoder.stdin, 'drain');
    }
    if ((i + 1) % cut.fps === 0 || i === count - 1) process.stdout.write(`\r${cut.title} : ${i + 1} images sur ${count}`);
  }
  process.stdout.write(`, en ${Math.round((Date.now() - started) / 1000)} s\n`);
  for (const { encoder } of encoders) encoder.stdin.end();
  for (const { file, done } of encoders) {
    const code = await done;
    if (code !== 0) throw new Error(`ffmpeg a échoué (code ${code}) pour ${file}`);
    console.log(`${file} : ${((await stat(file)).size / 1e6).toFixed(2).replace('.', ',')} Mo`);
  }
  console.log(`${poster} : ${Math.round((await stat(poster)).size / 1e3)} ko`);
} finally {
  for (const { encoder } of encoders) if (encoder.exitCode === null) encoder.kill();
  await page.close();
}
