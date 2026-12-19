/** Botão de som (🔊 / 🔇): liga e desliga todo o som do app, até no meio de um exercício. */
export default function SoundToggle({ on, onChange, label }: { on: boolean; onChange: (on: boolean) => void; label?: boolean }) {
  return (
    <button
      type="button"
      className={`sound-toggle${on ? '' : ' is-off'}`}
      aria-pressed={!on}
      aria-label={on ? 'Som ligado (tocar para desligar)' : 'Som desligado (tocar para ligar)'}
      title={on ? 'Desligar o som' : 'Ligar o som'}
      onClick={() => onChange(!on)}
    >
      <span aria-hidden>{on ? '🔊' : '🔇'}</span>
      {label && <span>{on ? 'Som ligado' : 'Som desligado'}</span>}
    </button>
  );
}
