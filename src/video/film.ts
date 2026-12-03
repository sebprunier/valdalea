import '../styles/bande-annonce.css';
import { PLAYER_RADIUS } from '../game/constants';
import { SKIES } from '../render/weather';
import { h, icon, requireElement } from '../ui/dom';
import { buildElevation } from '../world/elevation';
import { buildFireField } from '../world/fire';
import { buildRoadMask, buildWalkGrid } from '../world/grid';
import { Pathfinder } from '../world/pathfinding';
import { buildValDAlea } from '../world/valdalea';
import { accueil } from './accueil';
import { FilmMap } from './filmMap';
import type { Cut, FilmWorld, HudShot } from './model';

/**
 * La page de tournage (bande-annonce/index.html) : elle joue un montage, en temps réel pour le regarder, ou image
 * par image pour l'enregistrer (scripts/video.mjs). Elle n'est pas publiée avec le site.
 *
 * `?montage=accueil` choisit le montage ; `?enregistrement` retire les commandes, et attend que le script demande
 * chaque image : `film.seek(t)` la dessine, d'un coup.
 */

const MONTAGES: Record<string, (world: FilmWorld) => Cut> = { accueil };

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

// La barre du jeu, réduite à ce qui situe l'image (voir HudShot).
const hudSector = h('span', { class: 'film-hud__sector' });
const hudChapter = h('span', { class: 'film-hud__chapter' });
const hudWeatherIcon = h('span', { class: 'chip__icon' });
const hudWeatherText = h('span');
const hudVigilanceText = h('span');
const hudVigilance = h('span', { class: 'chip chip--vigilance' }, h('span', { class: 'swatch' }), hudVigilanceText);
const hud = h(
  'div',
  { class: 'film-hud' },
  h('p', { class: 'film-hud__where' }, h('span', { class: 'film-hud__commune' }, commune.name), hudSector, hudChapter),
  h('p', { class: 'film-hud__status' }, h('span', { class: 'chip' }, hudWeatherIcon, hudWeatherText), hudVigilance),
);
frameElement.append(hud);
let shownSky: string | null = null;

function showHud(shot: HudShot | null): void {
  hud.hidden = shot === null;
  if (!shot) return;
  hud.style.opacity = String(shot.opacity);
  hudSector.textContent = shot.sector;
  hudChapter.textContent = shot.chapter;
  if (shot.sky !== shownSky) {
    shownSky = shot.sky;
    hudWeatherIcon.replaceChildren(icon(SKIES[shot.sky].icon));
    hudWeatherText.textContent = SKIES[shot.sky].label;
  }
  hudVigilance.dataset.level = shot.vigilance.level;
  hudVigilanceText.textContent = shot.vigilance.text;
}

/** Dessine l'image de cet instant, entièrement : rien n'attend l'image suivante. */
function seek(t: number): void {
  const time = Math.min(Math.max(t, 0), cut.duration);
  const frame = cut.frame(time);
  map.draw(frame, time);
  showHud(frame.hud);
}

// Le texte de la barre est en police système : on attend qu'elle soit prête avant la première image.
const ready = document.fonts.ready.then(() => seek(0));

Object.assign(window, {
  film: { cut: { id: cut.id, title: cut.title, width: cut.width, height: cut.height, fps: cut.fps, duration: cut.duration, poster: cut.poster, loop: cut.loop }, ready, seek },
});

// ------------------------------------------------------------- Aperçu
// Pour regarder le montage dans le navigateur : lecture, pause, et une glissière pour aller à un instant.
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
  const show = (t: number): void => {
    time = t;
    seek(t);
    slider.value = String(t);
    clock.textContent = `${t.toFixed(1).replace('.', ',')} s sur ${cut.duration} s`;
  };
  const tick = (now: number): void => {
    if (!playing) return;
    const elapsed = (now - last) / 1000;
    last = now;
    let next = time + elapsed;
    if (next >= cut.duration) next = cut.loop ? next % cut.duration : cut.duration;
    show(next);
    if (!cut.loop && next >= cut.duration) setPlaying(false);
    else requestAnimationFrame(tick);
  };
  function setPlaying(on: boolean): void {
    playing = on;
    play.textContent = on ? 'Pause' : 'Lecture';
    if (on) {
      last = performance.now();
      requestAnimationFrame(tick);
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

  // Avant la lecture, un passage rapide sur tout le montage prépare les tuiles du plan : la lecture ne saccade pas.
  void ready.then(() => {
    clock.textContent = 'Préparation…';
    for (let t = 0; t <= cut.duration; t += 0.25) seek(t);
    show(0);
    play.disabled = false;
  });
}
