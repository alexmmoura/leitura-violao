import { soundingAt, type FretLocation, type Instrument } from '../instrument/instrument';
import { positionLabel } from '../instrument/position';
import { neckCount, registerName } from '../instrument/register';
import { diatonicIndex, pitchName, type Naming, type SpelledPitch } from '../theory/pitch';
import { preferredSpelling } from '../theory/spelling';
import type { NoteQuestion } from './noteQuestion';
import type { ErrorCode } from './validate';

/**
 * Explicação pedagógica gerada a partir dos dados — especificação §9.5.
 * Nunca texto fixo: sempre derivada da questão, das localizações e da resposta.
 */
export interface ExplainOptions {
  readonly naming: Naming;
}

export function locationLabel(l: FretLocation): string {
  return l.fret === 0 ? `corda ${l.string} solta` : `corda ${l.string}, casa ${l.fret}`;
}

/** Onde a nota ESCRITA fica na pauta (clave de Sol): "4ª linha", "2º espaço", "1ª linha suplementar abaixo"… */
export function staffPlace(p: SpelledPitch): string {
  const steps = diatonicIndex(p) - diatonicIndex({ letter: 'E', alter: 0, octave: 4 }); // Mi4 = 1ª linha
  if (steps >= 0 && steps <= 8) return steps % 2 === 0 ? `${steps / 2 + 1}ª linha` : `${(steps + 1) / 2}º espaço`;
  const below = steps < 0;
  const k = below ? -steps : steps - 8;
  if (k === 1) return below ? 'logo abaixo da pauta' : 'logo acima da pauta';
  if (k % 2 === 0) return `${k / 2}ª linha suplementar ${below ? 'abaixo' : 'acima'}`;
  return `${below ? 'abaixo' : 'acima'} da ${(k - 1) / 2}ª linha suplementar ${below ? 'inferior' : 'superior'}`;
}

/**
 * Só o que a tela ainda não mostra (o nome da nota e os lugares já aparecem no resultado e no
 * braço). Cada linha começa com um rótulo: "Você marcou:", "No braço:", "Como achar:", "Dica:".
 */
export function explainQuestion(q: NoteQuestion, inst: Instrument, opts: ExplainOptions, answer?: FretLocation, error?: ErrorCode): string[] {
  const name = (p: SpelledPitch) => registerName(p, inst, opts.naming);
  const short = (p: SpelledPitch) => pitchName(p, { naming: opts.naming, withOctave: false });
  const lines: string[] = [];

  if (answer && error) {
    const marked = preferredSpelling(soundingAt(answer, inst) - inst.transposition);
    // do Mi5 para cima é tudo "agudo": aí a diferença é a oitava
    const octave = error === 'OCTAVE' && name(marked) === name(q.written) ? (soundingAt(answer, inst) > q.sounding ? ', uma oitava acima' : ', uma oitava abaixo') : '';
    lines.push(error === 'OUT_OF_CONSTRAINTS' ? `Você marcou: a nota certa, fora da ${positionLabel(q.constraints.position)}.` : `Você marcou: ${name(marked)}${octave}.`);
  }

  lines.push(`No braço: ${neckCount(q.written, inst)}`);

  const first = q.valid[0];
  const str = first ? inst.strings[first.string - 1] : undefined;
  if (answer && error && first && str) {
    const open = short(preferredSpelling(str.openMidi));
    lines.push(first.fret === 0 ? `Como achar: corda ${first.string} solta.` : `Como achar: corda ${first.string} solta (${open}) + ${first.fret} ${first.fret > 1 ? 'casas' : 'casa'}.`);
  }

  if (q.alterSource === 'key') lines.push('Dica: o acidente vem da armadura.');
  if (answer && error) {
    if (error === 'OCTAVE') lines.push('Dica: conte as linhas suplementares.');
    if (error === 'KEY_ACCIDENTAL') lines.push('Dica: a armadura vale para todas as oitavas da nota.');
    if (error === 'LINE_SPACE') lines.push('Dica: confira se é linha ou espaço.');
  }
  return lines;
}
