import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import VexFlow, { Accidental, Formatter, Renderer, Stave, StaveNote, Voice } from 'vexflow/bravura';
import { vexKeySpec, type Fifths } from '../core/theory/keySignature';
import { crispLines, cssColor } from './staffLook';
import { LETTERS, spelledToMidi, toVexKey, vexAccidental, type Alter, type Letter, type SpelledPitch } from '../core/theory/pitch';

/**
 * Pauta (adaptador VexFlow) — especificação §12.3.
 * O VexFlow só DESENHA: recebe altura ESCRITA já grafada e o acidente a exibir,
 * calculados pelo núcleo de domínio. Nenhuma teoria musical é feita aqui.
 *
 * Com `onPick`, cada linha/espaço vira uma área clicável (CA-NOT-2): a altura é
 * identificada pela posição que o próprio VexFlow usa para desenhar a nota.
 */
export type NoteTone = 'normal' | 'ok' | 'bad' | 'accent';

export interface StaffNote {
  readonly pitch: SpelledPitch;
  /** Acidente a desenhar (null = nenhum; 0 = bequadro). */
  readonly accidental: Alter | null;
  readonly tone?: NoteTone;
}

interface Props {
  fifths: Fifths;
  notes: readonly StaffNote[];
  /** Chamado após a pintura (para iniciar o cronômetro, §7.1). */
  onRendered?: () => void;
  /** Torna linhas e espaços clicáveis (letra + oitava ESCRITAS). */
  onPick?: (letter: Letter, octave: number) => void;
  /** Desenha todas as notas empilhadas numa só haste (acorde). */
  chord?: boolean;
  label?: string;
  /** Algo posto por cima da pauta (ex.: botão "Próxima" depois de responder). */
  overlay?: ReactNode;
  /** Mostra sempre a faixa toda (Mi3–Si6), sem ampliar — ex.: questão de escrever na pauta. */
  fullRange?: boolean;
  /** Quadro mais alto em pé (acorde com muitas notas empilhadas). */
  tall?: boolean;
}

const fontsReady = VexFlow.loadFonts('Bravura', 'Academico').catch(() => undefined);

const WIDTH = 300;
const HEIGHT = 190;
/**
 * Faixa completa do desenho: do Si6 escrito (com acidente) ao Mi3 escrito (com acidente).
 * A pauta clicável mostra sempre tudo (todas as alturas precisam estar ao alcance).
 */
const FULL_TOP = 18;
const FULL_BOTTOM = 172;
/** Altura ocupada pela clave de sol com o "8" embaixo (linhas da pauta: 85 a 125). */
const CLEF_TOP = 66;
const CLEF_BOTTOM = 158;
/** Ampliação máxima (uma nota só dentro da pauta não vira um borrão gigante). */
const MAX_ZOOM = 2.6;
/** Celular deitado: a pauta do exercício ocupa toda a largura disponível. */
const LANDSCAPE = '(orientation: landscape) and (max-height: 520px)';

/**
 * Tamanho do quadro da pauta (px). A altura é fixa para a tela; o que muda de uma
 * questão para outra é a ampliação do desenho dentro dele — assim nada "pula".
 */
function boxOf(el: HTMLElement, pickable: boolean, tall: boolean): { w: number; h: number } | null {
  const cs = getComputedStyle(el);
  const w = el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
  if (!(w > 0)) return null;
  const landscape = !!window.matchMedia?.(LANDSCAPE).matches && !!el.closest('.train-stage');
  // pauta para escrever: quadro mais alto, para cada linha/espaço ficar maior sob o dedo
  const ratio = pickable ? PICK_RATIO : tall ? 0.8 : (FULL_BOTTOM - FULL_TOP) / WIDTH;
  const h = landscape
    ? Math.max(120, window.innerHeight - 236)
    : Math.round(pickable ? Math.min(w * ratio, Math.max(200, window.innerHeight * 0.42)) : w * ratio);
  return { w, h };
}
/** Faixa clicável: Mi3 escrito (corda 6 solta) até Si6 escrito. */
const PICK_FROM = 3 * 7 + 2;
const PICK_TO = 6 * 7 + 6;
/** Altura/largura do quadro da pauta clicável (em pé). */
const PICK_RATIO = 1.1;
/** No toque, cada linha/espaço anda com pelo menos este tanto de arrasto (px): dá precisão ao dedo. */
const TOUCH_STEP = 18;
const SVG_NS = 'http://www.w3.org/2000/svg';

function toneColor(el: Element, tone: NoteTone | undefined): string | null {
  if (!tone || tone === 'normal') return null;
  return cssColor(el, tone === 'ok' ? '--ok' : tone === 'bad' ? '--bad' : '--accent', '') || null;
}

