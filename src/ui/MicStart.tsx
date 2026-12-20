import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Botão que liga o microfone com dois toques: o primeiro só pede confirmação ("Toque de novo"),
 * o segundo liga. Fica logo abaixo do braço, então um toque que escapa da 6ª corda ou o fim
 * de um arraste não liga o microfone por acidente. A confirmação some sozinha em 3 s.
 */
export function MicStart({ onStart, children }: { onStart: () => void; children: ReactNode }) {
  const [armed, setArmed] = useState(false);
  const armedAt = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const click = () => {
    window.clearTimeout(timer.current);
    // o 2º toque precisa ser um toque de verdade, não um duplo toque/repique do mesmo dedo
    if (armed && performance.now() - armedAt.current > 250) {
      setArmed(false);
      onStart();
      return;
    }
    if (!armed) armedAt.current = performance.now();
    setArmed(true);
    timer.current = window.setTimeout(() => setArmed(false), 3000);
  };

  return (
    <button type="button" className={`mic-start${armed ? ' is-armed' : ''}`} onClick={click} aria-live="polite">
      {armed ? '🎤 Toque de novo para ligar' : children}
    </button>
  );
}
