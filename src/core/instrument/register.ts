import { asSounding, pitchClass, pitchName, writtenMidiOf, writtenToSounding, type Naming, type SpelledPitch } from '../theory/pitch';
import { highestSounding, locationsFor, lowestSounding, type Instrument } from './instrument';

/**
 * Região sonora de cada nota no violão: a mais grave de cada nome é "grave", a seguinte
 * "médio", depois "agudo" e "agudíssimo" (o Fá da 6ª corda, casa 1, é o Fá grave).
 */
export const REGISTER_LABEL = ['grave', 'médio', 'agudo', 'agudíssimo'] as const;
const PLURAL = ['graves', 'médios', 'agudos', 'agudíssimos'] as const;
const TOP = REGISTER_LABEL.length - 1;

/** 0 = grave … 3 = agudíssimo; null se a nota fica abaixo da corda mais grave. */
export function registerIndex(sounding: number, inst: Instrument): number | null {
  const low = lowestSounding(inst);
  if (sounding < low) return null;
  const first = low + pitchClass(sounding - low); // a mais grave com este nome
  return Math.min(TOP, Math.round((sounding - first) / 12));
}

const soundingOf = (written: SpelledPitch, inst: Instrument) => writtenToSounding(writtenMidiOf(written), inst.transposition);

/** Nome da nota escrita com a região: "Fá grave", "Dó♯ médio". */
export function registerName(written: SpelledPitch, inst: Instrument, naming: Naming): string {
  const i = registerIndex(soundingOf(written, inst), inst);
  const n = pitchName(written, { naming, withOctave: false });
  return i === null ? n : `${n} ${REGISTER_LABEL[i]}`;
}

/** Em quantos lugares do braço esta altura pode ser tocada: "1 lugar", "4 lugares". */
export function placesLabel(written: SpelledPitch, inst: Instrument): string {
  const n = locationsFor(soundingOf(written, inst), inst).length;
  return `${n} ${n === 1 ? 'lugar' : 'lugares'}`;
}

/** "Fá aparece 10 vezes: 1 grave, 4 médios, 4 agudos, 1 agudíssimo." */
export function neckCount(written: SpelledPitch, inst: Instrument, naming: Naming): string {
  const counts = REGISTER_LABEL.map(() => 0);
  const s = soundingOf(written, inst);
  for (let m = lowestSounding(inst) + pitchClass(s - lowestSounding(inst)); m <= highestSounding(inst); m += 12)
    counts[registerIndex(m, inst)!]! += locationsFor(asSounding(m), inst).length;
  const total = counts.reduce((a, b) => a + b, 0);
  const parts = counts.flatMap((c, i) => (c ? [`${c} ${c === 1 ? REGISTER_LABEL[i] : PLURAL[i]}`] : []));
  return `${pitchName(written, { naming, withOctave: false })} aparece ${total} ${total === 1 ? 'vez' : 'vezes'}: ${parts.join(', ')}.`;
}
