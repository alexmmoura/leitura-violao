import type { ModuleKey } from '../learning/kinds';

/**
 * "Sessão de hoje" — o treino do dia montado sozinho, como a tela inicial do
 * Yousician: um botão de começar, e a opção de editar o tempo e as atividades.
 *
 * O tempo escolhido é dividido entre as atividades ligadas, por peso; as que não
 * têm nada a fazer hoje (sem revisões vencidas, todas as lições feitas) saem e o
 * tempo delas vai para as outras.
 */
export type ActivityId = 'notes' | 'reviews' | 'reading' | 'repertoire' | 'rhythm' | 'field' | 'quiz' | 'intervals' | 'chords' | 'ear';

export const ACTIVITY_ORDER: readonly ActivityId[] = ['notes', 'reviews', 'field', 'quiz', 'reading', 'rhythm', 'repertoire', 'intervals', 'chords', 'ear'];

/**
 * Atividades que começam DESLIGADAS (o usuário liga em "Editar" e pode guardar como
 * padrão): prática livre do módulo, pelo tempo da etapa.
 */
export const DEFAULT_OFF: readonly ActivityId[] = ['intervals', 'chords', 'ear'];
/** Atividades de prática livre: o tempo manda, e a etapa termina em "Concluir etapa". */
export const FREE_PRACTICE: ReadonlySet<ActivityId> = new Set(['intervals', 'chords', 'ear']);

export const ACTIVITY_LABEL: Readonly<Record<ActivityId, string>> = {
  notes: 'Notas no braço',
  reviews: 'Revisões dos outros módulos',
  reading: 'Leitura de frases',
  rhythm: 'Leitura rítmica',
  repertoire: 'Obra clássica',
  field: 'Campo harmônico',
  quiz: 'Teoria e ouvido',
  intervals: 'Intervalos',
  chords: 'Acordes no braço',
  ear: 'Treino de ouvido',
};

const WEIGHT: Readonly<Record<ActivityId, number>> = { notes: 4, reviews: 2, field: 1.5, quiz: 1.5, reading: 2, rhythm: 1.5, repertoire: 2, intervals: 1.5, chords: 1.5, ear: 1.5 };
/** Minutos estimados por unidade (frase, lição, obra, item de revisão). */
const UNIT_MIN: Readonly<Partial<Record<ActivityId, number>>> = { reviews: 0.5, field: 0.3, quiz: 0.3, reading: 2, rhythm: 2, repertoire: 4 };

export const DAILY_DURATIONS = [5, 10, 15, 20, 30, 45] as const;

export interface DailyInputs {
  /** Notas vencidas para revisar. */
  readonly dueNotes: number;
  /** Itens novos de notas que ainda cabem hoje. */
  readonly newNotesLeft: number;
  /** Revisões vencidas dos outros módulos (sem "notes"). */
  readonly otherDue: readonly { readonly module: ModuleKey; readonly count: number }[];
  /** Próxima lição rítmica ainda não aprovada (null = todas feitas). */
  readonly nextRhythmLesson: number | null;
}

export interface PlannedActivity {
  readonly id: ActivityId;
  readonly minutes: number;
  /** Quantas frases/lições/obras/itens (em "notes" e na prática livre, é o tempo que manda). */
  readonly units: number;
}

/** Atividades que fazem sentido hoje (as demais ficam de fora mesmo se ligadas). */
export function availableActivities(i: DailyInputs): Set<ActivityId> {
  const s = new Set<ActivityId>(['notes', 'field', 'quiz', 'reading', 'repertoire', 'intervals', 'chords', 'ear']);
  if (i.otherDue.some((d) => d.count > 0)) s.add('reviews');
  if (i.nextRhythmLesson !== null) s.add('rhythm');
  return s;
}

export function buildDailyPlan(totalMinutes: number, inputs: DailyInputs, disabled: ReadonlySet<ActivityId> = new Set(DEFAULT_OFF)): PlannedActivity[] {
  const avail = availableActivities(inputs);
  const on = ACTIVITY_ORDER.filter((id) => avail.has(id) && !disabled.has(id));
  if (on.length === 0) return [];
  const reviewItems = inputs.otherDue.reduce((s, d) => s + d.count, 0);

  // revisões não ocupam mais que o necessário; o que sobra é dividido pelos pesos
  const out = new Map<ActivityId, number>();
  let rest = totalMinutes;
  let pool = on;
  if (on.includes('reviews')) {
    const share = (totalMinutes * WEIGHT.reviews) / on.reduce((s, id) => s + WEIGHT[id], 0);
    const need = Math.max(1, Math.ceil(reviewItems * UNIT_MIN.reviews!));
    const m = Math.min(share, need);
    out.set('reviews', m);
    rest -= m;
    pool = on.filter((id) => id !== 'reviews');
  }
  const w = pool.reduce((s, id) => s + WEIGHT[id], 0);
  for (const id of pool) out.set(id, (rest * WEIGHT[id]) / w);

  return on.map((id) => {
    const minutes = Math.max(1, Math.round(out.get(id)!));
    const unit = UNIT_MIN[id];
    const units = id === 'reviews' ? reviewItems : unit ? Math.max(1, Math.round(minutes / unit)) : 0;
    return { id, minutes, units };
  });
}

// ---------------------------------------------------------------- estado do dia

/** Edição do plano de hoje e o que já foi feito. Vale só para o dia indicado. */
export interface DailyState {
  readonly day: string;
  readonly minutes: number;
  readonly disabled: readonly ActivityId[];
  /** Nível fixo escolhido na edição (ausente = automático, com progressão). */
  readonly readingLevel?: number;
  readonly repertoireLevel?: number;
  readonly done: readonly ActivityId[];
  readonly edited: boolean;
  /** Versão do formato (2 = com as atividades extras). */
  readonly v?: 2;
}

export const freshDailyState = (day: string, minutes: number, off: readonly ActivityId[] = DEFAULT_OFF): DailyState => ({ day, minutes, disabled: [...off], done: [], edited: false, v: 2 });

/** Estado salvo, ou um novo se for de outro dia / inválido. */
export function loadDailyState(raw: string | null, day: string, defaultMinutes: number, off: readonly ActivityId[] = DEFAULT_OFF): DailyState {
  try {
    const s = raw ? (JSON.parse(raw) as DailyState) : null;
    if (s && s.day === day && typeof s.minutes === 'number' && Array.isArray(s.done) && Array.isArray(s.disabled)) {
      // plano salvo antes das atividades extras existirem: elas ficam desligadas
      if (s.v !== 2) return { ...s, v: 2, disabled: [...new Set([...s.disabled, ...DEFAULT_OFF])] };
      return s;
    }
  } catch {
    /* estado corrompido: começa de novo */
  }
  return freshDailyState(day, defaultMinutes, off);
}

/** A progressão de dificuldade fica ligada quando o nível não foi fixado na edição. */
export const progressionOn = (s: DailyState) => s.readingLevel === undefined && s.repertoireLevel === undefined;

// ---------------------------------------------------------------- sua semana

/** Dias seguidos com estudo, terminando hoje (ou ontem, se hoje ainda não estudou). */
export function studyStreak(days: ReadonlySet<string>, today: string): number {
  const d = new Date(`${today}T12:00:00`);
  const key = (x: Date) => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
  if (!days.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(key(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}
