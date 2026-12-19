import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Botão fixo "Próxima ›" ao lado do 🔊 (linha do "‹ Estudar"). Cada exercício diz, com
 * useNextAction, o que "Próxima" faz agora (ou null enquanto não há como avançar);
 * o botão aparece do início ao fim do exercício e só fica ativo quando dá para avançar.
 * Exercícios dentro de outros (Sessão de hoje) empilham: vale o mais recente.
 */
export interface NextEntry {
  readonly id: number;
  readonly run: (() => void) | null;
  readonly label: string;
}

let stack: NextEntry[] = [];
let snap: NextEntry | null = null;
const subs = new Set<() => void>();
const emit = () => {
  snap = stack[stack.length - 1] ?? null;
  subs.forEach((f) => f());
};
let seq = 0;

export function useNextAction(run: (() => void) | null | undefined, label = 'Próxima'): void {
  const id = useRef(0);
  if (id.current === 0) id.current = ++seq;
  const ref = useRef(run);
  ref.current = run;
  const has = !!run;
  useEffect(() => {
    const me = id.current;
    stack.push({ id: me, run: null, label });
    emit();
    return () => {
      stack = stack.filter((e) => e.id !== me);
      emit();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const i = stack.findIndex((e) => e.id === id.current);
    if (i < 0) return;
    stack[i] = { id: id.current, run: has ? () => ref.current?.() : null, label };
    emit();
  }, [has, label]);
}

export function useCurrentNext(): NextEntry | null {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => snap,
    () => null,
  );
}
