import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';

/**
 * Tela limpa durante o exercício: só o exercício, voltar, avançar e o resultado.
 * Tudo que é apoio (títulos, etapas, opções, dicas, microfone, contadores) leva a classe
 * `extra` ou está na lista do styles.css e só aparece com o "ⓘ" ligado.
 */
export interface FocusState {
  /** Há um exercício na tela. */
  readonly exercise: boolean;
  /** O usuário abriu as informações e opções (ⓘ). */
  readonly info: boolean;
  /** Para onde "‹ Voltar" leva; null = sai do exercício para o menu. */
  readonly back: (() => void) | null;
}

const OFF: FocusState = { exercise: false, info: false, back: null };
let count = 0;
let info = false;
let backs: { id: symbol; prio: number; run: () => void }[] = [];
let snap = OFF;
const subs = new Set<() => void>();
const emit = () => {
  const top = backs.reduce<(typeof backs)[number] | null>((a, b) => (!a || b.prio >= a.prio ? b : a), null);
  snap = { exercise: count > 0, info, back: top?.run ?? null };
  subs.forEach((f) => f());
};

export function useFocus(): FocusState {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => subs.delete(cb);
    },
    () => snap,
    () => OFF,
  );
}

export function setInfo(on: boolean): void {
  if (info === on) return;
  info = on;
  emit();
}

/** Enquanto montado, a tela conta como exercício. */
export function useExercise(active = true): void {
  useLayoutEffect(() => {
    if (!active) return;
    count++;
    emit();
    return () => {
      count--;
      emit();
    };
  }, [active]);
}

/**
 * Prática livre de um módulo: primeiro a escolha (opções + "Começar"), depois o exercício limpo.
 * Na revisão e na Sessão de hoje (`direct`) começa direto. "‹ Voltar" retorna à escolha.
 */
export function useStart(direct: boolean, leave?: () => void): [boolean, () => void] {
  const [started, setStarted] = useState(direct);
  useExerciseBack(started ? (direct ? (leave ?? null) : () => setStarted(false)) : null);
  return [started, () => { setInfo(false); setStarted(true); window.scrollTo(0, 0); }];
}

/** O que "‹ Voltar" faz neste exercício. Vale a maior prioridade (a Sessão de hoje envolve os outros). */
export function useExerciseBack(run: (() => void) | null, prio = 0): void {
  const ref = useRef(run);
  ref.current = run;
  const has = !!run;
  useLayoutEffect(() => {
    if (!has) return;
    const id = Symbol();
    backs = [...backs, { id, prio, run: () => ref.current?.() }];
    emit();
    return () => {
      backs = backs.filter((b) => b.id !== id);
      emit();
    };
  }, [has, prio]);
}
