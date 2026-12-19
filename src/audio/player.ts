import { karplusStrong } from '../core/audio/synth';
import { midiToFrequency } from '../core/theory/pitch';
import { audioContext, audioOut } from './metronome';

/**
 * Reprodução de referência — especificação §12.5 e Módulo H.
 * Som de violão nylon gravado (pacote "ClassicalGuitar-multisampled" de quartertone,
 * Freesound, licença CC BY 4.0, via nbrosowsky/tonejs-instruments). As gravações ficam
 * em public/sons/violao e vão junto com o app (funciona sem internet). Cada nota usa a
 * gravação mais próxima, afinada por playbackRate (no máximo 2 semitons). Enquanto as
 * gravações carregam — ou se falharem — usa a corda sintetizada (Karplus–Strong).
 * As alturas são SOANTES (MIDI).
 */
export interface PlayEvent {
  readonly midi: number;
  /** Início em segundos a partir do começo da sequência. */
  readonly at: number;
  readonly dur: number;
}

/** Gravações disponíveis: nome do arquivo → MIDI. */
const SAMPLES: ReadonlyArray<readonly [string, number]> = [
  ['D2', 38], ['E2', 40], ['Gs2', 44], ['B2', 47], ['D3', 50], ['Fs3', 54], ['A3', 57],
  ['Cs4', 61], ['E4', 64], ['Gs4', 68], ['B4', 71], ['D5', 74], ['Fs5', 78], ['A5', 81],
];

/** Gravação mais próxima de `midi` (índice em SAMPLES). */
export function nearestSample(midi: number): number {
  let best = 0;
  for (let i = 1; i < SAMPLES.length; i++) if (Math.abs(SAMPLES[i]![1] - midi) < Math.abs(SAMPLES[best]![1] - midi)) best = i;
  return best;
}

let buffers: (AudioBuffer | null)[] | null = null;
let loading: Promise<boolean> | null = null;

/** Carrega as gravações (uma vez). Resolve `true` se todas carregaram. */
export function loadGuitar(): Promise<boolean> {
  if (!loading) {
    const ctx = audioContext();
    const base = `${import.meta.env.BASE_URL}sons/violao/`;
    loading = Promise.all(
      SAMPLES.map(([name]) =>
        fetch(base + name + '.mp3')
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
          .then((b) => ctx.decodeAudioData(b))
          .catch(() => null),
      ),
    ).then((bs) => {
      buffers = bs;
      return bs.every(Boolean);
    });
  }
  return loading;
}

/** Espera as gravações no máximo `ms`; depois segue (com a corda sintetizada se preciso). */
function ready(ms: number): Promise<void> {
  return Promise.race([loadGuitar().then(() => undefined), new Promise<void>((r) => setTimeout(r, ms))]);
}

interface Playing { stop(): void }
let current: Playing | null = null;

function playSampled(ctx: AudioContext, events: readonly PlayEvent[], aRef: number, gain: number, bufs: (AudioBuffer | null)[]): Playing {
  const t0 = ctx.currentTime + 0.03;
  const bus = ctx.createGain();
  // vários sons juntos: um compressor suave evita estourar
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -10;
  comp.ratio.value = 4;
  bus.gain.value = gain * 1.6;
  bus.connect(comp).connect(audioOut());
  const tune = aRef / 440;
  const sources: AudioBufferSourceNode[] = [];
  for (const e of events) {
    const i = nearestSample(e.midi);
    const buf = bufs[i];
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = 2 ** ((e.midi - SAMPLES[i]![1]) / 12) * tune;
    const g = ctx.createGain();
    const start = t0 + e.at;
    // deixa a nota soar o tempo dela e solta devagar, como abafar a corda
    const ring = Math.max(e.dur, 0.25);
    const end = Math.min(start + ring + 0.35, start + buf.duration / src.playbackRate.value);
    g.gain.setValueAtTime(1, start);
    g.gain.setValueAtTime(1, Math.max(start, end - 0.35));
    g.gain.linearRampToValueAtTime(0.0001, end);
    src.connect(g).connect(bus);
    src.start(start);
    src.stop(end + 0.02);
    sources.push(src);
  }
  return {
    stop() {
      // solta rápido (sem estalo) e desliga
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      setTimeout(() => {
        for (const s of sources) {
          try {
            s.stop();
          } catch {
            /* já parado */
          }
        }
        bus.disconnect();
      }, 150);
    },
  };
}

function playSynth(ctx: AudioContext, events: readonly PlayEvent[], aRef: number, gain: number, total: number): Playing {
  const sr = ctx.sampleRate;
  const buf = ctx.createBuffer(1, Math.ceil(sr * total), sr);
  const data = buf.getChannelData(0);
  events.forEach((e, i) => {
    const tone = karplusStrong(midiToFrequency(e.midi, aRef), sr, e.dur + 0.25, i + 11, 0.997);
    const start = Math.floor(e.at * sr);
    for (let k = 0; k < tone.length && start + k < data.length; k++) data[start + k]! += tone[k]! * 0.6;
  });
  // evita saturação quando várias notas soam juntas
  let peak = 0;
  for (let k = 0; k < data.length; k++) peak = Math.max(peak, Math.abs(data[k]!));
  if (peak > 0.95) for (let k = 0; k < data.length; k++) data[k] = (data[k]! / peak) * 0.95;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(g).connect(audioOut());
  src.start();
  return {
    stop() {
      try {
        src.stop();
      } catch {
        /* já parado */
      }
    },
  };
}

export async function playEvents(events: readonly PlayEvent[], aRef = 440, gain = 0.5): Promise<number> {
  const ctx = audioContext();
  if (ctx.state !== 'running') await ctx.resume();
  stopPlayback();
  if (events.length === 0) return 0;
  const total = Math.max(...events.map((e) => e.at + e.dur)) + 0.3;
  await ready(2500);
  current = buffers?.every(Boolean) ? playSampled(ctx, events, aRef, gain, buffers) : playSynth(ctx, events, aRef, gain, total);
  return total;
}

export function stopPlayback() {
  current?.stop();
  current = null;
}

/** Notas em sequência. */
export const melodic = (midis: readonly number[], step = 0.6): PlayEvent[] => midis.map((m, i) => ({ midi: m, at: i * step, dur: step }));
/** Notas juntas (acorde / intervalo harmônico), com leve rasgueado. */
export const harmonic = (midis: readonly number[], at = 0, dur = 1.6, strum = 0.025): PlayEvent[] =>
  [...midis].sort((a, b) => a - b).map((m, i) => ({ midi: m, at: at + i * strum, dur }));

/**
 * Cadência I–IV–V–I na tonalidade (tônica soante `tonicMidi`), para estabelecer o
 * contexto tonal antes de perguntas funcionais.
 */
export function cadence(tonicMidi: number): PlayEvent[] {
  const t = tonicMidi;
  const chords = [
    [t - 12, t, t + 4, t + 7],
    [t - 7, t + 5, t + 9, t + 12],
    [t - 5, t + 2, t + 7, t + 11],
    [t - 12, t, t + 4, t + 7],
  ];
  return chords.flatMap((c, i) => harmonic(c, i * 0.8, 0.8));
}
