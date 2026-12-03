import '../styles/bande-annonce.css';
import { PLAYER_RADIUS } from '../game/constants';
import { requireElement } from '../ui/dom';
import { buildElevation } from '../world/elevation';
import { buildFireField } from '../world/fire';
import { buildRoadMask, buildWalkGrid } from '../world/grid';
import { Pathfinder } from '../world/pathfinding';
import { buildValDAlea } from '../world/valdalea';
import { accueil } from './accueil';
import { FilmMap } from './filmMap';
import type { Cut, FilmWorld, SoundScript } from './model';
import { captionOverlay, cardOverlay, hudOverlay } from './overlays';
import { reseaux } from './reseaux';
import { renderSoundtrack, soundscapeOf, wavFile, type Stems } from './soundtrack';

/**
 * La page de tournage (bande-annonce/index.html) : elle joue un montage, en temps réel pour le regarder et
 * l'écouter, ou image par image pour l'enregistrer (scripts/video.mjs). Elle n'est pas publiée avec le site.
 *
 * `?montage=accueil` (ou `reseaux`) choisit le montage ; `?enregistrement` retire les commandes, et attend que le
 * script demande chaque image : `film.seek(t)` la dessine, d'un coup. `film.soundtrack()` rend sa bande-son, en WAV.
 */

const MONTAGES: Record<string, (world: FilmWorld) => Cut> = { accueil, reseaux };

const params = new URLSearchParams(window.location.search);
const recording = params.has('enregistrement');
const chosen = params.get('montage') ?? 'accueil';
const makeCut = MONTAGES[chosen];
if (!makeCut) throw new Error(`Montage inconnu : ${chosen}. Montages : ${Object.keys(MONTAGES).join(', ')}`);

// La commune, comme le jeu la construit.
const commune = buildValDAlea();
const grid = buildWalkGrid(commune);
const elevation = buildElevation(commune);
const pathfinder = new Pathfinder(grid, PLAYER_RADIUS + 0.5, buildRoadMask(commune));
const cut = makeCut({ commune, pathfinder });
// Le feu, comme dans une partie où la clairière près de chez Lucien a été débroussaillée : il ne la traverse pas.
const forest = commune.grounds.find((ground) => ground.kind === 'foret')?.poly ?? null;
const fireField = commune.wildfire && forest ? buildFireField(commune.wildfire, [forest], commune.buildings.map((building) => building.rect)) : null;

// ----------------------------------------------------------------- Image
const root = document.documentElement;
root.dataset.mode = recording ? 'enregistrement' : 'apercu';
root.style.setProperty('--film-width', `${cut.width}px`);
root.style.setProperty('--film-height', `${cut.height}px`);
root.style.setProperty('--unit', String(cut.unit));
const frameElement = requireElement('film');
const canvas = requireElement<HTMLCanvasElement>('film-canvas');
canvas.width = cut.width;
canvas.height = cut.height;
const map = new FilmMap(canvas, { commune, elevation, fireField, unit: cut.unit });

const hud = hudOverlay(commune.name);
const caption = captionOverlay();
frameElement.append(hud.element, caption.element);
const card = cardOverlay(frameElement);

/** Dessine l'image de cet instant, entièrement : rien n'attend l'image suivante. */
function seek(t: number): void {
  const time = Math.min(Math.max(t, 0), cut.duration);
  const frame = cut.frame(time);
  map.draw(frame, time);
  hud.show(frame.hud);
  caption.show(frame.caption);
  card.show(frame.card);
}

// ----------------------------------------------------------------- Son
const withSound = (candidate: Cut): candidate is Cut & { sound: SoundScript } => candidate.sound !== undefined;
let rendered: Promise<AudioBuffer> | null = null;
/** La bande-son du montage, fabriquée une fois ; `null` pour un montage muet. */
const soundtrack = (): Promise<AudioBuffer> | null => (withSound(cut) ? (rendered ??= renderSoundtrack(cut, soundscapeOf(commune, elevation))) : null);

/**
 * La bande-son, en WAV, encodée en base 64 pour le script d'enregistrement ; `null` pour un montage muet. Pour régler
 * le mélange, ses deux parts se rendent aussi à part : `film.soundtrack({ bed: true, game: false })`.
 */
