import { mulberry32 } from '../core/rng';
import type { SoundScript } from './model';

/**
 * La nappe de fond d'un film : une musique légère, fabriquée comme le son du jeu, sans fichier ni rien d'emprunté.
 * Des accords tenus, aux ondes adoucies par un filtre, qui se fondent de l'un à l'autre ; une basse ronde ; quelques
 * notes égrenées par-dessus, une à une ; et une réverbération, qui les éloigne. Elle reste derrière l'ambiance du
 * jeu, qui raconte ce qui se passe.
 */

/** Fréquence d'une note MIDI, en hertz (69 : le la à 440 Hz). */
export const hertzOf = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** Niveau général de la nappe, quand le montage la veut entière : bien en dessous de l'ambiance du jeu. */
const BED = 0.33;
/** Montée et extinction d'un accord, en secondes : chacun se fond dans le suivant. */
const ATTACK = 1.8;
const RELEASE = 2.4;
/** Écart entre deux notes égrenées, en secondes, et l'ordre dans lequel elles parcourent l'accord. */
const STEP = 0.62;
const PATTERN = [0, 2, 1, 3, 2, 1] as const;
/** Pas auquel les niveaux suivent le montage, en secondes. */
const TICK = 0.1;

function gainNode(ctx: BaseAudioContext, value: number): GainNode {
  const node = ctx.createGain();
  node.gain.value = value;
  return node;
}

/** Le niveau d'une piste, suivi pas à pas sur toute la durée. */
function follow(param: AudioParam, level: (t: number) => number, scale: number, duration: number): void {
  param.setValueAtTime(level(0) * scale, 0);
  for (let t = TICK; t <= duration + 1e-9; t += TICK) param.linearRampToValueAtTime(level(t) * scale, t);
}

/** Une salle : un bruit qui s'éteint en quelques secondes, un peu différent à gauche et à droite. */
function room(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.round(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel);
    const random = mulberry32(1958 + channel);
    for (let i = 0; i < length; i++) samples[i] = (random() * 2 - 1) * Math.exp((-3.2 * i) / length) * 0.5;
  }
  return buffer;
}

/** Une note tenue de la nappe : deux ondes un peu désaccordées, qui montent, tiennent, puis s'éteignent. */
function held(ctx: BaseAudioContext, out: AudioNode, hertz: number, from: number, to: number, peak: number, type: OscillatorType, pan: number): void {
  const envelope = gainNode(ctx, 0);
  envelope.gain.setValueAtTime(0, from);
  envelope.gain.linearRampToValueAtTime(peak, from + ATTACK);
  envelope.gain.setValueAtTime(peak, Math.max(from + ATTACK, to));
  envelope.gain.linearRampToValueAtTime(0, Math.max(from + ATTACK, to) + RELEASE);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  envelope.connect(panner).connect(out);
  for (const cents of type === 'sine' ? [0] : [-7, 7]) {
    const oscillator = ctx.createOscillator();
    oscillator.type = type;
    oscillator.frequency.value = hertz;
    oscillator.detune.value = cents;
    oscillator.connect(envelope);
    oscillator.start(from);
    oscillator.stop(Math.max(from + ATTACK, to) + RELEASE + 0.05);
  }
}

/** Une note égrenée : attaque franche, longue extinction, comme une corde pincée. */
function plucked(ctx: BaseAudioContext, out: AudioNode, hertz: number, at: number, peak: number, pan: number): void {
  const envelope = gainNode(ctx, 0);
  envelope.gain.setValueAtTime(0, at);
  envelope.gain.linearRampToValueAtTime(peak, at + 0.01);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + 1.9);
  const panner = ctx.createStereoPanner();
  panner.pan.value = pan;
  envelope.connect(panner).connect(out);
  for (const [ratio, level] of [
    [1, 1],
    [2, 0.25],
  ] as const) {
    const oscillator = ctx.createOscillator();
    oscillator.type = 'triangle';
    oscillator.frequency.value = hertz * ratio;
    const partial = gainNode(ctx, level);
    oscillator.connect(partial).connect(envelope);
    oscillator.start(at);
    oscillator.stop(at + 2);
  }
}

/** Fait jouer la nappe de fond du montage, du début à la fin, sur `out`. */
export function playBed(ctx: BaseAudioContext, out: AudioNode, script: SoundScript, duration: number): void {
  const master = gainNode(ctx, 0);
  follow(master.gain, script.bed, BED, duration);
  master.connect(out);
  // Une part du son passe par la salle : la nappe se tient au loin.
  const bus = gainNode(ctx, 1);
  const reverb = ctx.createConvolver();
  reverb.buffer = room(ctx, 3.4);
  bus.connect(gainNode(ctx, 0.7)).connect(master);
  bus.connect(reverb).connect(gainNode(ctx, 0.45)).connect(master);

  // Les accords : la nappe, adoucie par un filtre qui respire lentement.
  const soften = ctx.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 1050;
  soften.Q.value = 0.6;
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.06;
  breath.connect(gainNode(ctx, 220)).connect(soften.frequency);
  breath.start(0);
  soften.connect(bus);
  const arpeggio = gainNode(ctx, 0);
  follow(arpeggio.gain, script.arpeggio, 1, duration);
  arpeggio.connect(bus);

  const { chords } = script;
  chords.forEach((chord, index) => {
    const from = chord.at;
    const to = chords[index + 1]?.at ?? duration;
    held(ctx, bus, hertzOf(chord.bass), from, to, 0.11, 'sine', 0);
    chord.notes.forEach((note, voice) => {
      const pan = chord.notes.length > 1 ? -0.45 + (0.9 * voice) / (chord.notes.length - 1) : 0;
      held(ctx, soften, hertzOf(note), from, to, 0.024, 'sawtooth', pan);
    });
    // Les notes égrenées : l'accord, une octave plus haut, une note à la fois.
    let step = 0;
    for (let at = from + 0.3; at < to - 0.2; at += STEP, step++) {
      const voice = PATTERN[step % PATTERN.length] % chord.notes.length;
      plucked(ctx, arpeggio, hertzOf(chord.notes[voice] + 12), at, 0.04, voice % 2 === 0 ? -0.3 : 0.3);
    }
  });
}
