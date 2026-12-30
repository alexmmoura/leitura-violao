import { soundingAt, type FretLocation, type Instrument } from '../instrument/instrument';
import type { Rng } from '../exercise/rng';
import { chordSymbol, chordTones, type Chord, type ChordQuality } from '../theory/chords';
import { parseIntervalCode, transpose } from '../theory/intervals';
import { alterSymbol, pitchClass, spelledToMidi, type Naming, type SpelledPitch } from '../theory/pitch';
import { cagedShapes } from './caged';
import { enumerateVoicings, evaluateVoicing } from './voicing';

/**
 * Campo harmônico — "que acorde mora em cada grau de cada tom".
 * Junta três coisas no mesmo exercício: harmonia (graus e acordes), notas no braço
 * (achar a fundamental) e leitura de tablatura (reconhecer o acorde desenhado).
 *
 * As notas são GRAFADAS (Fá♯ maior tem Mi♯, não Fá), por isso tudo parte de
 * SpelledPitch + transposição por intervalo.
 */
export type FieldMode = 'major' | 'minor';
export type FieldFamily = 3 | 4;

export interface FieldKey {
  readonly tonic: SpelledPitch;
  readonly mode: FieldMode;
}

const STEPS: Readonly<Record<FieldMode, readonly string[]>> = {
  major: ['P1', 'M2', 'M3', 'P4', 'P5', 'M6', 'M7'],
  minor: ['P1', 'M2', 'm3', 'P4', 'P5', 'm6', 'm7'],
};
const QUALITIES: Readonly<Record<FieldMode, Readonly<Record<FieldFamily, readonly ChordQuality[]>>>> = {
  major: { 3: ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'], 4: ['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'm7b5'] },
  minor: { 3: ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'], 4: ['min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7', 'dom7'] },
};
/** Algarismo romano de cada grau (o tom menor marca os graus abaixados). */
export const DEGREE_ROMAN: Readonly<Record<FieldMode, readonly string[]>> = {
  major: ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'],
  minor: ['I', 'II', '♭III', 'IV', 'V', '♭VI', '♭VII'],
};
const DEGREE_SUFFIX: Readonly<Record<ChordQuality, string>> = {
  maj: '',
  min: 'm',
  dim: '°',
  aug: '+',
  maj7: '7M',
  dom7: '7',
  min7: 'm7',
  m7b5: 'm7(♭5)',
  dim7: '°7',
};
export const FUNCTION_OF: Readonly<Record<FieldMode, readonly ('T' | 'S' | 'D')[]>> = {
  major: ['T', 'S', 'T', 'S', 'D', 'T', 'D'],
  minor: ['T', 'S', 'T', 'S', 'D', 'S', 'D'],
};
export const FUNCTION_LABEL = { T: 'tônica', S: 'subdominante', D: 'dominante' } as const;

export const DEGREE_NAMES = ['Tônica', 'Supertônica', 'Mediante', 'Subdominante', 'Dominante', 'Superdominante', 'Sensível'] as const;

/** Nome do grau. No menor natural o ♭VII fica um tom abaixo da tônica: é subtônica, não sensível. */
export function degreeName(mode: FieldMode, degree: number): string {
  return mode === 'minor' && degree === 6 ? 'subtônica' : DEGREE_NAMES[degree]!.toLowerCase();
}

export interface FieldChord {
  /** 0–6 (I a VII). */
  readonly degree: number;
  /** "IIm", "V7", "VIIm7(♭5)"… */
  readonly label: string;
  readonly chord: Chord;
}

export function fieldChords(key: FieldKey, family: FieldFamily): FieldChord[] {
  return STEPS[key.mode].map((code, i) => {
    const root = code === 'P1' ? key.tonic : transpose(key.tonic, parseIntervalCode(code)!, 'asc');
    const quality = QUALITIES[key.mode][family][i]!;
    return { degree: i, label: `${DEGREE_ROMAN[key.mode][i]}${DEGREE_SUFFIX[quality]}`, chord: { root, quality } };
  });
}

