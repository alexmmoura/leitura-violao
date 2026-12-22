import { MASTERY_ORDER, type LearningModel, type MasteryState } from '../learning/model';
import { LEVELS, PIECES, pieceKcId, tuneKey, type Level, type Piece } from './pieces';

/**
 * Progressão do repertório, no estilo Anki:
 *  - cada obra é um item do FSRS ("repertorio:<id>"): quem acerta bem volta cada vez
 *    mais tarde, quem erra volta logo;
 *  - no modo automático o nível sobe sozinho quando a maior parte do nível foi aprovada;
 *  - a próxima obra é: 1) uma revisão vencida (a mais esquecida primeiro); 2) uma obra
 *    nova do nível; 3) a mais fraca do nível (para praticar mais);
 *  - cada obra aparece no máximo uma vez por dia: a que foi mal volta no dia seguinte.
 */
export type PieceStatus = 'new' | 'learning' | 'due' | 'scheduled' | 'mastered';

export const PIECE_STATUS_LABEL: Readonly<Record<PieceStatus, string>> = {
  new: 'nova',
  learning: 'aprendendo',
  due: 'revisar hoje',
  scheduled: 'em dia',
  mastered: 'dominada',
};

export interface PieceState {
  readonly piece: Piece;
  readonly status: PieceStatus;
  /** Próxima revisão (ms), se já foi tocada. */
  readonly dueAt: number | null;
  /** Aprovada: a última tentativa foi um acerto, ou já está em consolidação. */
  readonly passed: boolean;
  readonly attempts: number;
  /** Probabilidade estimada de ainda saber ler bem (FSRS), null se nunca tocada. */
  readonly r: number | null;
  readonly mastery: MasteryState;
  readonly lastTs: number;
  /** Já lida hoje (não volta hoje, mesmo que tenha ido mal). */
  readonly today: boolean;
}

/** Fração de obras aprovadas no nível para o nível seguinte abrir no modo automático… */
export const LEVEL_UP_SHARE = 0.8;
/** …mas nunca mais que estas (os níveis do acervo têm centenas de obras). */
export const LEVEL_UP_MAX = 10;

/** Quantas obras aprovadas abrem o nível seguinte. */
export const levelUpNeed = (count: number): number => Math.min(Math.ceil(count * LEVEL_UP_SHARE), LEVEL_UP_MAX);

export function pieceStates(model: LearningModel | null, now: number, pieces: readonly Piece[] = PIECES): PieceState[] {
  return pieces.map((piece) => {
    const it = model?.get(pieceKcId(piece.id));
    if (!model || !it || it.stats.n === 0) {
      return { piece, status: 'new', dueAt: null, passed: false, attempts: 0, r: null, mastery: 'untrained', lastTs: 0, today: false };
    }
    const mastery = model.mastery(it);
    const last = it.stats.recent[it.stats.recent.length - 1] ?? false;
    const passed = last || MASTERY_ORDER.indexOf(mastery) >= MASTERY_ORDER.indexOf('consolidating');
    const today = model.practicedToday(it, now);
    const due = model.isDue(it, now) && !today;
    const status: PieceStatus = due ? 'due' : mastery === 'mastered' || mastery === 'automated' ? 'mastered' : !last ? 'learning' : 'scheduled';
    return {
      piece,
      status,
      dueAt: it.card ? new Date(it.card.dueAt).getTime() : null,
      passed,
      attempts: it.stats.n,
      r: model.retrievability(it, now),
      mastery,
      lastTs: it.stats.lastTs,
      today,
    };
  });
}

/** Nível atual no modo automático: o menor nível que ainda não foi aprovado em ≥ 80 %. */
export function autoLevel(states: readonly PieceState[]): Level {
  for (const level of LEVELS) {
    const here = states.filter((s) => s.piece.level === level);
    if (here.length === 0) continue;
    const ok = here.filter((s) => s.passed).length;
    if (ok < levelUpNeed(here.length)) return level;
  }
  return 5;
}

export type PickReason = 'due' | 'new' | 'weak';

export const PICK_REASON_LABEL: Readonly<Record<PickReason, string>> = {
  due: 'revisão do dia',
  new: 'obra nova',
  weak: 'para praticar mais',
};

export interface Pick {
  readonly piece: Piece;
  readonly reason: PickReason;
}

/** Quantas obras recentes contam para não vir outra versão da mesma melodia. */
const TUNE_MEMORY = 12;

/**
 * Próxima obra. `level` = 'auto' usa o nível automático e também traz revisões
 * vencidas dos níveis anteriores; um nível fixo fica só nele. `shown` = obras que já
 * apareceram nesta prática (tocadas ou puladas), da mais antiga para a mais nova:
 * não voltam enquanto houver outra opção.
 */
export function nextPiece(states: readonly PieceState[], level: Level | 'auto', shown: readonly string[] = []): Pick | null {
  const auto = level === 'auto';
  const lv = auto ? autoLevel(states) : level;
  const inScope = (s: PieceState) => (auto ? s.piece.level <= lv : s.piece.level === lv);
  const seen = new Set(shown);

  const due = states.filter((s) => inScope(s) && s.status === 'due' && !seen.has(s.piece.id)).sort((a, b) => (a.r ?? 0) - (b.r ?? 0));
  if (due[0]) return { piece: due[0].piece, reason: 'due' };

  // obra nova; o acervo tem várias versões do mesmo coral: evita a melodia que acabou de passar
  const news = states.filter((s) => s.piece.level === lv && s.status === 'new' && !seen.has(s.piece.id));
  if (news.length) {
    const played = states.filter((s) => s.lastTs > 0).sort((a, b) => b.lastTs - a.lastTs).slice(0, TUNE_MEMORY);
    const lastShown = new Set(shown.slice(-TUNE_MEMORY));
    const tunes = new Set([...played, ...states.filter((s) => lastShown.has(s.piece.id))].map((s) => tuneKey(s.piece)));
    return { piece: (news.find((s) => !tunes.has(tuneKey(s.piece))) ?? news[0]!).piece, reason: 'new' };
  }

  // as mais fracas: primeiro as que ainda não apareceram hoje, depois as não aprovadas,
  // depois a menor chance de lembrar, depois a tocada há mais tempo
  const here = states.filter((s) => s.piece.level === lv);
  const order = (s: PieceState) => shown.lastIndexOf(s.piece.id);
  const weak = here.sort(
    (a, b) => order(a) - order(b) || Number(a.today) - Number(b.today) || Number(a.passed) - Number(b.passed) || (a.r ?? 0) - (b.r ?? 0) || a.lastTs - b.lastTs,
  );
  return weak[0] ? { piece: weak[0].piece, reason: 'weak' } : null;
}