/** Linhas suplementares em destaque: mais grossas, mais compridas e na cor de realce, para dar para contar. */
function boldLedger(sn: StaveNote, color: string): void {
  sn.renderOptions.strokePx = 8;
  sn.setLedgerLineStyle({ strokeStyle: color, lineWidth: 2.2 });
}

export default function Staff({ fifths, notes, onRendered, onPick, chord = false, label, overlay, fullRange = false, tall = false }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const pickRef = useRef(onPick);
  pickRef.current = onPick;
  const [error, setError] = useState<string | null>(null);
  const pickable = !!onPick;
  /** Alturas (em unidades do desenho) de cada linha/espaço clicável, de Mi3 para cima. */
  const pickYs = useRef<number[]>([]);
  const drag = useRef<{ id: number; startY: number; startIdx: number; idx: number; step: number; mouse: boolean } | null>(null);
  const full = pickable || fullRange;
  // redesenha quando a tela muda de tamanho (ex.: girar o celular)
  const [screen, setScreen] = useState(() => (typeof window === 'undefined' ? '' : `${window.innerWidth}x${window.innerHeight}`));
  useEffect(() => {
    const onResize = () => setScreen(`${window.innerWidth}x${window.innerHeight}`);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fontsReady.then(() => {
      const el = host.current;
      if (cancelled || !el) return;
      try {
        const ledgerColor = cssColor(el, '--accent', 'currentColor');
        const draw = (width: number, height: number) => {
          el.innerHTML = '';
          const renderer = new Renderer(el, Renderer.Backends.SVG);
          renderer.resize(width, height);
          const ctx = renderer.getContext();
          ctx.setFillStyle('currentColor');
          ctx.setStrokeStyle('currentColor');

          const stave = new Stave(10, 45, width - 20);
          stave.addClef('treble', 'default', '8vb');
          stave.addKeySignature(vexKeySpec(fifths));
          stave.setContext(ctx).draw();

          if (notes.length > 0 && chord) {
            // acorde: uma haste, teclas em ordem de altura, acidente por tecla
            const sorted = [...notes].sort((a, b) => spelledToMidi(a.pitch) - spelledToMidi(b.pitch));
            const sn = new StaveNote({
              keys: sorted.map((n) => toVexKey(n.pitch)),
              duration: 'w',
              clef: 'treble',
            });
            boldLedger(sn, ledgerColor);
            sorted.forEach((n, i) => {
              if (n.accidental !== null) sn.addModifier(new Accidental(vexAccidental(n.accidental)), i);
            });
            const voice = new Voice({ numBeats: 4, beatValue: 4 });
            voice.addTickables([sn]);
            new Formatter().joinVoices([voice]).format([voice], width - 20 - (stave.getNoteStartX() - 10) - 30);
            voice.draw(ctx, stave);
          } else if (notes.length > 0) {
            const staveNotes = notes.map((n) => {
              const sn = new StaveNote({
                keys: [toVexKey(n.pitch)],
                duration: 'w',
                clef: 'treble',
              });
              boldLedger(sn, ledgerColor);
              if (n.accidental !== null) sn.addModifier(new Accidental(vexAccidental(n.accidental)), 0);
              const color = toneColor(el, n.tone);
              if (color) sn.setStyle({ fillStyle: color, strokeStyle: color });
              return sn;
            });
            const voice = new Voice({
              numBeats: 4 * staveNotes.length,
              beatValue: 4,
            });
            voice.addTickables(staveNotes);
            new Formatter().joinVoices([voice]).format([voice], width - 20 - (stave.getNoteStartX() - 10) - 30);
            voice.draw(ctx, stave);
          }
          return { svg: el.querySelector('svg'), stave };
        };

        let { svg, stave } = draw(WIDTH, HEIGHT);
        let view = { y: FULL_TOP, w: WIDTH, h: FULL_BOTTOM - FULL_TOP };
        const box = svg ? boxOf(el, pickable, tall) : null;
        if (svg && box) {
          // altura que o desenho usa de fato: a clave (com o "8" embaixo) e cada nota com
          // suas linhas suplementares e acidente; depois, a maior ampliação que cabe no quadro
          let top = full ? FULL_TOP : CLEF_TOP;
          let bottom = full ? FULL_BOTTOM : CLEF_BOTTOM;
          for (const n of notes) {
            const y = stave.getYForNote(VexFlow.keyProperties(toVexKey(n.pitch), 'treble').line as number);
            const pad = n.accidental !== null ? 17 : 8;
            top = Math.min(top, y - pad);
            bottom = Math.max(bottom, y + pad);
          }
          top -= 4;
          bottom += 4;
          const minW = stave.getNoteStartX() + (chord ? 1 : Math.max(1, notes.length)) * 42 + 30;
          const s = Math.min(MAX_ZOOM, box.w / minW, box.h / (bottom - top));
          const w = Math.round(box.w / s);
          const h = box.h / s;
          const y = (top + bottom) / 2 - h / 2;
          if (w !== WIDTH) ({ svg, stave } = draw(w, Math.max(HEIGHT, Math.ceil(y + h))));
          view = { y, w, h };
        }
        if (svg) {
          svg.setAttribute('viewBox', `0 ${view.y.toFixed(1)} ${view.w} ${view.h.toFixed(1)}`);
          svg.removeAttribute('width');
          svg.removeAttribute('height');
          svg.style.width = '';
          svg.style.height = box ? `${box.h}px` : '';
          svg.setAttribute('fill', 'currentColor');
          svg.setAttribute('stroke', 'currentColor');
          svg.setAttribute('role', pickable ? 'group' : 'img');
          svg.setAttribute('aria-label', label ?? 'Pauta');
          crispLines(svg);

          if (pickable) {
            svg.setAttribute('pointer-events', 'auto');
            const half = stave.getSpacingBetweenLines() / 2;
            const x = stave.getNoteStartX();
            const w = stave.getNoteEndX() - x;
            const ys: number[] = [];
            const layer = document.createElementNS(SVG_NS, 'g');
            layer.setAttribute('class', 'staff-pick');
            for (let d = PICK_FROM; d <= PICK_TO; d++) {
              const letter = LETTERS[d % 7]!;
              const octave = Math.floor(d / 7);
              const line = VexFlow.keyProperties(toVexKey({ letter, alter: 0, octave }), 'treble').line as number;
              const y = stave.getYForNote(line);
              ys.push(y);
              const r = document.createElementNS(SVG_NS, 'rect');
              r.setAttribute('x', String(x));
              r.setAttribute('y', String(y - half / 2));
              r.setAttribute('width', String(w));
              r.setAttribute('height', String(half));
              r.setAttribute('data-pitch', `${letter}${octave}`);
              r.setAttribute('aria-label', `${letter}${octave}`);
              // mouse e dedo passam pelo quadro (ver onPointerDown); aqui só o clique do teclado/leitor de tela
              r.addEventListener('click', (e) => e.detail === 0 && pickRef.current?.(letter, octave));
              layer.appendChild(r);
            }
            svg.appendChild(layer);
            pickYs.current = ys;
          }
        }
        setError(null);
        requestAnimationFrame(() => !cancelled && onRendered?.());
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [fifths, notes, onRendered, label, pickable, chord, screen, full, tall]);

  // ---- escolher a nota tocando/arrastando dentro da pauta ----
  const svgPoint = (clientY: number) => {
    const ys = pickYs.current;
    const ctm = host.current?.querySelector('svg')?.getScreenCTM();
    if (!ctm || ys.length < 2) return null;
    const y = new DOMPoint(0, clientY).matrixTransform(ctm.inverse()).y;
    let idx = 0;
    ys.forEach((py, i) => {
      if (Math.abs(py - y) < Math.abs(ys[idx]! - y)) idx = i;
    });
    // distância na tela entre uma linha e o espaço vizinho
    const gap = Math.abs((ys[0]! - ys[1]!) * ctm.d);
    return { idx, gap };
  };
  const pickIdx = (idx: number) => {
    const d = PICK_FROM + idx;
    pickRef.current?.(LETTERS[d % 7]!, Math.floor(d / 7));
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const p = svgPoint(e.clientY);
    if (!p) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* sem captura, o arrasto ainda funciona enquanto o dedo estiver sobre a pauta */
    }
    const mouse = e.pointerType === 'mouse';
    drag.current = { id: e.pointerId, startY: e.clientY, startIdx: p.idx, idx: p.idx, step: mouse ? p.gap : Math.max(p.gap, TOUCH_STEP), mouse };
    pickIdx(p.idx);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    let idx: number;
    if (g.mouse) {
      const p = svgPoint(e.clientY);
      if (!p) return;
      idx = p.idx;
    } else {
      // o dedo anda devagar pelas linhas: começa onde tocou e sobe/desce um passo a cada TOUCH_STEP px
      idx = g.startIdx + Math.round((g.startY - e.clientY) / g.step);
    }
    idx = Math.max(0, Math.min(pickYs.current.length - 1, idx));
    if (idx !== g.idx) {
      g.idx = idx;
      pickIdx(idx);
    }
  };
  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.id === e.pointerId) drag.current = null;
  };

  return (
    <div className={`staff${pickable ? ' is-pickable' : ''}`}>
      <div
        ref={host}
        className="staff-host"
        onPointerDown={pickable ? onPointerDown : undefined}
        onPointerMove={pickable ? onPointerMove : undefined}
        onPointerUp={pickable ? endDrag : undefined}
        onPointerCancel={pickable ? endDrag : undefined}
      />
      {overlay}
      {error && <p className="staff-error">Erro ao desenhar a pauta: {error}</p>}
    </div>
  );
}