/** Nome do tom só com a cifra: "A♭" é maior, "F♯m" é menor. */
export function keyName(key: FieldKey): string {
  return keyId(key);
}

/** Id curto do tom: "G", "B♭", "F♯m". */
export function keyId(key: FieldKey): string {
  return `${key.tonic.letter}${alterSymbol(key.tonic.alter)}${key.mode === 'minor' ? 'm' : ''}`;
}

// ---------------------------------------------------------------- caminho de estudo

const sp = (letter: SpelledPitch['letter'], alter: SpelledPitch['alter'] = 0): SpelledPitch => ({ letter, alter, octave: 3 });
const MAJOR_PATH: SpelledPitch[] = [sp('C'), sp('G'), sp('F'), sp('D'), sp('A'), sp('B', -1), sp('E'), sp('E', -1), sp('B'), sp('A', -1), sp('D', -1)];
const MINOR_PATH: SpelledPitch[] = [sp('A'), sp('E'), sp('D'), sp('B'), sp('G'), sp('F', 1), sp('C'), sp('C', 1), sp('F')];

export interface FieldStep {
  readonly key: FieldKey;
  readonly family: FieldFamily;
}

/**
 * Ordem de estudo: tons maiores com tríades (dos mais simples aos com mais
 * acidentes), menores com tríades, e depois os dois de novo com tétrades.
 */
export const FIELD_PATH: readonly FieldStep[] = [
  ...MAJOR_PATH.map((tonic) => ({ key: { tonic, mode: 'major' as const }, family: 3 as const })),
  ...MINOR_PATH.map((tonic) => ({ key: { tonic, mode: 'minor' as const }, family: 3 as const })),
  ...MAJOR_PATH.map((tonic) => ({ key: { tonic, mode: 'major' as const }, family: 4 as const })),
  ...MINOR_PATH.map((tonic) => ({ key: { tonic, mode: 'minor' as const }, family: 4 as const })),
];

/** Item de conhecimento do passo: "campo:G:3", "campo:F♯m:4". */
export const fieldKc = (s: FieldStep) => `campo:${keyId(s.key)}:${s.family}`;

export function parseFieldKc(id: string): FieldStep | null {
  return FIELD_PATH.find((s) => fieldKc(s) === id) ?? null;
}

export function stepLabel(s: FieldStep, _naming?: Naming): string {
  return `${keyName(s.key)} · ${s.family === 3 ? 'tríades' : 'tétrades'}`;
}

export interface FieldAttempt {
  readonly kcId: string;
  readonly correct: boolean;
}

/** Acertos nas últimas 10 respostas de um passo para passar ao próximo. */
export const FIELD_PASS = 8;
const WINDOW = 10;

/**
 * Passo atual: o primeiro do caminho ainda não firmado (8 acertos em 10 respostas
 * seguidas daquele tom, alguma vez). Um passo firmado não volta atrás por um erro na
 * revisão; os anteriores entram misturados como revisão.
 */
function everPassed(results: readonly boolean[]): boolean {
  for (let end = Math.min(WINDOW, results.length); end <= results.length; end++) {
    if (results.slice(Math.max(0, end - WINDOW), end).filter(Boolean).length >= FIELD_PASS) return true;
  }
  return false;
}

export function fieldLevel(attempts: readonly FieldAttempt[]): number {
  const byKc = new Map<string, boolean[]>();
  for (const a of attempts) {
    if (!a.kcId.startsWith('campo:')) continue;
    const l = byKc.get(a.kcId) ?? [];
    l.push(a.correct);
    byKc.set(a.kcId, l);
  }
  for (let i = 0; i < FIELD_PATH.length; i++) {
    if (!everPassed(byKc.get(fieldKc(FIELD_PATH[i]!)) ?? [])) return i;
  }
  return FIELD_PATH.length - 1;
}

