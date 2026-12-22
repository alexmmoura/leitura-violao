import type { Instrument } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { pieceKcId, pieceScore, type Piece } from '../core/repertoire/pieces';
import { pickPosition, positionId, scorePositions } from '../core/repertoire/position';
import { buildScoreMelody } from '../core/score/score';

const KEY = 'lv-rep-positions';

function recentPositions(): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

/** Obra pronta para ler, numa posição diferente das últimas. */
export function pieceMelody(piece: Piece, inst: Instrument): Melody {
  const score = pieceScore(piece);
  const region = pickPosition(scorePositions(score, inst), recentPositions());
  return { ...buildScoreMelody(score, inst, region), materialKey: pieceKcId(piece.id) };
}

/** Guarda a posição da obra que apareceu, para a próxima vir em outra. */
export function rememberPosition(melody: Melody): void {
  if (melody.config.region.kind === 'whole') return;
  const id = positionId(melody.config.region);
  try {
    localStorage.setItem(KEY, JSON.stringify([...recentPositions().filter((x) => x !== id), id]));
  } catch {
    /* sem armazenamento: só não lembra a posição anterior */
  }
}
