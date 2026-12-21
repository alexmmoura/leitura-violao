import { createRng, type Rng } from '../exercise/rng';
import { DEGREE_ROMAN, fieldChords, keyName, type FieldFamily, type FieldKey } from '../harmony/field';
import { generateMeasure, measureSize, type Meter, type RhythmEvent } from '../rhythm/rhythm';
import { chordSymbol, chordTones, type Chord, type ChordQuality } from '../theory/chords';
import { parseIntervalCode, transpose } from '../theory/intervals';
import { alterSymbol, spelledToMidi, type Naming, type SpelledPitch } from '../theory/pitch';

/**
 * Perguntas rápidas de teoria e de ouvido — uma tela limpa: enunciado, opções e
 * "Verificar". As de ouvido (som: true) ficam de fora quando o som está desligado.
 */
export type QuizKind =
  | 'figure'
  | 'chord-notes'
  | 'field-degree'
  | 'field-name'
  | 'ear-rhythm'
  | 'ear-melody'
  | 'ear-chord'
  | 'ear-degree'
  | 'ear-name'
  | 'ear-progression';

export interface QuizKindInfo {
  readonly id: QuizKind;
  readonly title: string;
  readonly about: string;
  readonly sound: boolean;
}

export const QUIZ_KINDS: readonly QuizKindInfo[] = [
  { id: 'figure', title: 'Figuras e pausas', about: 'Nome da figura desenhada', sound: false },
  { id: 'chord-notes', title: 'Acorde pelas notas', about: 'Qual cifra tem estas notas', sound: false },
  { id: 'field-degree', title: 'Grau no campo harmônico', about: 'Acorde → grau (I a VII)', sound: false },
  { id: 'field-name', title: 'Nome do grau', about: 'Tônica, supertônica, mediante…', sound: false },
  { id: 'ear-rhythm', title: 'Ritmo de ouvido', about: 'Qual ritmo tocou', sound: true },
  { id: 'ear-melody', title: 'Solfejo de ouvido', about: 'Qual melodia tocou', sound: true },
  { id: 'ear-chord', title: 'Tipo de acorde', about: 'Maior, menor, com 7…', sound: true },
  { id: 'ear-degree', title: 'Grau do acorde', about: 'Depois da cadência, qual grau', sound: true },
  { id: 'ear-name', title: 'Nome do grau de ouvido', about: 'Depois da cadência, qual o nome do grau', sound: true },
  { id: 'ear-progression', title: 'Progressões e cadências', about: 'Qual sequência de acordes tocou', sound: true },
];

export const kindInfo = (k: QuizKind) => QUIZ_KINDS.find((x) => x.id === k)!;

/** Nota soante para tocar (mesmo formato do PlayEvent do reprodutor). */
export interface QuizSound {
  readonly midi: number;
  readonly at: number;
  readonly dur: number;
}

export type QuizOption =
  | { readonly text: string }
  | { readonly rhythm: readonly RhythmEvent[]; readonly meter: Meter }
  /** Melodia ESCRITA (clave de sol do violão, uma oitava acima do som) em semínimas. */
  | { readonly melody: readonly SpelledPitch[]; readonly fifths: number };

export interface QuizQuestion {
  readonly kind: QuizKind;
  readonly prompt: string;
  /** Figura desenhada acima das opções (pergunta de figuras). */
  readonly figure?: RhythmEvent;
  readonly options: readonly QuizOption[];
  readonly answer: number;
  /** 'grid' = 2 colunas de botões quadrados; 'list' = um por linha; 'cards' = cartões com desenho. */
  readonly layout: 'grid' | 'list' | 'cards';
  readonly sound?: readonly QuizSound[];
  /** Item registrado no histórico ("quiz:…"), fora da revisão espaçada. */
  readonly kc: string;
}

// ---------------------------------------------------------------- utilidades