/** Quantos acertos nas últimas 10 respostas do passo (para mostrar o progresso). */
export function stepScore(attempts: readonly FieldAttempt[], step: FieldStep): { right: number; total: number } {
  const last = attempts.filter((a) => a.kcId === fieldKc(step)).slice(-WINDOW);
  return { right: last.filter((a) => a.correct).length, total: last.length };
}

// ---------------------------------------------------------------- perguntas

export type FieldQuestionType = 'degree>chord' | 'chord>degree' | 'tab>chord' | 'staff>chord' | 'find-root';
/** Perguntas que mostram o acorde montado (na tablatura ou no pentagrama) e pedem a cifra. */
export const isReading = (t: FieldQuestionType): boolean => t === 'tab>chord' || t === 'staff>chord';

export interface FieldQuestion {
  readonly type: FieldQuestionType;
  readonly step: FieldStep;
  readonly field: readonly FieldChord[];
  /** O acorde perguntado. */
  readonly target: FieldChord;
  /** Opções de cifra (degree>chord e leitura do acorde). */
  readonly options: readonly Chord[];
  /** Digitação mostrada em tablatura ou no pentagrama. */
  readonly voicing: readonly FretLocation[];
}

const sameChord = (a: Chord, b: Chord) => chordSymbol(a) === chordSymbol(b);

/**
 * Digitação curta do acorde para mostrar em tablatura: formas CAGED para as tríades
 * maiores e menores; para as demais, três ou quatro cordas vizinhas, o mais perto
 * da pestana possível.
 */
export function fieldVoicing(chord: Chord, inst: Instrument, rng: Rng): FretLocation[] {
  const caged = cagedShapes(chord, inst).filter((v) => Math.max(...v.locs.map((l) => l.fret)) <= 12);
  if (caged.length) return rng.pick(caged.slice(0, 3)).locs;
  const sets = chord.quality === 'dim' || chord.quality === 'aug' ? [[1, 2, 3], [2, 3, 4], [3, 4, 5]] : [[1, 2, 3, 4], [2, 3, 4, 5], [1, 2, 3, 5]];
  const all = sets
    .flatMap((s) => enumerateVoicings(chord, s, inst, { maxFret: 10 }))
    .filter((v) => evaluateVoicing(v, { chord }, inst).correct)
    .sort((a, b) => Math.max(...a.map((l) => l.fret)) - Math.max(...b.map((l) => l.fret)));
  if (!all.length) throw new Error(`Sem digitação para ${chordSymbol(chord)}`);
  return rng.pick(all.slice(0, 4));
}

/** Formas móveis usuais das outras qualidades (corda 6 → 1), com a corda da fundamental. */
const SHAPES: Partial<Record<ChordQuality, readonly (readonly [number, readonly (number | null)[]])[]>> = {
  dim: [[5, [null, 0, 1, 2, 1, null]], [4, [null, null, 0, 1, 3, 1]], [6, [0, 1, 2, 0, null, null]]],
  maj7: [[5, [null, 0, 2, 1, 2, 0]], [6, [0, null, 1, 1, 0, null]], [4, [null, null, 0, 2, 2, 2]], [5, [null, 3, 2, 0, 0, 0]]],
  dom7: [[5, [null, 0, 2, 0, 2, 0]], [6, [0, 2, 0, 1, 0, 0]], [4, [null, null, 0, 2, 1, 2]], [5, [null, 3, 2, 3, 1, null]]],
  min7: [[5, [null, 0, 2, 0, 1, 0]], [6, [0, 2, 0, 0, 0, 0]], [4, [null, null, 0, 2, 1, 1]]],
  m7b5: [[5, [null, 0, 1, 0, 1, null]], [6, [1, null, 1, 1, 0, null]], [4, [null, null, 0, 1, 1, 1]]],
};
const lowest = (v: readonly FretLocation[]) => Math.min(...v.map((l) => l.fret));
const highest = (v: readonly FretLocation[]) => Math.max(...v.map((l) => l.fret));
export const voicingId = (v: readonly FretLocation[]) => [...v].sort((a, b) => b.string - a.string).map((l) => `${l.string}:${l.fret}`).join(' ');