async function soundtrackWav(stems?: Stems): Promise<string | null> {
  const buffer = stems && withSound(cut) ? await renderSoundtrack(cut, soundscapeOf(commune, elevation), stems) : await soundtrack();
  if (!buffer) return null;
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, channel) => buffer.getChannelData(channel));
  const bytes = wavFile(channels, buffer.sampleRate);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

// Le texte est en police système, les portraits sont des images : on attend que tout soit prêt avant la première image.
const ready = document.fonts.ready
  .then(() => Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))))
  .then(() => {
    // Les fenêtres de décision ne sont construites qu'à leur première apparition : on les prépare toutes avant.
    for (let t = 0; t <= cut.duration; t += 0.5) if (cut.frame(t).card) seek(t);
    return Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
  })
  .then(() => seek(0));

Object.assign(window, {
  film: {
    cut: { id: cut.id, title: cut.title, width: cut.width, height: cut.height, fps: cut.fps, duration: cut.duration, poster: cut.poster, loop: cut.loop, sound: withSound(cut) },
    ready,
    seek,
    soundtrack: soundtrackWav,
  },
});

// ------------------------------------------------------------- Aperçu
// Pour regarder le montage dans le navigateur, et l'écouter : lecture, pause, et une glissière pour aller à un instant.
if (!recording) {
  document.title = `${cut.title} — tournage — Val-d'Aléa`;
  const play = requireElement<HTMLButtonElement>('film-play');
  const slider = requireElement<HTMLInputElement>('film-time');
  const clock = requireElement('film-clock');
  requireElement('film-title').textContent = cut.title;
  slider.max = String(cut.duration);
  slider.step = String(1 / cut.fps);

  let playing = false;
  let time = 0;
  let last = 0;
  let audio: AudioContext | null = null;
  let voice: AudioBufferSourceNode | null = null;
  let voiceStart = 0;
  let voiceOffset = 0;

  const show = (t: number): void => {
    time = t;
    seek(t);
    slider.value = String(t);
    clock.textContent = `${t.toFixed(1).replace('.', ',')} s sur ${cut.duration} s`;
  };
  const silence = (): void => {
    voice?.stop();
    voice = null;
  };
  /** Le son part de l'instant affiché ; tant qu'il joue, c'est lui qui donne l'heure. */
  async function listen(): Promise<void> {
    const buffer = await soundtrack();
    if (!buffer || !playing) return;
    audio ??= new AudioContext();
    await audio.resume();
    silence();
    voice = audio.createBufferSource();
    voice.buffer = buffer;
    voice.connect(audio.destination);
    voiceOffset = time;
    voiceStart = audio.currentTime;
    voice.start(0, time);
  }
  const tick = (now: number): void => {
    if (!playing) return;
    const elapsed = (now - last) / 1000;
    last = now;
    let next = voice && audio ? voiceOffset + (audio.currentTime - voiceStart) : time + elapsed;
    if (next >= cut.duration) {
      next = cut.loop ? next % cut.duration : cut.duration;
      if (cut.loop && voice) void listen();
    }
    show(next);
    if (!cut.loop && next >= cut.duration) setPlaying(false);
    else requestAnimationFrame(tick);
  };
  function setPlaying(on: boolean): void {
    playing = on;
    play.textContent = on ? 'Pause' : 'Lecture';
    if (on) {
      if (time >= cut.duration) show(0);
      last = performance.now();
      requestAnimationFrame(tick);
      void listen();
    } else {
      silence();
    }
  }
  play.addEventListener('click', () => setPlaying(!playing));
  slider.addEventListener('input', () => {
    setPlaying(false);
    show(Number(slider.value));
  });

  // La taille de l'image suit celle de la fenêtre ; la vidéo, elle, garde la sienne.
  const fit = (): void => {
    const room = Math.min(1, (window.innerWidth - 32) / cut.width, (window.innerHeight - 140) / cut.height);
    root.style.setProperty('--fit', String(Math.max(0.2, room)));
  };
  window.addEventListener('resize', fit);
  fit();

  // Avant la lecture, un passage rapide sur tout le montage prépare les tuiles du plan, et le son : la lecture ne saccade pas.
  void ready.then(async () => {
    clock.textContent = 'Préparation…';
    for (let t = 0; t <= cut.duration; t += 0.25) seek(t);
    await soundtrack();
    show(0);
    play.disabled = false;
  });
}
