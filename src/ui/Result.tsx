import type { ReactNode } from 'react';

/**
 * Resultado de qualquer exercício: certo ou errado, a resposta em uma linha e "Próxima".
 * `children` = o resumo, sempre à vista: só o que a tela ainda não mostra, em poucas palavras.
 */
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
      {children && <div className="more-body">{children}</div>}
    </div>
  );
}
