import type { CurriculumItem, Stage } from './curriculum';

/**
 * Desafios: de vez em quando, no meio do treino normal, uma nota de uma posição que
 * ainda não chegou na fila (II, V, XII…). Se a pessoa acerta, o desafio fica mais
 * frequente e mais longe; se erra, volta para perto e fica mais raro. Uma nota de
 * desafio acertada já conta como aprendida (sai da fila de novidades), então quem já
 * sabe avança mais depressa sem deixar de treinar as posições de antes.
 */
export type ProbeLevel = 1 | 2 | 3;

export const PROBE_LEVEL_LABEL: Record<ProbeLevel, string> = { 1: 'médio', 2: 'difícil', 3: 'muito difícil' };

export interface ProbeOutcome {
  readonly ts: number;
  readonly correct: boolean;
  readonly level: ProbeLevel;
}

export interface ProbePolicy {
  /** Distância das posições sorteadas: 1 = a próxima; 2 = até 3 à frente; 3 = de 2 à frente até o fim. */
  readonly level: ProbeLevel;
  /** Um desafio a cada N perguntas. */
  readonly every: number;
}

/** Quantos desafios recentes contam para decidir. */
export const PROBE_WINDOW = 6;
const EVERY_BY_LEVEL: Record<ProbeLevel, number> = { 1: 8, 2: 6, 3: 4 };

/**
 * Nível e frequência a partir dos últimos desafios. Começa no médio, 1 a cada 8.
 * Sobe um nível quando acerta 5 dos últimos 6 no nível atual; desce quando erra 3 ou mais.
 */
export function probePolicy(history: readonly ProbeOutcome[]): ProbePolicy {
  let level: ProbeLevel = 1;
  let run: boolean[] = [];
  for (const h of [...history].sort((a, b) => a.ts - b.ts)) {
    if (h.level !== level) continue; // resultados de outro nível não movem o atual
    run.push(h.correct);
    if (run.length > PROBE_WINDOW) run = run.slice(-PROBE_WINDOW);
    const ok = run.filter(Boolean).length;
    if (run.length >= PROBE_WINDOW && ok >= PROBE_WINDOW - 1 && level < 3) {
      level = (level + 1) as ProbeLevel;
      run = [];
    } else if (run.length - ok >= 3 && level > 1) {
      level = (level - 1) as ProbeLevel;
      run = [];
    }
  }
  // errando muito no médio: fica mais raro
  const okNow = run.filter(Boolean).length;
  const every = level === 1 && run.length - okNow >= 3 ? 12 : EVERY_BY_LEVEL[level];
  return { level, every };
}

/** "II posição · naturais" → "II posição"; "Posição aberta · acidentes" → "Posição aberta". */
const groupOf = (label: string) => label.split(' · ')[0]!;

/**
 * Notas (pauta → braço) que podem virar desafio no nível pedido: de posições que vêm
 * depois da posição em que a fila de novidades está, e que ainda não foram vistas.
 */
export function probeCandidates(
  items: readonly CurriculumItem[],
  stages: readonly Stage[],
  seen: (kcId: string) => boolean,
  level: ProbeLevel,
): string[] {
  const groups: string[] = [];
  for (const s of stages) {
    const g = groupOf(s.label);
    if (!groups.includes(g)) groups.push(g);
  }
  const groupOfStage = (i: number) => groups.indexOf(groupOf(stages[i]!.label));
  const frontier = items.find((it) => !seen(it.kcId));
  if (!frontier) return [];
  const base = groupOfStage(frontier.stage);
  const [from, to] = level === 1 ? [1, 1] : level === 2 ? [1, 3] : [2, groups.length];
  return items
    .filter((it) => it.kcId.startsWith('pb:') && !seen(it.kcId))
    .filter((it) => {
      const d = groupOfStage(it.stage) - base;
      return d >= from && d <= to;
    })
    .map((it) => it.kcId);
}
