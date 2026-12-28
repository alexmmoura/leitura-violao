import type { ReactNode } from 'react';
import { useFocus } from './focus';

/** Explicação guardada: abre só ao tocar (ou com o ⓘ ligado). */
export function More({ children, label = 'Ver explicação' }: { children: ReactNode; label?: string }) {
  const { info } = useFocus();
  return (
    <details className="more" open={info}>
      <summary>{label}</summary>
      <div className="more-body">{children}</div>
    </details>
  );
}

/** Resultado de qualquer exercício: certo ou errado, a resposta em uma linha e "Próxima". */
export default function Result({ ok, title, answer, onNext, nextLabel = 'Próxima', actions, children }: {
  ok: boolean;
  /** No lugar de "Certo"/"Errado" (ex.: "83% certas"). */
  title?: ReactNode;
  answer?: ReactNode;
  onNext?: () => void;
  nextLabel?: string;
  /** Botão à direita (ex.: repetir). */
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`feedback result ${ok ? 'is-ok' : 'is-bad'}`} aria-live="polite">
      <div className="feedback-title">
        <span className="feedback-result">{title ?? (ok ? '✔ Certo' : '✖ Errado')}</span>
        {onNext ? (
          <button type="button" className="btn-primary" title="Enter" onClick={onNext}>
            {nextLabel}
          </button>
        ) : (
          <span />
        )}
        <span className="result-side">{actions}</span>
      </div>
      {answer && <p className="answer-line">{answer}</p>}
      {children && <More>{children}</More>}
    </div>
  );
}
