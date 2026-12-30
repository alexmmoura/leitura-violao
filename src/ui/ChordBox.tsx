import { barreOf } from '../core/harmony/field';
import type { FretLocation, Instrument } from '../core/instrument/instrument';

/**
 * Desenho do acorde como nas revistas de cifra: cordas em pé (a mais grossa à esquerda),
 * pestana, bolinhas, ○ solta e × não tocada. Não diz o nome do acorde (serve de dica).
 */
export default function ChordBox({ voicing, inst }: { voicing: readonly FretLocation[]; inst: Instrument }) {
  const n = inst.strings.length;
  const pressed = voicing.map((l) => l.fret).filter((f) => f > 0);
  const top = Math.max(0, ...pressed);
  const first = top <= 4 ? 1 : Math.min(...pressed);
  const rows = Math.max(4, top - first + 1);
  const barre = barreOf(voicing);
  const GX = 18;
  const GY = 22;
  const X0 = 38;
  const Y0 = 22;
  const x = (string: number) => X0 + (n - string) * GX;
  const y = (fret: number) => Y0 + (fret - first + 0.5) * GY;
  const right = x(1);
  const label = [
    'Desenho do acorde',
    ...(barre ? [`pestana na casa ${barre.fret}, da corda ${barre.from} à ${barre.to}`] : []),
    ...voicing.filter((l) => l.fret !== barre?.fret).map((l) => `corda ${l.string} ${l.fret ? `casa ${l.fret}` : 'solta'}`),
  ].join(', ');
  return (
    <svg className="chord-box" viewBox={`0 0 ${right + 14} ${Y0 + rows * GY + 6}`} role="img" aria-label={label}>
      {Array.from({ length: rows + 1 }, (_, i) => (
        <line key={`c${i}`} x1={X0} x2={right} y1={Y0 + i * GY} y2={Y0 + i * GY} className={i === 0 && first === 1 ? 'chord-box-nut' : 'chord-box-line'} />
      ))}
      {Array.from({ length: n }, (_, i) => {
        const s = i + 1;
        const loc = voicing.find((l) => l.string === s);
        return (
          <g key={s}>
            <line x1={x(s)} x2={x(s)} y1={Y0} y2={Y0 + rows * GY} className="chord-box-line" />
            {(!loc || loc.fret === 0) && <text x={x(s)} y={Y0 - 7} textAnchor="middle" className="chord-box-mark">{loc ? '○' : '×'}</text>}
          </g>
        );
      })}
      {first > 1 && <text x={X0 - 12} y={y(first) + 4} textAnchor="end" className="chord-box-fret">{first}ª</text>}
      {barre && <rect x={x(barre.from) - 7} y={y(barre.fret) - 7} width={(barre.from - barre.to) * GX + 14} height={14} rx={7} className="chord-box-dot" />}
      {voicing
        .filter((l) => l.fret > 0 && !(barre && l.fret === barre.fret))
        .map((l) => (
          <circle key={l.string} cx={x(l.string)} cy={y(l.fret)} r={7} className="chord-box-dot" />
        ))}
    </svg>
  );
}