const within = (a: readonly FretLocation[], b: readonly FretLocation[]) => a.every((l) => b.some((m) => m.string === l.string && m.fret === l.fret));

/** As formas usuais de montar o acorde até a casa 12, da pestana para o corpo, incluindo a que foi perguntada. */
export function chordShapes(chord: Chord, inst: Instrument, asked: readonly FretLocation[]): (readonly FretLocation[])[] {
  const root = pitchClass(spelledToMidi(chord.root));
  const moved = (SHAPES[chord.quality] ?? []).map(([rootString, frets]) => {
    const at = pitchClass(soundingAt({ string: rootString, fret: frets[6 - rootString]! }, inst));
    const shift = (root - at + 12) % 12;
    return frets.flatMap((f, i) => (f === null ? [] : [{ string: 6 - i, fret: f + shift }]));
  });
  const out = new Map<string, readonly FretLocation[]>([[voicingId(asked), asked]]);
  for (const v of [...cagedShapes(chord, inst).map((c) => c.locs), ...moved]) {
    // a perguntada pode ser um pedaço de uma forma maior: seria a mesma, não outra
    if (highest(v) <= Math.min(12, inst.frets) && !within(asked, v) && !within(v, asked)) out.set(voicingId(v), v);
  }
  return [...out.values()].sort((a, b) => lowest(a) - lowest(b) || highest(a) - highest(b));
}

