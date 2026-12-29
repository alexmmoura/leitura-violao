import { useEffect, useRef, useState } from 'react';

/** Barra fixa embaixo da música: ligar/pausar a rolagem e deslizar a velocidade. */

const SPEED_KEY = 'claves-velocidade';
function speeds(): Record<string, number> {
  try {
    return (JSON.parse(localStorage.getItem(SPEED_KEY) ?? '{}') as Record<string, number> | null) ?? {};
  } catch {
    return {};
  }
}
/** Velocidade desta música: fica lembrada no aparelho. */
export function useSpeed(id: string, first: number): [number, (v: number) => void] {
  const [v, setV] = useState(() => speeds()[id] ?? first);
  return [
    v,
    (n) => {
      setV(n);
      try {
        localStorage.setItem(SPEED_KEY, JSON.stringify({ ...speeds(), [id]: n }));
      } catch {
        /* sem armazenamento: vale só agora */
      }
    },
  ];
}

export const PDF_SPEED = { min: 1, max: 30, first: 10 } as const;
/** Segundos para passar uma página: 1 = 5 minutos, 10 = pouco mais de 2 minutos, 30 = 20 segundos. */
export function secondsPerPage(speed: number): number {
  return 300 * (20 / 300) ** ((speed - PDF_SPEED.min) / (PDF_SPEED.max - PDF_SPEED.min));
}

/** Rolagem contínua da tela. `pxPerSec` pode mudar com ela andando; o dedo na tela manda mais. */
export function useAutoScroll(pxPerSec: number): [boolean, (on: boolean) => void] {
  const [on, setOn] = useState(false);
  const rate = useRef(pxPerSec);
  rate.current = pxPerSec;
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    let touching = false;
    let pos = window.scrollY;
    let last = performance.now();
    const down = (e: TouchEvent) => {
      touching = !(e.target as Element | null)?.closest?.('.scroll-bar');
    };
    const up = () => {
      touching = false;
    };
    const tick = (now: number) => {
      const dt = Math.min(0.25, Math.max(0, now - last) / 1000);
      last = now;
      // a pessoa rolou com o dedo ou o mouse: continua de onde ela deixou
      if (touching || Math.abs(window.scrollY - pos) > 2) pos = window.scrollY;
      if (!touching) {
        pos += rate.current * dt;
        window.scrollTo(0, pos);
        if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) return setOn(false);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    window.addEventListener('touchstart', down, { passive: true });
    window.addEventListener('touchend', up);
    window.addEventListener('touchcancel', up);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('touchstart', down);
      window.removeEventListener('touchend', up);
      window.removeEventListener('touchcancel', up);
    };
  }, [on]);
  return [on, setOn];
}

interface Props {
  on: boolean;
  onToggle: () => void;
  value: number;
  min: number;
  max: number;
  /** Texto curto do valor, ex.: "72 bpm". */
  text: string;
  onChange: (v: number) => void;
  /** Só aparece com a música pausada no meio. */
  onRestart?: (() => void) | undefined;
}

export default function ScrollBar({ on, onToggle, value, min, max, text, onChange, onRestart }: Props) {
  return (
    <div className="scroll-bar" role="group" aria-label="Rolagem">
      {onRestart && (
        <button type="button" className="btn-ghost" aria-label="Voltar ao começo" title="Voltar ao começo" onClick={onRestart}>⏮</button>
      )}
      <button type="button" className="btn-primary scroll-go" onClick={onToggle}>{on ? 'Pausar' : 'Rolar'}</button>
      <input type="range" min={min} max={max} step={1} value={value} aria-label="Velocidade da rolagem" aria-valuetext={text} title="Velocidade" onChange={(e) => onChange(Number(e.target.value))} />
      <span className="small scroll-val">{text}</span>
    </div>
  );
}
