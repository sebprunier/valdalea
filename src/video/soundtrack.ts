import { levelsOf, mixOf, QUIET, type Levels, type Listening } from '../audio/mix';
import { birdsong, buildAmbience, buildOutput, playCue } from '../audio/sound';
import { distToPolygon, type Vec } from '../core/geometry';
import { mulberry32 } from '../core/rng';
import { SKIES } from '../render/weather';
import type { Elevation } from '../world/elevation';
import { FIRE_OUT, FIRE_SPENT } from '../world/fire';
import type { Commune } from '../world/model';
import { playBed } from './bed';
import type { Cut, FilmFrame, SoundScript } from './model';
import { lerp } from './timeline';

/**
 * La bande-son d'un film, fabriquée hors du temps réel (OfflineAudioContext) avec le son du jeu lui-même : son
 * ambiance (la pluie, la rivière, le feu, l'usine), ses signaux et ses oiseaux, sous la nappe de fond du montage
 * (voir `bed`). L'ambiance est celle qu'on entendrait là où regarde la caméra, calculée comme pour le joueur
 * (audio/mix), sans l'habitude de l'oreille : un film est trop court pour qu'on s'y fasse.
 */

export const SAMPLE_RATE = 48000;
/** Pas auquel l'ambiance suit l'image, en secondes. */
const STEP = 0.1;
/** Temps que met l'ambiance à rejoindre son niveau, en secondes. */
const GLIDE = 0.4;

/** Ce qui, dans la commune, s'entend : la rivière (par le relief), la forêt et l'usine. */
export interface Soundscape {
  elevation: Elevation;
  forest: readonly Vec[] | null;
  plant: readonly Vec[] | null;
}

export function soundscapeOf(commune: Commune, elevation: Elevation): Soundscape {
  return {
    elevation,
    forest: commune.grounds.find((ground) => ground.kind === 'foret')?.poly ?? null,
    plant: commune.grounds.find((ground) => ground.kind === 'industrie')?.poly ?? null,
  };
}

/** La force du feu pour l'oreille, comme dans le jeu : il enfle en avançant, puis s'éteint une fois fixé. */
function fireStrength(level: number): number {
  if (level <= 0) return 0;
  if (level > FIRE_SPENT) return Math.max(0, (FIRE_OUT - level) / (FIRE_OUT - FIRE_SPENT));
  return 0.35 + 0.65 * level;
}

/** Ce qu'on entendrait là où regarde la caméra. */
export function listeningAt(frame: FilmFrame, scape: Soundscape): Listening {
  const { from, to, mix } = frame.sky;
  const center = { x: frame.view.x, y: frame.view.y };
  const { elevation } = scape;
  // Comme pour le joueur (ui/app) : on regarde aussi de part et d'autre, pour entendre l'eau depuis un pont.
  const height = Math.min(elevation.at(center), elevation.at({ x: center.x - 70, y: center.y }), elevation.at({ x: center.x + 70, y: center.y }));
  return {
    sky: { rain: lerp(SKIES[from].rain, SKIES[to].rain, mix), wind: lerp(SKIES[from].wind, SKIES[to].wind, mix), daylight: lerp(SKIES[from].daylight, SKIES[to].daylight, mix) },
    height,
    flood: frame.flood.level * frame.flood.opacity,
    toForest: scape.forest ? distToPolygon(center, scape.forest) : Infinity,
    toPlant: scape.plant ? distToPolygon(center, scape.plant) : Infinity,
    fire: fireStrength(frame.fire.level) * frame.fire.opacity,
  };
}

/** Le niveau de chaque source de l'ambiance à cet instant du film. */
export function ambienceAt(cut: Cut & { sound: SoundScript }, t: number, scape: Soundscape): Levels {
  const levels = levelsOf(mixOf(listeningAt(cut.frame(t), scape)));
  const share = cut.sound.ambience(t);
  return Object.fromEntries(Object.entries(levels).map(([source, level]) => [source, level * share])) as unknown as Levels;
}

/** Les deux parts de la bande-son, qu'on peut écouter ou mesurer à part pour régler le mélange. */
export interface Stems {
  /** La nappe de fond. */
  bed: boolean;
  /** Le son du jeu : l'ambiance, les signaux, les oiseaux. */
  game: boolean;
}

/** Fabrique la bande-son entière d'un montage, en stéréo. */
export async function renderSoundtrack(cut: Cut & { sound: SoundScript }, scape: Soundscape, stems: Stems = { bed: true, game: true }): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext({ numberOfChannels: 2, length: Math.ceil(cut.duration * SAMPLE_RATE), sampleRate: SAMPLE_RATE });
  // La sortie du jeu : son limiteur écarte toute saturation.
  const { input } = buildOutput(ctx, 100);
  if (stems.bed) playBed(ctx, input, cut.sound, cut.duration);
  if (!stems.game) return ctx.startRendering();

  const ambience = buildAmbience(ctx, input);
  ambience.set(QUIET, 0);
  ambience.set(ambienceAt(cut, 0, scape), 0);
  // L'ambiance suit l'image : le rendu s'arrête à chaque pas, le temps de régler les niveaux.
  for (let step = 1; step * STEP < cut.duration; step++) {
    const at = step * STEP;
    void ctx.suspend(at).then(() => {
      ambience.set(ambienceAt(cut, at, scape), GLIDE);
      void ctx.resume();
    });
  }
  for (const { at, cue, level } of cut.sound.cues) {
    const volume = ctx.createGain();
    volume.gain.value = level;
    volume.connect(input);
    playCue(ctx, volume, cue, at);
  }
  cut.sound.birds.forEach(({ at, song, level }, index) => birdsong(ctx, input, at, song, level, mulberry32(1958 + index)));
  return ctx.startRendering();
}

/** Un fichier WAV (PCM 16 bits), à partir des échantillons de chaque voie, entre -1 et 1. */
export function wavFile(channels: readonly Float32Array[], sampleRate: number): Uint8Array {
  const count = channels.length;
  const frames = channels[0]?.length ?? 0;
  const size = frames * count * 2;
  const bytes = new Uint8Array(44 + size);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string): void => {
    for (let i = 0; i < value.length; i++) view.setUint8(offset + i, value.charCodeAt(i));
  };
  text(0, 'RIFF');
  view.setUint32(4, 36 + size, true);
  text(8, 'WAVE');
  text(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, count, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * count * 2, true);
  view.setUint16(32, count * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, size, true);
  let offset = 44;
  for (let i = 0; i < frames; i++) {
    for (let channel = 0; channel < count; channel++) {
      const sample = Math.max(-1, Math.min(1, channels[channel][i]));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }
  return bytes;
}
