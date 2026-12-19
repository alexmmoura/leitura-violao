import type { ReactNode } from 'react';

/** Explicação do exercício escondida: aparece só ao tocar em "ⓘ Como funciona". */
export default function HelpText({ children }: { children: ReactNode }) {
  return (
    <details className="help-text">
      <summary>ⓘ Como funciona</summary>
      <p className="muted">{children}</p>
    </details>
  );
}
