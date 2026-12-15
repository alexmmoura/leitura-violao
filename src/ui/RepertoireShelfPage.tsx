import { useEffect, useMemo, useRef, useState } from 'react';
import { playEvents, stopPlayback, type PlayEvent } from '../audio/player';
import { makeGuitar, type Instrument } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { isCompound, meterLabel } from '../core/rhythm/rhythm';
import { scoreNoteCount, type ScoreDef } from '../core/score/score';
import { keyLabel } from '../core/theory/keySignature';
import { db } from '../data/db';
import type { Settings } from '../data/settings';
import MelodyStaff, { type EventMark } from './MelodyStaff';
import { usePreview } from './scorePreview';

/**
 * Meu repertório — as músicas guardadas para TOCAR (não para exercício): abre direto
 * a partitura com a tablatura, grande, sem nota, sem microfone e sem pontuação.
 * Tudo fica no aparelho (abre sem internet). As músicas vêm de Minhas partituras.
 */
export default function RepertoireShelfPage({ settings, onOpenScores }: { settings: Settings; onOpenScores: () => void }) {
  const inst = useMemo(() => makeGuitar({ frets: settings.frets }), [settings.frets]);
  const [all, setAll] = useState<ScoreDef[] | null>(null);
  const [open, setOpen] = useState<ScoreDef | null>(null);
  const [adding, setAdding] = useState(false);

  const reload = () => {
    db.scores
      .toArray()
      .then((l) => setAll(l.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))))
      .catch(() => setAll([]));
  };
  useEffect(reload, []);

  const setIn = (s: ScoreDef, v: boolean) => void db.scores.update(s.id, { inRepertoire: v }).then(reload);

  if (open) return <PlayView score={open} inst={inst} settings={settings} onBack={() => setOpen(null)} />;

  const mine = all?.filter((s) => s.inRepertoire) ?? [];
  const others = all?.filter((s) => !s.inRepertoire) ?? [];

  return (
    <section className="page">
      <header className="page-head">
        <h1>Meu repertório</h1>
        <p className="muted">Suas músicas para tocar: abra e toque olhando a partitura e a tablatura. Fica tudo neste aparelho, sem precisar de internet.</p>
      </header>

      {all === null ? (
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

      <div className="actions shelf-actions">
        {others.length > 0 && (
          <button type="button" className={adding ? '' : 'btn-primary'} aria-expanded={adding} onClick={() => setAdding(!adding)}>
            {adding ? 'Fechar' : '＋ Adicionar'}
          </button>
        )}
        <button type="button" onClick={onOpenScores}>
          Criar, importar ou transcrever (Minhas partituras)
        </button>
      </div>

      {adding && others.length > 0 && (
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
  useWakeLock();

  const stop = () => {
    cancelAnimationFrame(raf.current);
    stopPlayback();
    setCur(null);
  };
  useEffect(() => stop, []);

  const play = (m: Melody) => {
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
    void playEvents(ev, settings.aRef).then(() => {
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
      <div className="actions play-head">
        <button type="button" className="btn-ghost" onClick={onBack}>
          ← Meu repertório
        </button>
        <strong>{score.title}</strong>
        <span className="muted small">
          {meterLabel(score.meter)} · {keyLabel(score.fifths)}
        </span>
      </div>
      {error && <p className="warn">{error}</p>}
      {melody && (
        <>
          <div className="actions play-controls">
            {cur === null ? (
              <button type="button" className="btn-primary" onClick={() => play(melody)}>
                🔊 Ouvir
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={stop}>
                ■ Parar
              </button>
            )}
            <label className="small">
              Andamento {bpm} bpm{' '}
              <input type="range" min={40} max={160} step={4} value={bpm} onChange={(e) => setBpm(Number(e.target.value))} aria-label="Andamento ao ouvir" />
            </label>
          </div>
          <MelodyStaff melody={melody} label={score.title} fit showTab showChords marks={marks} />
          <p className="muted small">A tela fica acesa enquanto a música está aberta. "Ouvir" toca a música (com os acordes) e marca a nota da vez.</p>
        </>
      )}
    </section>
  );
}
