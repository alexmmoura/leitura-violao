import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { playEvents, stopPlayback, type PlayEvent } from '../audio/player';
import { makeGuitar, type Instrument } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { LEVELS, pieceScore, type Level } from '../core/repertoire/pieces';
import { isCompound, meterLabel } from '../core/rhythm/rhythm';
import { scoreNoteCount, type ScoreDef } from '../core/score/score';
import { keyLabel } from '../core/theory/keySignature';
import { db } from '../data/db';
import type { PdfRecord } from '../data/pdfs';
import type { Settings } from '../data/settings';
import MelodyStaff, { type EventMark } from './MelodyStaff';
import { useExercise, useExerciseBack } from './focus';
import PdfShelf from './PdfShelf';
import { usePreview } from './scorePreview';
import { usePieces } from './usePieces';

// o leitor de PDF é pesado: só carrega ao abrir um
const PdfView = lazy(() => import('./PdfView'));

/**
 * Repertório — o lugar de pegar o violão e TOCAR (não é exercício): abre direto a partitura
 * com a tablatura, sem responder nada, sem microfone e sem pontuação. Três prateleiras: as
 * músicas do app, os PDFs do aluno e as partituras dele. Tudo abre sem internet.
 */
type Shelf = 'app' | 'pdf' | 'mine';
const SHELVES: readonly [Shelf, string][] = [
  ['app', 'Músicas do app'],
  ['pdf', 'PDFs'],
  ['mine', 'Minhas partituras'],
];
const SHELF_KEY = 'claves-repertorio-aba';
function loadShelf(): Shelf {
  try {
    const v = localStorage.getItem(SHELF_KEY);
    return v === 'pdf' || v === 'mine' ? v : 'app';
  } catch {
    return 'app';
  }
}
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function RepertoireShelfPage({ settings, onOpenScores }: { settings: Settings; onOpenScores: () => void }) {
  const inst = useMemo(() => makeGuitar({ frets: settings.frets }), [settings.frets]);
  const [all, setAll] = useState<ScoreDef[] | null>(null);
  const [open, setOpen] = useState<ScoreDef | null>(null);
  const [adding, setAdding] = useState(false);
  const [pdf, setPdf] = useState<PdfRecord | null>(null);
  const [shelf, setShelf] = useState<Shelf>(loadShelf);
  const [level, setLevel] = useState<Level>(1);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(30);
  const { pieces } = usePieces();

  const pick = (s: Shelf) => {
    setShelf(s);
    try {
      localStorage.setItem(SHELF_KEY, s);
    } catch {
      /* sem armazenamento: só não lembra a aba */
    }
  };

  const reload = () => {
    db.scores
      .toArray()
      .then((l) => setAll(l.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))))
      .catch(() => setAll([]));
  };
  useEffect(reload, []);

  const setIn = (s: ScoreDef, v: boolean) => void db.scores.update(s.id, { inRepertoire: v }).then(reload);

  if (open) return <PlayView score={open} inst={inst} settings={settings} onBack={() => setOpen(null)} />;
  if (pdf)
    return (
      <section className="page">
        <Suspense fallback={<p className="muted center">Abrindo…</p>}>
          <PdfView pdf={pdf} onBack={() => setPdf(null)} />
        </Suspense>
      </section>
    );

  const mine = all?.filter((s) => s.inRepertoire) ?? [];
  const others = all?.filter((s) => !s.inRepertoire) ?? [];
  const q = plain(query.trim());
  const found = pieces.filter((p) => (q ? plain(`${p.title} ${p.composer}`).includes(q) : p.level === level));

  return (
    <section className="page">
      <header className="page-head">
        <h1>Repertório</h1>
        <p className="muted">Pegue o violão, abra uma música e toque.</p>
      </header>

      <div className="rep-tabs shelf-tabs" role="tablist" aria-label="Repertório">
        {SHELVES.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={shelf === id} className={`rep-tab${shelf === id ? ' is-on' : ''}`} onClick={() => pick(id)}>
            {label}
          </button>
        ))}
      </div>

      {shelf === 'pdf' && <PdfShelf onOpen={setPdf} />}

      {shelf === 'app' && (
        <>
          <input
            type="search"
            value={query}
            placeholder="Procurar música ou compositor"
            aria-label="Procurar música ou compositor"
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(30);
            }}
          />
          {!q && (
            <div className="rep-tabs shelf-tabs" role="group" aria-label="Nível">
              <span className="muted">Nível</span>
              {LEVELS.map((l) => (
                <button
                  key={l}
                  type="button"
                  aria-label={`Nível ${l}`}
                  aria-pressed={level === l}
                  className={`rep-tab${level === l ? ' is-on' : ''}`}
                  onClick={() => {
                    setLevel(l);
                    setShown(30);
                  }}
                >
                  {l}
                </button>
              ))}
            </div>
          )}
          <ul className="pdf-list">
            {found.slice(0, shown).map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="pdf-item shelf-piece"
                  onClick={() => {
                    setOpen(pieceScore(p));
                    window.scrollTo(0, 0);
                  }}
                >
                  <strong>{p.title}</strong>
                  <span className="muted small">{p.composer}</span>
                </button>
              </li>
            ))}
          </ul>
          {found.length === 0 && <p className="muted center">Nada com esse nome.</p>}
          {found.length > shown && (
            <div className="actions shelf-actions">
              <button type="button" className="btn-ghost" onClick={() => setShown((n) => n + 30)}>
                Mostrar mais
              </button>
            </div>
          )}
        </>
      )}

      {shelf !== 'mine' ? null : all === null ? (
        <p className="muted">Carregando…</p>
      ) : mine.length === 0 ? (
        <p className="muted">Nenhuma música aqui ainda. Toque em "＋ Adicionar" para trazer uma das suas partituras.</p>
      ) : (
        <div className="tool-list">
          {mine.map((s) => (
            <div key={s.id} className="tool-card shelf-card">
              <button type="button" className="shelf-open" onClick={() => setOpen(s)}>
                <span className="tool-icon" aria-hidden>
                  ♫
                </span>
                <span>
                  <strong>{s.title}</strong>
                  <span className="muted">
                    {meterLabel(s.meter)} · {keyLabel(s.fifths)} · {scoreNoteCount(s)} notas
                  </span>
                </span>
              </button>
              <button type="button" className="btn-ghost shelf-remove" title="Tirar do repertório (a partitura continua em Minhas partituras)" onClick={() => setIn(s, false)}>
                Tirar
              </button>
            </div>
          ))}
        </div>
      )}

      {shelf === 'mine' && <div className="actions shelf-actions">
        {others.length > 0 && (
          <button type="button" className={adding ? '' : 'btn-primary'} aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {adding ? 'Fechar' : '＋ Adicionar'}
          </button>
        )}
        <button type="button" onClick={onOpenScores}>
          Criar ou importar
        </button>
      </div>}

      {shelf === 'mine' && adding && others.length > 0 && (
        <div className="hub-group">
          <h2>Das suas partituras</h2>
          <div className="tool-list">
            {others.map((s) => (
              <button key={s.id} type="button" className="tool-card" onClick={() => setIn(s, true)}>
                <span className="tool-icon" aria-hidden>
                  ＋
                </span>
                <span>
                  <strong>{s.title}</strong>
                  <span className="muted">
                    {meterLabel(s.meter)} · {keyLabel(s.fifths)} · {scoreNoteCount(s)} notas
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/** Mantém a tela acesa enquanto a música está aberta (quando o aparelho deixa). */
function useWakeLock() {
  useEffect(() => {
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    if (!nav.wakeLock) return;
    let lock: { release: () => Promise<void> } | null = null;
    let done = false;
    const get = () => {
      if (document.visibilityState !== 'visible') return;
      nav.wakeLock!
        .request('screen')
        .then((l) => {
          if (done) void l.release();
          else lock = l;
        })
        .catch(() => undefined);
    };
    get();
    document.addEventListener('visibilitychange', get);
    return () => {
      done = true;
      document.removeEventListener('visibilitychange', get);
      void lock?.release().catch(() => undefined);
    };
  }, []);
}

function PlayView({ score, inst, settings, onBack }: { score: ScoreDef; inst: Instrument; settings: Settings; onBack: () => void }) {
  const { melody, error } = usePreview(score, inst);
  const [bpm, setBpm] = useState(72);
  const [cur, setCur] = useState<number | null>(null);
  const raf = useRef(0);
  const [zoom, setZoom] = useState(1);
  useWakeLock();
  useExercise();
  useExerciseBack(onBack);

  const run = useRef(0);
  const stop = () => {
    run.current++;
    cancelAnimationFrame(raf.current);
    stopPlayback();
    setCur(null);
  };
  useEffect(() => stop, []);

  /** Toca a música, ou só acompanha em silêncio (a partitura anda sozinha no andamento). */
  const play = (m: Melody, silent = false) => {
    stop();
    const unitSec = 60 / (bpm * (isCompound(score.meter) ? 1.5 : 1)) / 4;
    const ev: PlayEvent[] = [];
    let chordFrom = 0;
    for (const e of m.events) {
      if (e.rest || e.sounding === null) continue;
      if (e.tiedFromPrev) {
        // ligadura: as notas que começaram antes continuam soando
        for (let j = chordFrom; j < ev.length; j++) ev[j] = { ...ev[j]!, dur: ev[j]!.dur + e.units * unitSec };
        continue;
      }
      const at = e.onsetUnits * unitSec;
      const dur = e.units * unitSec;
      // acorde: um leve arpejo de baixo para cima, como na mão
      const extra = [...(e.extra ?? [])].reverse();
      chordFrom = ev.length;
      extra.forEach((x, k) => ev.push({ midi: x.sounding, at: at + k * 0.012, dur }));
      ev.push({ midi: e.sounding, at: at + extra.length * 0.012, dur });
    }
    const id = ++run.current;
    void (silent ? Promise.resolve() : playEvents(ev, settings.aRef)).then(() => {
      if (id !== run.current) return; // parou antes de começar
      const t0 = performance.now();
      const end = m.events.length ? m.events[m.events.length - 1]!.onsetUnits + m.events[m.events.length - 1]!.units : 0;
      const tick = () => {
        const u = (performance.now() - t0) / 1000 / unitSec;
        if (u >= end) {
          setCur(null);
          return;
        }
        let i = 0;
        while (i + 1 < m.events.length && m.events[i + 1]!.onsetUnits <= u) i++;
        setCur(i);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    });
  };

  const marks = useMemo(() => (cur === null ? undefined : new Map<number, EventMark>([[cur, 'current']])), [cur]);

  return (
    <section className="page play-view">
      <div className="pdf-bar">
        <strong>{score.title}</strong>
        {melody && (
          <div className="actions">
            {cur !== null ? (
              <button type="button" onClick={stop}>■ Parar</button>
            ) : (
              <>
                <button type="button" title="Toca a música e marca a nota da vez" onClick={() => play(melody)}>Ouvir</button>
                <button type="button" title="Sem som: a partitura anda sozinha no andamento" onClick={() => play(melody, true)}>Rolar</button>
              </>
            )}
          </div>
        )}
      </div>
      {error && <p className="warn">{error}</p>}
      {melody && (
        <>
          <MelodyStaff melody={melody} label={score.title} fit page={{ zoom }} showTab showChords marks={marks} />
          <div className="extra actions play-controls">
            <span className="muted small">{meterLabel(score.meter)} · {keyLabel(score.fifths)}</span>
            <label className="small">
              Andamento {bpm} bpm{' '}
              <input type="range" min={40} max={160} step={4} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Andamento" />
            </label>
            <span className="small">Tamanho</span>
            <button type="button" aria-label="Diminuir a partitura" disabled={zoom <= 0.8} onClick={() => setZoom((z) => z / 1.15)}>−</button>
            <button type="button" aria-label="Aumentar a partitura" disabled={zoom >= 1.9} onClick={() => setZoom((z) => z * 1.15)}>＋</button>
          </div>
          <p className="extra muted small center">Ouvir toca a música; Rolar anda sozinho, sem som, para você tocar junto. A tela fica acesa.</p>
        </>
      )}
    </section>
  );
}
