import { locationsFor, type Instrument } from '../instrument/instrument';
import { fixedPosition, inPosition, OPEN_POSITION, positionKey, WHOLE_NECK, type PositionSpec } from '../instrument/position';
import { melodyNotes } from '../melody/melody';
import { buildScoreMelody, type ScoreDef } from '../score/score';

/**
 * Posição de cada obra: a música inteira numa posição só, e uma posição diferente
 * da obra anterior. Partitura que já traz corda e casa segue a digitação dela.
 */
const MAX_POSITION = 10;
const POSITIONS = Array.from({ length: MAX_POSITION }, (_, i) => i + 1);

/** Posições em que TODAS as notas da partitura cabem (vazio = só no braço inteiro). */
export function scorePositions(score: ScoreDef, inst: Instrument): PositionSpec[] {
  if (score.measures.some((m) => m.some((n) => n.loc))) return [];
  const sounding = [...new Set(melodyNotes(buildScoreMelody(score, inst)).map((n) => n.sounding!))];
  const fits = (spec: PositionSpec) => sounding.every((s) => locationsFor(s, inst).some((l) => inPosition(l, spec, inst.frets)));

  const strict = [OPEN_POSITION, ...POSITIONS.map((p) => fixedPosition(p))].filter(fits);
  if (strict.length >= 2) return strict;
  // cabe em uma só (ou nenhuma): vale também abrir o dedo 1 ou o dedo 4 uma casa
  const used = new Set(strict.map((s) => (s.kind === 'fixed' ? s.position : 0)));
  const stretched = POSITIONS.filter((p) => !used.has(p)).flatMap((p) => {
    const spec = [fixedPosition(p, { stretch4: true }), fixedPosition(p, { stretch1: true })].find(fits);
    return spec ? [spec] : [];
  });
  return [...strict, ...stretched];
}

/** Id curto para o histórico: a abertura de dedo não conta como outra posição. */
export const positionId = (s: PositionSpec): string => (s.kind === 'fixed' ? `p${s.position}` : positionKey(s));

/**
 * Escolhe a posição usada há mais tempo (ou nunca usada); empate é sorteado.
 * `recent`: ids das últimas posições, da mais antiga para a mais nova.
 */
export function pickPosition(options: readonly PositionSpec[], recent: readonly string[], random: () => number = Math.random): PositionSpec {
  if (!options.length) return WHOLE_NECK;
  const last = options.map((o) => recent.lastIndexOf(positionId(o)));
  const oldest = Math.min(...last);
  const best = options.filter((_, i) => last[i] === oldest);
  return best[Math.floor(random() * best.length)]!;
}
