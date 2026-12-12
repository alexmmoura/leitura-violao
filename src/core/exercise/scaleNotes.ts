import type { FretLocation, Instrument } from '../instrument/instrument';
import { LETTERS, NATURAL_PC, writtenMidiOf, writtenToSounding, type Alter, type Letter, type SpelledPitch } from '../theory/pitch';
import { preferredSpelling } from '../theory/spelling';
import { mod12, prefersFlats, type ScaleDef } from '../theory/tools';
import { baseConstraints, type NoteQuestionConfig } from './noteQuestion';
import { validLocations } from './constraints';

/**
 * Escalas nos exercícios de achar a nota (Reconhecimento de notas): as notas da
 * escala escolhida, dentro da região e das cordas pedidas, em ordem (subindo,
 * descendo) ou sorteadas. Usa as mesmas escalas de Ferramentas → Escalas, sem mudá-las.
 */

/** Grau (0–6, a partir da letra da tônica) de cada distância em semitons. */
const DEFAULT_DEGREE = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
/** Escalas que escrevem algum grau de outro jeito (♯4 no lídio, ♯5 na hexafônica…). */
const DEGREE_OVERRIDES: Readonly<Record<string, Readonly<Record<number, number>>>> = {
  lydian: { 6: 3 },
  whole: { 6: 3, 8: 4 },
  dimHW: { 3: 1, 6: 3 },
};

const isMinorish = (s: ScaleDef) => s.steps.includes(3) && !s.steps.includes(4);

/** Grafia da tônica (Dó, Ré♭, Fá♯…), seguindo a mesma preferência de ♭/♯ das Ferramentas. */
export function tonicSpelling(tonicPc: number, s: ScaleDef): { letter: Letter; alter: Alter } {
  const flats = prefersFlats(tonicPc, isMinorish(s));
  const p = preferredSpelling(60 + mod12(tonicPc), 0, flats ? 'down' : 'up');
  return { letter: p.letter, alter: p.alter };
}

/** Grafia de cada nota da escala (letra + alteração), na ordem dos graus. */
export function scaleSpelling(tonicPc: number, s: ScaleDef): { pc: number; letter: Letter; alter: Alter }[] {
  const t = tonicSpelling(tonicPc, s);
  const tIdx = LETTERS.indexOf(t.letter);
  return s.steps.map((step) => {
    const pc = mod12(tonicPc + step);
    const deg = DEGREE_OVERRIDES[s.id]?.[step] ?? DEFAULT_DEGREE[step]!;
    const letter = LETTERS[(tIdx + deg) % 7]!;
    const alter = ((pc - NATURAL_PC[letter] + 18) % 12) - 6;
    if (Math.abs(alter) > 2) {
      const p = preferredSpelling(60 + pc);
      return { pc, letter: p.letter, alter: p.alter };
    }
    return { pc, letter, alter: alter as Alter };
  });
}

/** Nota escrita da escala para uma altura MIDI escrita (null se não pertence à escala). */
function spellAt(w: number, spelling: ReturnType<typeof scaleSpelling>): SpelledPitch | null {
  const sp = spelling.find((x) => x.pc === mod12(w));
  if (!sp) return null;
  const octave = Math.round((w - sp.alter - NATURAL_PC[sp.letter]) / 12) - 1;
  return { letter: sp.letter, alter: sp.alter, octave };
}

/** Todas as notas da escala que cabem na região/cordas, da mais grave para a mais aguda. */
export function scalePool(cfg: NoteQuestionConfig, inst: Instrument, tonicPc: number, s: ScaleDef): SpelledPitch[] {
  const spelling = scaleSpelling(tonicPc, s);
  const c = baseConstraints(cfg);
  const out: SpelledPitch[] = [];
  for (let w = cfg.minWritten; w <= cfg.maxWritten; w++) {
    const p = spellAt(w, spelling);
    if (!p) continue;
    const snd = writtenToSounding(writtenMidiOf(p), inst.transposition);
    if (validLocations(snd, inst, c).length > 0) out.push(p);
  }
  return out;
}

export type ScaleOrder = 'up' | 'down' | 'updown' | 'random';

export const SCALE_ORDER_LABEL: Record<ScaleOrder, string> = {
  updown: 'Em ordem, subindo e descendo',
  up: 'Em ordem, subindo',
  down: 'Em ordem, descendo',
  random: 'Notas da escala sorteadas',
};

/** Uma "volta" da escala na ordem pedida (vazia para 'random'). */
export function scaleCycle(pool: readonly SpelledPitch[], order: ScaleOrder): SpelledPitch[] {
  if (order === 'up') return [...pool];
  if (order === 'down') return [...pool].reverse();
  if (order === 'updown') return pool.length < 2 ? [...pool] : [...pool, ...[...pool].reverse().slice(1, -1)];
  return [];
}

/** Local mais perto do anterior (para o desenho da escala ficar "na mão" no braço → pauta). */
export function nearestLocation(locs: readonly FretLocation[], prev: FretLocation | null): FretLocation {
  if (!prev) return [...locs].sort((a, b) => b.string - a.string || a.fret - b.fret)[0]!;
  const cost = (l: FretLocation) => Math.abs(l.fret - prev.fret) * 2 + Math.abs(l.string - prev.string);
  return [...locs].sort((a, b) => cost(a) - cost(b))[0]!;
}
