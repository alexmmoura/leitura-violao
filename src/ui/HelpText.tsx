import type { ReactNode } from 'react';
import { useFocus } from './focus';

/** Explicação do exercício escondida: aparece só ao tocar em "ⓘ Como funciona". */
export default function HelpText({ children }: { children: ReactNode }) {
  const { exercise, info } = useFocus();
  return (
    <details className="help-text" open={exercise && info}>
      <summary>ⓘ Como funciona</summary>
      <p className="muted">{children}</p>
    </details>
  );
}
