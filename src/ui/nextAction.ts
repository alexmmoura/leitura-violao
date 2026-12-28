import { useExercise } from './focus';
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

export function useNextAction(run: (() => void) | null | undefined, label = 'Próxima', active = true): void {
  useExercise(active); // quem tem "Próxima" é exercício: a tela fica limpa
  const id = useRef(0);
  if (id.current === 0) id.current = ++seq;
  const ref = useRef(run);
  ref.current = run;
  const has = !!run;
  useEffect(() => {
    if (!active) return;
    const me = id.current;
    stack.push({ id: me, run: null, label });
    emit();
    return () => {
      stack = stack.filter((e) => e.id !== me);
      emit();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);
  useEffect(() => {
    const i = stack.findIndex((e) => e.id === id.current);
    if (i < 0) return;
    stack[i] = { id: id.current, run: has ? () => ref.current?.() : null, label };
    emit();
  }, [has, label, active]);
}

/**
 * Enter avança (só com `run`, ou seja, depois de responder). Vale também com o foco
 * deixado pelo mouse num botão ("Ouvir"); quem navega pelo teclado aciona o botão focado.
 */
export function useEnterNext(run: (() => void) | null | undefined): void {
  const ref = useRef(run);
  ref.current = run;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || !ref.current) return;
      const t = e.target;
      if (t instanceof HTMLInputElement || t instanceof HTMLSelectElement || t instanceof HTMLTextAreaElement) return;
      if (t instanceof HTMLButtonElement && !t.disabled && t.matches(':focus-visible')) return;
      e.preventDefault();
      ref.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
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