/** Quatro cifras: a certa e três que confundem (outros graus do tom ou a mesma fundamental com outra qualidade). */
function chordOptions(target: FieldChord, field: readonly FieldChord[], rng: Rng): Chord[] {
  const out: Chord[] = [target.chord];
  const swap: Readonly<Partial<Record<ChordQuality, ChordQuality[]>>> = {
    maj: ['min', 'dim'],
    min: ['maj', 'dim'],
    dim: ['min', 'maj'],
    maj7: ['dom7', 'min7'],
    dom7: ['maj7', 'min7'],
    min7: ['maj7', 'dom7', 'm7b5'],
    m7b5: ['min7', 'dim7'],
  };
  const pool: Chord[] = [
    ...(swap[target.chord.quality] ?? []).map((quality) => ({ root: target.chord.root, quality })),
    ...field.filter((f) => f !== target).map((f) => f.chord),
  ];
  while (out.length < 4 && pool.length) {
    const c = pool.splice(rng.int(0, pool.length - 1), 1)[0]!;
    if (!out.some((o) => sameChord(o, c))) out.push(c);
  }
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const TYPES: readonly FieldQuestionType[] = ['degree>chord', 'chord>degree', 'tab>chord', 'staff>chord', 'find-root'];

/**
 * Pergunta de um passo. `avoid` evita repetir o mesmo acorde logo em seguida.
 * Os graus I, IV e V (os mais usados) aparecem um pouco mais.
 */
export function makeFieldQuestion(step: FieldStep, inst: Instrument, rng: Rng, opts: { type?: FieldQuestionType; avoid?: number } = {}): FieldQuestion {
  const field = fieldChords(step.key, step.family);
  const weights = [3, 2, 1.5, 3, 3, 2, 1.5];
  let degree = 0;
  for (let tries = 0; tries < 10; tries++) {
    let r = rng.next() * weights.reduce((s, w) => s + w, 0);
    degree = weights.findIndex((w) => (r -= w) < 0);
    if (degree < 0) degree = 0;
    if (degree !== opts.avoid) break;
  }
  const target = field[degree]!;
  const type = opts.type ?? rng.pick(TYPES);
  return {
    type,
    step,
    field,
    target,
    options: type === 'degree>chord' || isReading(type) ? chordOptions(target, field, rng) : [],
    voicing: isReading(type) ? fieldVoicing(target.chord, inst, rng) : [],
  };
}

/** Escolhe o passo da próxima pergunta: 2 em 3 no passo atual, o resto revisando os anteriores. */
export function pickFieldStep(level: number, rng: Rng): FieldStep {
  if (level > 0 && rng.next() < 1 / 3) return FIELD_PATH[rng.int(0, level - 1)]!;
  return FIELD_PATH[level]!;
}

// ---------------------------------------------------------------- acorde no pentagrama e no desenho

const LETTER_FIFTHS = { F: -1, C: 0, G: 1, D: 2, A: 3, E: 4, B: 5 } as const;
/** Armadura do tom (sustenidos > 0, bemóis < 0). */
export function keyFifths(key: FieldKey): number {
  return LETTER_FIFTHS[key.tonic.letter] + 7 * key.tonic.alter - (key.mode === 'minor' ? 3 : 0);
}

/** As notas da digitação como se ESCREVEM para violão (uma oitava acima do som), da grave à aguda. */
export function writtenVoicing(voicing: readonly FretLocation[], chord: Chord, inst: Instrument): SpelledPitch[] {
  const out = new Map<number, SpelledPitch>();
  for (const { loc, pitch } of voicingRoles(voicing, chord, inst)) {
    if (!pitch) continue;
    const midi = soundingAt(loc, inst) + 12;
    const octave = pitch.octave + Math.round((midi - spelledToMidi(pitch)) / 12);
    out.set(midi, { ...pitch, octave }); // a mesma altura em duas cordas é uma nota só
  }
  return [...out].sort((a, b) => a[0] - b[0]).map(([, p]) => p);
}

/**
 * Pestana da digitação: a casa mais baixa apertada em duas ou mais cordas, sem nenhuma corda
 * solta no acorde (com solta, os dedos ficam separados). `from` é a corda mais grave.
 */
export function barreOf(voicing: readonly FretLocation[]): { fret: number; from: number; to: number } | null {
  if (!voicing.length || voicing.some((l) => l.fret === 0)) return null;
  const fret = Math.min(...voicing.map((l) => l.fret));
  const at = voicing.filter((l) => l.fret === fret).map((l) => l.string);
  return at.length < 2 ? null : { fret, from: Math.max(...at), to: Math.min(...at) };
}

// ---------------------------------------------------------------- correção

/** A nota tocada no braço é a fundamental do acorde? (qualquer oitava, qualquer corda). */
export function isRootAt(loc: FretLocation, chord: Chord, inst: Instrument): boolean {
  return pitchClass(soundingAt(loc, inst)) === pitchClass(spelledToMidi(chord.root));
}

/** Todas as casas (até `maxFret`) onde está a fundamental — para mostrar depois de responder. */
export function rootLocations(chord: Chord, inst: Instrument, maxFret = 12): FretLocation[] {
  const out: FretLocation[] = [];
  for (let s = 1; s <= inst.strings.length; s++) for (let f = 0; f <= Math.min(maxFret, inst.frets); f++) if (isRootAt({ string: s, fret: f }, chord, inst)) out.push({ string: s, fret: f });
  return out;
}

/** Função (1, 3, 5, 7) de cada nota da digitação, para explicar a tablatura. */
export function voicingRoles(voicing: readonly FretLocation[], chord: Chord, inst: Instrument): { loc: FretLocation; role: string; pitch: SpelledPitch | null }[] {
  const tones = chordTones(chord);
  return voicing.map((loc) => {
    const pc = pitchClass(soundingAt(loc, inst));
    const t = tones.find((x) => x.pc === pc);
    return { loc, role: t ? t.role : '×', pitch: t ? t.pitch : null };
  });
}