function shuffle<T>(rng: Rng, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/** Coloca a resposta certa entre as erradas, em ordem aleatória (ou pela ordem dada). */
function arrange<T>(rng: Rng, right: T, wrong: readonly T[], sortBy?: (x: T) => number): { options: T[]; answer: number } {
  let options = shuffle(rng, [right, ...wrong]);
  if (sortBy) options = options.sort((a, b) => sortBy(a) - sortBy(b));
  return { options, answer: options.indexOf(right) };
}

const pitchText = (p: SpelledPitch) => `${p.letter}${alterSymbol(p.alter)}`;
const sp = (letter: SpelledPitch['letter'], alter: SpelledPitch['alter'] = 0, octave = 3): SpelledPitch => ({ letter, alter, octave });

/** Tons maiores usados (até 4 acidentes). */
const MAJOR_TONICS: readonly SpelledPitch[] = [sp('C'), sp('G'), sp('D'), sp('A'), sp('E'), sp('F'), sp('B', -1), sp('E', -1), sp('A', -1)];
const MAJOR_FIFTHS: Readonly<Record<string, number>> = { C: 0, G: 1, D: 2, A: 3, E: 4, F: -1, 'B♭': -2, 'E♭': -3, 'A♭': -4 };

export const DEGREE_NAMES = ['Tônica', 'Supertônica', 'Mediante', 'Subdominante', 'Dominante', 'Superdominante', 'Sensível'] as const;

const SEMITONES: Readonly<Record<ChordQuality, readonly number[]>> = {
  maj: [0, 4, 7],
  min: [0, 3, 7],
  dim: [0, 3, 6],
  aug: [0, 4, 8],
  maj7: [0, 4, 7, 11],
  dom7: [0, 4, 7, 10],
  min7: [0, 3, 7, 10],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
};

/** Acorde soante: baixo na fundamental uma oitava abaixo e as notas fechadas por cima. */
function chordMidis(rootMidi: number, q: ChordQuality): number[] {
  let r = rootMidi;
  while (r > 52) r -= 12;
  while (r < 45) r += 12;
  return [r - 12, ...SEMITONES[q].map((s) => r + s)];
}

const strum = (midis: readonly number[], at: number, dur: number): QuizSound[] =>
  [...midis].sort((a, b) => a - b).map((m, i) => ({ midi: m, at: at + i * 0.02, dur }));

/** I–IV–V–I para firmar o tom antes das perguntas de grau. */
function cadenceSounds(tonicMidi: number): QuizSound[] {
  const t = tonicMidi;
  const chords = [
    [t - 12, t, t + 4, t + 7],
    [t - 7, t + 5, t + 9, t + 12],
    [t - 5, t + 2, t + 7, t + 11],
    [t - 12, t, t + 4, t + 7],
  ];
  return chords.flatMap((c, i) => strum(c, i * 0.75, 0.75));
}

const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

// ---------------------------------------------------------------- teoria

const FIG_UNITS = [16, 8, 4, 2, 1];
const FIG_NAME: Readonly<Record<number, string>> = { 16: 'Semibreve', 8: 'Mínima', 4: 'Semínima', 2: 'Colcheia', 1: 'Semicolcheia' };
const figLabel = (units: number, rest: boolean) => (rest ? `Pausa de ${FIG_NAME[units]!.toLowerCase()}` : FIG_NAME[units]!);

function figureQuestion(rng: Rng): QuizQuestion {
  const rest = rng.next() < 0.4;
  const units = rng.pick(FIG_UNITS);
  const wrong = shuffle(rng, FIG_UNITS.filter((u) => u !== units)).slice(0, 3);
  const { options, answer } = arrange(rng, units, wrong, (u) => -u);
  return {
    kind: 'figure',
    prompt: rest ? 'Que pausa é esta?' : 'Que figura é esta?',
    figure: { units, rest },
    options: options.map((u) => ({ text: figLabel(u, rest) })),
    answer,
    layout: 'list',
    kc: `quiz:figura:${units}${rest ? 'r' : ''}`,
  };
}

const NOTE_ROOTS: readonly SpelledPitch[] = [sp('C'), sp('D'), sp('E'), sp('F'), sp('G'), sp('A'), sp('B'), sp('B', -1), sp('E', -1), sp('F', 1), sp('A', -1), sp('C', 1)];
const NOTE_QUALITIES: readonly ChordQuality[] = ['maj', 'min', 'dim', 'aug', 'maj7', 'dom7', 'min7', 'm7b5', 'dim7'];
/** Qualidades que se confundem com cada uma (mudam uma nota só). */
const NEAR: Readonly<Record<ChordQuality, readonly ChordQuality[]>> = {
  maj: ['min', 'aug', 'dom7', 'maj7'],
  min: ['maj', 'dim', 'min7'],
  dim: ['min', 'm7b5', 'dim7'],
  aug: ['maj', 'maj7'],
  maj7: ['dom7', 'maj', 'min7'],
  dom7: ['maj7', 'min7', 'maj'],
  min7: ['dom7', 'm7b5', 'min'],
  m7b5: ['min7', 'dim7', 'dim'],
  dim7: ['m7b5', 'dim', 'dom7'],
};

function chordNotesQuestion(rng: Rng): QuizQuestion {
  const root = rng.pick(NOTE_ROOTS);
  const quality = rng.pick(NOTE_QUALITIES);
  const chord: Chord = { root, quality };
  const tones = chordTones(chord);
  const sym = chordSymbol(chord);
  const wrong = new Set<string>();
  for (const q of shuffle(rng, NEAR[quality])) if (wrong.size < 2) wrong.add(chordSymbol({ root, quality: q }));
  // um acorde com outra fundamental (a 5ª do acorde, com 7 — o erro comum C7 × G7)
  const fifth = tones[2]!.pitch;
  wrong.add(chordSymbol({ root: fifth, quality: tones.length === 4 ? 'dom7' : 'maj' }));
  for (const q of shuffle(rng, NOTE_QUALITIES)) if (wrong.size < 3) wrong.add(chordSymbol({ root, quality: q }));
  wrong.delete(sym);
  const { options, answer } = arrange(rng, sym, [...wrong].slice(0, 3));
  return {
    kind: 'chord-notes',
    prompt: `Qual acorde é formado pelas notas ${tones.map((t) => pitchText(t.pitch)).join(', ')}?`,
    options: options.map((text) => ({ text })),
    answer,
    layout: 'grid',
    kc: `quiz:notas:${quality}`,
  };
}

function fieldQuestion(rng: Rng, kind: 'field-degree' | 'field-name', _naming: Naming): QuizQuestion {
  const key: FieldKey = { tonic: rng.pick(MAJOR_TONICS), mode: 'major' };
  const family = rng.pick([3, 4] as FieldFamily[]);
  const chords = fieldChords(key, family);
  const degree = rng.int(0, 6);
  const sym = chordSymbol(chords[degree]!.chord);
  const wrong = shuffle(rng, [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== degree)).slice(0, 3);
  const { options, answer } = arrange(rng, degree, wrong, kind === 'field-degree' ? (d) => d : undefined);
  const where = `no campo harmônico de ${keyName(key)}`;
  return {
    kind,
    prompt: kind === 'field-degree' ? `O acorde ${sym} é qual grau ${where}?` : `Qual o nome do grau do acorde ${sym} ${where}?`,
    options: options.map((d) => ({ text: kind === 'field-degree' ? DEGREE_ROMAN.major[d]! : DEGREE_NAMES[d]! })),
    answer,
    layout: kind === 'field-degree' ? 'grid' : 'list',
    kc: `quiz:${kind === 'field-degree' ? 'grau' : 'funcao'}:${degree + 1}`,
  };
}

// ---------------------------------------------------------------- ouvido

const EAR_METERS: readonly Meter[] = [
  { num: 2, den: 4 },
  { num: 3, den: 4 },
  { num: 4, den: 4 },
];

/** Ritmo soante: um compasso de contagem (cliques agudos) e o ritmo numa nota só. */
function rhythmSounds(events: readonly RhythmEvent[], meter: Meter, bpm = 84): QuizSound[] {
  const unit = 60 / bpm / 4;
  const beats = measureSize(meter) / 4;
  const out: QuizSound[] = [];
  for (let b = 0; b < beats; b++) out.push({ midi: 81, at: b * 4 * unit, dur: 0.12 });
  let t = beats * 4 * unit;
  let last: { midi: number; at: number; dur: number } | null = null;
  let tied = false;
  for (const e of events) {
    const len = e.units * unit;
    if (!e.rest) {
      if (tied && last) last.dur += len; // ligadura: só prolonga, sem novo ataque
      else {
        last = { midi: 59, at: t, dur: len * 0.9 };
        out.push(last);
      }
    }
    tied = !e.rest && !!e.tie;
    t += len;
  }
  return out;
}

function earRhythmQuestion(rng: Rng): QuizQuestion {
  const meter = rng.pick(EAR_METERS);
  const level = rng.int(1, 4);
  const key = (es: readonly RhythmEvent[]) => es.map((e) => `${e.units}${e.rest ? 'r' : ''}${e.tie ? 't' : ''}`).join(',');
  const right = generateMeasure(level, meter, Math.floor(rng.next() * 2 ** 31));
  const seen = new Set([key(right)]);
  const wrong: RhythmEvent[][] = [];
  for (let i = 0; i < 40 && wrong.length < 2; i++) {
    const m = generateMeasure(level, meter, Math.floor(rng.next() * 2 ** 31));
    if (!seen.has(key(m))) {
      seen.add(key(m));
      wrong.push(m);
    }
  }
  const { options, answer } = arrange(rng, right, wrong);
  return {
    kind: 'ear-rhythm',
    prompt: `Qual ritmo você escutou no compasso ${meter.num}/${meter.den}?`,
    options: options.map((rhythm) => ({ rhythm, meter })),
    answer,
    layout: 'cards',
    sound: rhythmSounds(right, meter),
    kc: `quiz:ouvido-ritmo:${meter.num}/${meter.den}`,
  };
}

const MELODY_TONICS: readonly SpelledPitch[] = [sp('C'), sp('G'), sp('D'), sp('F')];

function earMelodyQuestion(rng: Rng): QuizQuestion {
  const tonic = rng.pick(MELODY_TONICS);
  const fifths = MAJOR_FIFTHS[pitchText(tonic)]!;
  const len = 6;
  const degs = [0];
  for (let i = 1; i < len; i++) {
    const prev = degs[i - 1]!;
    let next = prev + rng.pick([-2, -1, -1, 1, 1, 2, 3]);
    if (next < 0) next = prev + 1;
    if (next > 7) next = prev - 1;
    if (next === prev) next = prev + 1;
    degs.push(next);
  }
  const pitchOf = (d: number): SpelledPitch => {
    if (d === 7) return { ...tonic, octave: tonic.octave + 1 };
    if (d === 0) return tonic;
    const code = ['P1', 'M2', 'M3', 'P4', 'P5', 'M6', 'M7'][d]!;
    return transpose(tonic, parseIntervalCode(code)!, 'asc');
  };
  const written = (ds: readonly number[]) => ds.map((d) => {
    const p = pitchOf(d);
    return { ...p, octave: p.octave + 1 };
  });
  // a errada muda uma ou duas notas (nunca a primeira) por grau vizinho
  const variants: number[][] = [];
  const keyOf = (ds: readonly number[]) => ds.join(',');
  const seen = new Set([keyOf(degs)]);
  for (let tries = 0; tries < 40 && variants.length < 1; tries++) {
    const v = [...degs];
    const changes = rng.int(1, 2);
    for (let c = 0; c < changes; c++) {
      const i = rng.int(1, len - 1);
      const n = v[i]! + rng.pick([-1, 1, 2, -2]);
      if (n >= 0 && n <= 7 && n !== v[i - 1]) v[i] = n;
    }
    if (!seen.has(keyOf(v))) {
      seen.add(keyOf(v));
      variants.push(v);
    }
  }
  const { options, answer } = arrange(rng, degs, variants);
  const tonicMidi = spelledToMidi(tonic);
  const sound: QuizSound[] = [
    ...strum([tonicMidi - 12, tonicMidi, tonicMidi + 4, tonicMidi + 7], 0, 1.2),
    ...degs.map((d, i) => ({ midi: tonicMidi + (d === 7 ? 12 : MAJOR_STEPS[d]!), at: 1.6 + i * 0.6, dur: 0.6 })),
  ];
  return {
    kind: 'ear-melody',
    prompt: 'Qual melodia você escutou?',
    options: options.map((ds) => ({ melody: written(ds), fifths })),
    answer,
    layout: 'cards',
    sound,
    kc: 'quiz:ouvido-solfejo',
  };
}

const EAR_QUALITIES: readonly ChordQuality[] = ['maj', 'min', 'dim', 'aug', 'maj7', 'dom7', 'min7', 'm7b5'];
const X_LABEL: Readonly<Record<ChordQuality, string>> = { maj: 'X', min: 'Xm', dim: 'X°', aug: 'X+', maj7: 'X7M', dom7: 'X7', min7: 'Xm7', m7b5: 'Xm7(♭5)', dim7: 'X°7' };

function earChordQuestion(rng: Rng): QuizQuestion {
  const quality = rng.pick(EAR_QUALITIES);
  const root = rng.int(45, 55);
  const wrong = shuffle(rng, EAR_QUALITIES.filter((q) => q !== quality)).slice(0, 3);
  const { options, answer } = arrange(rng, quality, wrong, (q) => EAR_QUALITIES.indexOf(q));
  const midis = chordMidis(root, quality).slice(1);
  return {
    kind: 'ear-chord',
    prompt: 'Qual tipo de acorde você escutou?',
    options: options.map((q) => ({ text: X_LABEL[q] })),
    answer,
    layout: 'grid',
    sound: [...strum(midis, 0, 1.4), ...midis.map((m, i) => ({ midi: m, at: 1.6 + i * 0.45, dur: 0.6 }))],
    kc: `quiz:ouvido-acorde:${quality}`,
  };
}

const EAR_TONICS = [45, 47, 48, 50, 52];

function earDegreeQuestion(rng: Rng, kind: 'ear-degree' | 'ear-name'): QuizQuestion {
  const tonic = rng.pick(EAR_TONICS);
  const degree = rng.int(0, 6);
  const quality = (['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'] as const)[degree]!;
  const wrong = shuffle(rng, [0, 1, 2, 3, 4, 5, 6].filter((d) => d !== degree)).slice(0, 3);
  const { options, answer } = arrange(rng, degree, wrong, (d) => d);
  return {
    kind,
    prompt: kind === 'ear-degree' ? 'Depois da cadência, qual o grau do acorde que você escutou?' : 'Depois da cadência, qual o nome do grau do acorde que você escutou?',
    options: options.map((d) => ({ text: kind === 'ear-degree' ? DEGREE_ROMAN.major[d]! : DEGREE_NAMES[d]! })),
    answer,
    layout: 'list',
    sound: [...cadenceSounds(tonic), ...strum(chordMidis(tonic + MAJOR_STEPS[degree]!, quality), 3.6, 1.6)],
    kc: `quiz:${kind === 'ear-degree' ? 'ouvido-grau' : 'ouvido-funcao'}:${degree + 1}`,
  };
}

/** Progressões comuns (graus 0–6 do tom maior). */
const PROGRESSIONS: readonly (readonly number[])[] = [
  [0, 3, 4, 0],
  [0, 4, 5, 3],
  [0, 5, 3, 4],
  [0, 5, 1, 4],
  [0, 1, 4, 0],
  [0, 3, 0, 4],
  [0, 2, 3, 4],
  [0, 4, 3, 0],
  [0, 5, 1, 4, 0],
  [0, 3, 1, 4, 0],
  [0, 2, 5, 1, 4],
];

function earProgressionQuestion(rng: Rng): QuizQuestion {
  const tonicSp = rng.pick(MAJOR_TONICS.slice(0, 6));
  const key: FieldKey = { tonic: tonicSp, mode: 'major' };
  const family = rng.pick([3, 4] as FieldFamily[]);
  const chords = fieldChords(key, family);
  const prog = rng.pick(PROGRESSIONS);
  const asNames = rng.next() < 0.5;
  const label = (ds: readonly number[]) => ds.map((d) => (asNames ? chordSymbol(chords[d]!.chord) : chords[d]!.label)).join(' – ');
  const seen = new Set([label(prog)]);
  const wrong: number[][] = [];
  for (let tries = 0; tries < 60 && wrong.length < 2; tries++) {
    const v = [...prog];
    const i = rng.int(1, v.length - 1);
    v[i] = rng.int(0, 6);
    if (v[i] === v[i - 1]) continue;
    if (!seen.has(label(v))) {
      seen.add(label(v));
      wrong.push(v);
    }
  }
  const { options, answer } = arrange(rng, prog, wrong);
  let tonic = spelledToMidi(tonicSp);
  while (tonic > 52) tonic -= 12;
  while (tonic < 45) tonic += 12;
  const sound = prog.flatMap((d, i) => strum(chordMidis(tonic + MAJOR_STEPS[d]!, chords[d]!.chord.quality), i * 1.1, 1.1));
  return {
    kind: 'ear-progression',
    prompt: asNames ? 'Qual progressão você escutou?' : 'Qual progressão ou cadência você escutou?',
    options: options.map((ds) => ({ text: label(ds) })),
    answer,
    layout: 'list',
    sound,
    kc: `quiz:ouvido-progressao:${prog.map((d) => d + 1).join('')}`,
  };
}

// ---------------------------------------------------------------- sorteio

export function makeQuizQuestion(kind: QuizKind, seed: number, naming: Naming = 'latin'): QuizQuestion {
  const rng = createRng(seed);
  switch (kind) {
    case 'figure':
      return figureQuestion(rng);
    case 'chord-notes':
      return chordNotesQuestion(rng);
    case 'field-degree':
    case 'field-name':
      return fieldQuestion(rng, kind, naming);
    case 'ear-rhythm':
      return earRhythmQuestion(rng);
    case 'ear-melody':
      return earMelodyQuestion(rng);
    case 'ear-chord':
      return earChordQuestion(rng);
    case 'ear-degree':
    case 'ear-name':
      return earDegreeQuestion(rng, kind);
    case 'ear-progression':
      return earProgressionQuestion(rng);
  }
}

/** Tipos que podem sair agora: sem som, só os de teoria. */
export function playableKinds(kinds: readonly QuizKind[], soundOn: boolean): QuizKind[] {
  return kinds.filter((k) => soundOn || !kindInfo(k).sound);
}

/** Próximo tipo: sorteado, evitando repetir o anterior quando há outros. */
export function pickKind(kinds: readonly QuizKind[], prev: QuizKind | null, seed: number): QuizKind | null {
  if (kinds.length === 0) return null;
  const pool = kinds.length > 1 && prev ? kinds.filter((k) => k !== prev) : kinds;
  return createRng(seed).pick(pool);
}
