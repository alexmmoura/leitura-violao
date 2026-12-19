import { useCurrentNext } from './nextAction';

/** "Próxima ›" pequeno e fixo, ao lado do 🔊 — só aparece dentro de um exercício. */
export default function NextButton() {
  const cur = useCurrentNext();
  if (!cur) return null;
  const ready = !!cur.run;
  return (
    <button
      type="button"
      className={`next-fixed${ready ? ' is-ready' : ''}`}
      aria-disabled={!ready}
      aria-label={ready ? cur.label : `${cur.label} (responda primeiro)`}
      title={ready ? cur.label : 'Responda primeiro'}
      onClick={() => cur.run?.()}
    >
      <span className="next-word">Próxima </span>›
    </button>
  );
}
