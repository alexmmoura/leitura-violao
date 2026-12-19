import { useEffect, useRef } from 'react';
import VexFlow, { Beam, Dot, Formatter, Renderer, Stave, StaveNote, StaveTie, Voice } from 'vexflow/bravura';
import { figureFor, type Meter, type RhythmEvent } from '../core/rhythm/rhythm';
import { vexKeySpec } from '../core/theory/keySignature';
import { toVexKey, type SpelledPitch } from '../core/theory/pitch';
import { crispLines } from './staffLook';

/**
 * Desenhos pequenos das perguntas rápidas: só o essencial, sem moldura.
 *  - figura avulsa (com as 5 linhas, para a pausa de semibreve × mínima);
 *  - ritmo de um compasso sem pauta (só as figuras, como nas fotos de referência);
 *  - melodia curta em clave de sol com a armadura do tom.
 */
const fontsReady = VexFlow.loadFonts('Bravura', 'Academico').catch(() => undefined);

function finish(el: HTMLElement, width: number, height: number, label: string, top = 0) {
  const svg = el.querySelector('svg');
  if (!svg) return;
  svg.setAttribute('viewBox', `0 ${top} ${width} ${height}`);
  crispLines(svg);
  // hastes vêm com stroke="black" fixo do VexFlow: somem no tema escuro
  svg.querySelectorAll('[stroke="black"]').forEach((n) => n.setAttribute('stroke', 'currentColor'));
  svg.querySelectorAll('[fill="black"]').forEach((n) => n.setAttribute('fill', 'currentColor'));
  svg.removeAttribute('width');
  svg.removeAttribute('height');
  svg.style.width = '';
  svg.style.height = '';
  svg.setAttribute('fill', 'currentColor');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', label);
}

function useVex(draw: (el: HTMLDivElement) => void, deps: unknown[]) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let cancelled = false;
    void fontsReady.then(() => {
      const el = host.current;
      if (cancelled || !el) return;
      el.innerHTML = '';
      try {
        draw(el);
      } catch {
        el.textContent = '—';
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return host;
}

function ctxFor(el: HTMLDivElement, width: number, height: number) {
  const r = new Renderer(el, Renderer.Backends.SVG);
  r.resize(width, height);
  const ctx = r.getContext();
  ctx.setFillStyle('currentColor');
  ctx.setStrokeStyle('currentColor');
  return ctx;
}

const noteOf = (e: RhythmEvent, clef: string, key = 'b/4') => {
  const f = figureFor(e.units);
  const sn = new StaveNote({ keys: [e.rest ? 'b/4' : key], duration: `${f.vex}${e.rest ? 'r' : ''}`, dots: f.dotted ? 1 : 0, clef });
  if (f.dotted) Dot.buildAndAttach([sn], { all: true });
  return sn;
};

/** Uma figura (ou pausa) sobre as 5 linhas. */
export function FigureGlyph({ event, label }: { event: RhythmEvent; label: string }) {
  const host = useVex((el) => {
    const width = 100;
    const height = 100;
    const ctx = ctxFor(el, width, height);
    const stave = new Stave(5, 0, width - 10);
    stave.setContext(ctx).draw();
    const sn = noteOf(event, 'treble');
    const voice = new Voice({ numBeats: 4, beatValue: 4 }).setMode(Voice.Mode.SOFT);
    voice.addTickables([sn]);
    new Formatter().joinVoices([voice]).format([voice], 40);
    // centraliza a figura no trecho de pauta
    sn.setXShift((width - 10) / 2 - 28);
    voice.draw(ctx, stave);
    finish(el, width, height, label);
  }, [event.units, event.rest, label]);
  return <div ref={host} className="quiz-figure" />;
}

/** Um compasso de ritmo sem pauta. */
export function RhythmGlyph({ events, meter }: { events: readonly RhythmEvent[]; meter: Meter }) {
  const key = events.map((e) => `${e.units}${e.rest ? 'r' : ''}${e.tie ? 't' : ''}`).join(',');
  const host = useVex((el) => {
    const width = Math.max(110, 30 * events.length + 30);
    const height = 58;
    const ctx = ctxFor(el, width, height);
    const stave = new Stave(0, -10, width);
    stave.setContext(ctx); // linhas não desenhadas: só as figuras
    const notes = events.map((e) => noteOf(e, 'percussion', 'g/4'));
    const units = events.reduce((s, e) => s + e.units, 0);
    const voice = new Voice({ numBeats: units / (16 / meter.den), beatValue: meter.den }).setMode(Voice.Mode.SOFT);
    voice.addTickables(notes);
    const beams = Beam.generateBeams(notes.filter((n) => !n.isRest()));
    new Formatter().joinVoices([voice]).format([voice], width - 30);
    voice.draw(ctx, stave);
    for (const b of beams) b.setContext(ctx).draw();
    for (let i = 0; i < events.length - 1; i++) {
      if (events[i]!.tie && !events[i]!.rest && !events[i + 1]!.rest) {
        new StaveTie({ firstNote: notes[i]!, lastNote: notes[i + 1]!, firstIndexes: [0], lastIndexes: [0] }).setContext(ctx).draw();
      }
    }
    // pauta invisível: a linha do meio fica em y = 50; hastes para cima até ~y = 20
    finish(el, width, height, `Ritmo em ${meter.num}/${meter.den}`, 14);
    el.style.width = `${Math.round(width * 1.6)}px`;
  }, [key, meter.num, meter.den]);
  return <div ref={host} className="quiz-rhythm" />;
}

/** Melodia curta em semínimas, clave de sol e armadura. */
export function MelodyGlyph({ melody, fifths }: { melody: readonly SpelledPitch[]; fifths: number }) {
  const key = melody.map(toVexKey).join(' ');
  const host = useVex((el) => {
    const width = 90 + 42 * melody.length + Math.abs(fifths) * 10;
    const height = 120;
    const ctx = ctxFor(el, width, height);
    const stave = new Stave(5, 10, width - 10);
    stave.addClef('treble').addKeySignature(vexKeySpec(fifths));
    stave.setContext(ctx).draw();
    const notes = melody.map((p) => new StaveNote({ keys: [toVexKey({ ...p, alter: 0 })], duration: 'q', clef: 'treble' }));
    const voice = new Voice({ numBeats: melody.length, beatValue: 4 }).setMode(Voice.Mode.SOFT);
    voice.addTickables(notes);
    new Formatter().joinVoices([voice]).format([voice], width - (stave.getNoteStartX() + 20));
    voice.draw(ctx, stave);
    finish(el, width, height, 'Melodia');
  }, [key, fifths]);
  return <div ref={host} className="quiz-melody" />;
}
