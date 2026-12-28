import { asSounding, pitchClass, pitchName, writtenMidiOf, writtenToSounding, type Naming, type SpelledPitch } from '../theory/pitch';
import { highestSounding, locationsFor, lowestSounding, type Instrument } from './instrument';

/**
 * Região sonora de cada nota no violão: a mais grave de cada nome é "grave", a seguinte
 * "médio" e daí para cima "agudo" (o Fá da 6ª corda, casa 1, é o Fá grave).
 */
export const REGISTER_LABEL = ['grave', 'médio', 'agudo'] as const;
const PLURAL = ['graves', 'médios', 'agudos'] as const;
const TOP = REGISTER_LABEL.length - 1;

/** 0 = grave, 1 = médio, 2 = agudo; null se a nota fica abaixo da corda mais grave. */
export function registerIndex(sounding: number, inst: Instrument): number | null {
  const low = lowestSounding(inst);
  if (sounding < low) return null;
  const first = low + pitchClass(sounding - low); // a mais grave com este nome
  return Math.min(TOP, Math.round((sounding - first) / 12));
}

const soundingOf = (written: SpelledPitch, inst: Instrument) => writtenToSounding(writtenMidiOf(written), inst.transposition);

/** Região (0 a 2) da nota escrita. */
export const writtenRegister = (written: SpelledPitch, inst: Instrument): number | null => registerIndex(soundingOf(written, inst), inst);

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

/** Quantas vezes a nota aparece no braço: "10 vezes: 1 grave, 4 médios, 5 agudos." */
export function neckCount(written: SpelledPitch, inst: Instrument): string {
  const counts = REGISTER_LABEL.map(() => 0);
  const s = soundingOf(written, inst);
  for (let m = lowestSounding(inst) + pitchClass(s - lowestSounding(inst)); m <= highestSounding(inst); m += 12)
    counts[registerIndex(m, inst)!]! += locationsFor(asSounding(m), inst).length;
  const total = counts.reduce((a, b) => a + b, 0);
  const parts = counts.flatMap((c, i) => (c ? [`${c} ${c === 1 ? REGISTER_LABEL[i] : PLURAL[i]}`] : []));
  return `${total} ${total === 1 ? 'vez' : 'vezes'}: ${parts.join(', ')}.`;
}
