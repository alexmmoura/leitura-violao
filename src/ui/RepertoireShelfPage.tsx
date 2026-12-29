import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { playEvents, stopPlayback, type PlayEvent } from '../audio/player';
import { makeGuitar, type Instrument } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { LEVELS, pieceScore, type Level, type Piece } from '../core/repertoire/pieces';
import { isCompound, meterLabel } from '../core/rhythm/rhythm';
import type { ScoreDef } from '../core/score/score';
import { keyLabel } from '../core/theory/keySignature';
import { db } from '../data/db';
import { addPdfs, deletePdf, listPdfs, movePdf, saveTeacherPdfs, type PdfRecord } from '../data/pdfs';
import { TEACHER_PDFS, teacherLevel, type TeacherPdf } from '../data/teacherPdfs';
import type { Settings } from '../data/settings';
import MelodyStaff, { type EventMark } from './MelodyStaff';
import ScrollBar, { useSpeed } from './ScrollBar';
import { useExercise, useExerciseBack } from './focus';
import { usePreview } from './scorePreview';
import { usePieces } from './usePieces';

// o leitor de PDF é pesado: só carrega ao abrir um
const PdfView = lazy(() => import('./PdfView'));

/**
 * Repertório — o lugar de pegar o violão e TOCAR (não é exercício): abre direto a partitura
 * com a tablatura, sem responder nada, sem microfone e sem pontuação. O aluno guarda tudo em
 * duas prateleiras, "Novo" e "Dominado", e passa de uma para a outra com "Mover". Ficam juntos:
 * músicas do app que ele escolheu, PDFs e as partituras que criou ou importou.
 */
type Shelf = 'novo' | 'dominado' | 'app';
const SHELF_KEY = 'claves-repertorio-aba';
/** A próxima abertura do Repertório mostra "Novo" (depois de salvar uma música). */
export function showNewSongs(): void {
  try {
    localStorage.setItem(SHELF_KEY, 'novo');
  } catch {
    /* sem armazenamento: abre na aba de sempre */
  }
}
function loadShelf(): Shelf | null {
  try {
    const v = localStorage.getItem(SHELF_KEY);
    return v === 'novo' || v === 'dominado' || v === 'app' ? v : null;
  } catch {
    return null;
  }
}
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const appId = (p: Piece) => `rep-${p.id}`;

/** Uma música guardada, venha de onde vier. */
interface Item {
  readonly key: string;
  readonly title: string;
  readonly kind: string;
  readonly level?: number | undefined;
  readonly known: boolean;
  readonly open: () => void;
  readonly move: () => Promise<unknown>;
  readonly remove: () => Promise<unknown>;
  /** Pergunta antes de excluir; vazio = dá para pôr de volta. */
  readonly ask?: string;
}

export default function RepertoireShelfPage({ settings, onOpenScores }: { settings: Settings; onOpenScores: () => void }) {
  const inst = useMemo(() => makeGuitar({ frets: settings.frets }), [settings.frets]);
  const [scores, setScores] = useState<ScoreDef[] | null>(null);
  const [pdfs, setPdfs] = useState<PdfRecord[]>([]);
  const [open, setOpen] = useState<ScoreDef | null>(null);
  const [pdf, setPdf] = useState<PdfRecord | null>(null);
  const [picked, setPicked] = useState<Shelf | null>(loadShelf);
  const [adding, setAdding] = useState(false);
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [level, setLevel] = useState<Level>(1);
  const [mineLevel, setMineLevel] = useState(0);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(30);
  const input = useRef<HTMLInputElement>(null);
  const { pieces } = usePieces();

  const reload = async () => {
    const [ss, ps] = await Promise.all([db.scores.toArray().catch(() => []), listPdfs().catch(() => [])]);
    setPdfs(ps);
    setScores(ss);
  };
  useEffect(() => void reload(), []);

  const pick = (s: Shelf) => {
    setPicked(s);
    setQuery('');
    setShown(30);
    setMsg(null);
    setAdding(false);
    setEdit(false);
    try {
      localStorage.setItem(SHELF_KEY, s);
    } catch {
      /* sem armazenamento: só não lembra a aba */
    }
  };

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await addPdfs(files);
      const parts = [`${r.added} ${r.added === 1 ? 'PDF guardado' : 'PDFs guardados'} em Novo`];
      if (r.repeated) parts.push(`${r.repeated} já ${r.repeated === 1 ? 'estava' : 'estavam'} aqui`);
      if (r.bad.length) parts.push(`não consegui abrir: ${r.bad.join(', ')}`);
      pick('novo');
      setMsg(`${parts.join(' · ')}.`);
    } catch {
      setMsg('Não deu para guardar. Pode ser falta de espaço no aparelho.');
    } finally {
      setBusy(false);
      void reload();
    }
  };

  /** Busca no site do professor e guarda em Novo; todos de uma vez leva para Novo no fim. */
  const saveTeacher = async (list: readonly TeacherPdf[]) => {
    setBusy(true);
    setMsg(null);
    setAdding(false);
    try {
      const r = await saveTeacherPdfs(list, (n, total) => total > 1 && setMsg(`Guardando ${n} de ${total}…`));
      const fail = r.failed ? `${r.failed} não ${r.failed === 1 ? 'veio' : 'vieram'}: confira a internet e toque de novo.` : '';
      if (list.length > 1) {
        if (r.added) pick('novo');
        setMsg([r.added ? `${r.added} PDFs guardados em Novo.` : '', fail].filter(Boolean).join(' '));
      } else setMsg(fail || null);
    } catch {
      setMsg('Não deu para guardar. Pode ser falta de espaço no aparelho.');
    } finally {
      setBusy(false);
      void reload();
    }
  };

  const items = useMemo<Item[]>(() => {
    const levels = new Map(pieces.map((p) => [appId(p), p.level]));
    const top = () => window.scrollTo(0, 0);
    const list: Item[] = [
      ...(scores ?? []).map((x): Item => {
        const fromApp = x.id.startsWith('rep-');
        return {
          key: x.id,
          title: x.title,
          kind: fromApp ? 'do app' : 'sua partitura',
          level: levels.get(x.id),
          known: !!x.known,
          open: () => {
            setOpen(x);
            top();
          },
          move: () => db.scores.update(x.id, { known: !x.known }),
          remove: () => db.scores.delete(x.id),
          ...(fromApp ? {} : { ask: `Excluir "${x.title}"? Isso não pode ser desfeito.` }),
        };
      }),
      ...pdfs.map((x): Item => ({
        key: x.id,
        title: x.title,
        kind: 'PDF',
        level: teacherLevel(x.title),
        known: !!x.known,
        open: () => setPdf(x),
        move: () => movePdf(x.id, !x.known),
        remove: () => deletePdf(x.id),
        ask: `Excluir "${x.title}" do app? O arquivo original não é apagado.`,
      })),
    ];
    return list.sort((p, r) => p.title.localeCompare(r.title, 'pt-BR', { numeric: true }));
  }, [scores, pdfs, pieces]);

  if (open) return <PlayView score={open} inst={inst} settings={settings} onBack={() => setOpen(null)} />;
  if (pdf)
    return (
      <section className="page">
        <Suspense fallback={<p className="muted center">Abrindo…</p>}>
          <PdfView pdf={pdf} onBack={() => setPdf(null)} />
        </Suspense>
      </section>
    );

  // quem ainda não guardou nada começa pelas músicas do app (nunca uma tela vazia)
  const shelf: Shelf = picked ?? (scores !== null && items.length === 0 ? 'app' : 'novo');
  const count = (known: boolean) => items.filter((x) => x.known === known).length;
  const TABS: [Shelf, string][] = [
    ['novo', `Novo${count(false) ? ` · ${count(false)}` : ''}`],
    ['dominado', `Dominado${count(true) ? ` · ${count(true)}` : ''}`],
    ['app', 'Músicas do app'],
  ];
  const q = plain(query.trim());
  const mine = items.filter((x) => x.known === (shelf === 'dominado'));
  const mineLevels = [...new Set(mine.flatMap((x) => x.level ?? []))].sort();
  const only = mineLevels.includes(mineLevel) ? mineLevel : 0;
  const mineShown = mine.filter((x) => plain(x.title).includes(q) && (!only || x.level === only));
  const savedTitles = new Set(pdfs.map((x) => x.title));
  const list = TEACHER_PDFS.filter((p) => (q ? plain(`${p.title} violao para todos`).includes(q) : p.level === level));
  const missing = TEACHER_PDFS.filter((p) => !savedTitles.has(p.title));
  const found = pieces.filter((p) => (q ? plain(`${p.title} ${p.composer}`).includes(q) : p.level === level));
  const saved = new Set((scores ?? []).map((x) => x.id));
  const search = (label: string) => (
    <input
      type="search"
      value={query}
      placeholder={label}
      aria-label={label}
      onChange={(e) => {
        setQuery(e.target.value);
        setShown(30);
      }}
    />
  );

  return (
    <section className="page">
      <header className="page-head">
        <h1>Repertório</h1>
        <p className="muted">Pegue o violão, abra uma música e toque.</p>
      </header>

      <div className="rep-tabs shelf-tabs" role="tablist" aria-label="Repertório">
        {TABS.map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={shelf === id} className={`rep-tab${shelf === id ? ' is-on' : ''}`} onClick={() => pick(id)}>
            {label}
          </button>
        ))}
      </div>

      {shelf !== 'app' && scores !== null && (
        <>
          <div className="actions shelf-actions">
            <button type="button" className={adding ? '' : 'btn-primary'} aria-expanded={adding} disabled={busy} onClick={() => setAdding((v) => !v)}>
              {busy ? 'Guardando…' : adding ? 'Fechar' : '＋ Adicionar'}
            </button>
            {mine.length > 0 && (
              <button type="button" className="btn-ghost" aria-pressed={edit} onClick={() => setEdit((v) => !v)}>
                {edit ? 'Pronto' : 'Editar'}
              </button>
            )}
          </div>
          <input
            ref={input}
            type="file"
            multiple
            hidden
            accept=".pdf,.zip,application/pdf,application/zip"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = '';
              void addFiles(files);
            }}
          />
          {adding && (
            <div className="actions shelf-actions shelf-add">
              <button type="button" onClick={() => input.current?.click()}>PDF ou .zip</button>
              <button type="button" onClick={() => pick('app')}>Música do app</button>
              {missing.length > 0 && <button type="button" onClick={() => void saveTeacher(missing)}>PDFs do Violão para Todos</button>}
              <button type="button" onClick={onOpenScores}>Criar ou importar</button>
            </div>
          )}
          {msg && <p className="small center" role="status">{msg}</p>}
          {mine.length === 0 && (
            <p className="muted center">{shelf === 'novo' ? 'Nada aqui ainda.' : 'Quando uma música já estiver na mão, toque em Mover e ela vem para cá.'}</p>
          )}
          {mine.length > 8 && search('Procurar')}
          {mineLevels.length > 0 && mine.length > 8 && (
            <div className="rep-tabs shelf-tabs" role="group" aria-label="Nível">
              <span className="muted">Nível</span>
              {[0, ...mineLevels].map((l) => (
                <button key={l} type="button" aria-label={l ? `Nível ${l}` : 'Todos os níveis'} aria-pressed={only === l} className={`rep-tab${only === l ? ' is-on' : ''}`} onClick={() => setMineLevel(l)}>
                  {l || 'Todos'}
                </button>
              ))}
            </div>
          )}
          <ul className="pdf-list">
            {mineShown.map((x) => (
              <li key={x.key}>
                <button type="button" className="pdf-item shelf-piece" onClick={x.open}>
                  <strong>{x.title}</strong>
                  <span className="muted small">{x.kind}{x.level ? ` · nível ${x.level}` : ''}</span>
                </button>
                {edit ? (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      if (!x.ask || confirm(x.ask)) void x.remove().then(reload);
                    }}
                  >
                    {x.ask ? 'Excluir' : 'Tirar'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-ghost"
                    aria-label={`Mover ${x.title} para ${x.known ? 'Novo' : 'Dominado'}`}
                    title={`Mover para ${x.known ? 'Novo' : 'Dominado'}`}
                    onClick={() => {
                      setMsg(`"${x.title}" foi para ${x.known ? 'Novo' : 'Dominado'}.`);
                      void x.move().then(reload);
                    }}
                  >
                    Mover
                  </button>
                )}
              </li>
            ))}
          </ul>
          {mine.length > 0 && mineShown.length === 0 && <p className="muted center">Nada com esse nome.</p>}
        </>
      )}

      {shelf === 'app' && (
        <>
          {search('Procurar música ou compositor')}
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
          {msg && <p className="small center" role="status">{msg}</p>}
          {list.length > 0 && (
            <details className="teacher-pdfs" open>
              <summary>
                <strong>Violão para Todos</strong> <span className="muted small">{list.length} {list.length === 1 ? 'PDF' : 'PDFs'} · prof. Carlinhos Moreira</span>
              </summary>
              {missing.length > 1 && (
                <div className="actions shelf-actions">
                  <button type="button" className="btn-primary" disabled={busy} onClick={() => void saveTeacher(missing)}>
                    {busy ? 'Guardando…' : `Guardar ${missing.length === TEACHER_PDFS.length ? 'todos' : `os ${missing.length} que faltam`} em Novo`}
                  </button>
                </div>
              )}
              <ul className="pdf-list">
                {list.map((p) => {
                  const has = savedTitles.has(p.title);
                  return (
                    <li key={p.id}>
                      <button type="button" className="pdf-item shelf-piece" onClick={() => setPdf(pdfs.find((x) => x.title === p.title) ?? { id: p.id, title: p.title, addedAt: 0, size: 0 })}>
                        <strong>{p.title}</strong>
                        <span className="muted small">PDF · {p.kind}</span>
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={has || busy}
                        aria-label={has ? `${p.title} já está no seu repertório` : `Guardar ${p.title} em Novo`}
                        title={has ? 'Já está no seu repertório' : 'Guardar em Novo'}
                        onClick={() => void saveTeacher([p])}
                      >
                        {has ? '✓' : '＋'}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
          {list.length > 0 && found.length > 0 && <h2 className="shelf-title">Músicas do app</h2>}
          <ul className="pdf-list">
            {found.slice(0, shown).map((p) => {
              const has = saved.has(appId(p));
              return (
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
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={has}
                    aria-label={has ? `${p.title} já está no seu repertório` : `Guardar ${p.title} em Novo`}
                    title={has ? 'Já está no seu repertório' : 'Guardar em Novo'}
                    onClick={() => void db.scores.put({ ...pieceScore(p), createdAt: Date.now() }).then(reload)}
                  >
                    {has ? '✓' : '＋'}
                  </button>
                </li>
              );
            })}
          </ul>
          {found.length === 0 && list.length === 0 && <p className="muted center">Nada com esse nome.</p>}
          {found.length > shown && (
            <div className="actions shelf-actions">
              <button type="button" className="btn-ghost" onClick={() => setShown((n) => n + 30)}>
                Mostrar mais
              </button>
            </div>
          )}
        </>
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
  const [bpm, setBpm] = useSpeed(score.id, 72);
  const [cur, setCur] = useState<number | null>(null);
  /** Rolando em silêncio, tocando com som, ou parado (guarda o lugar em `pos`). */
  const [mode, setMode] = useState<'roll' | 'sound' | null>(null);
  const [zoom, setZoom] = useState(1);
  useWakeLock();
  useExercise();
  useExerciseBack(onBack);

  const raf = useRef(0);
  const run = useRef(0);
  const pos = useRef(0);
  const unitSec = 60 / (bpm * (isCompound(score.meter) ? 1.5 : 1)) / 4;
  const unitNow = useRef(unitSec);
  unitNow.current = unitSec;
  const halt = () => {
    run.current++;
    cancelAnimationFrame(raf.current);
    stopPlayback();
  };
  const pause = () => {
    halt();
    setMode(null);
  };
  const restart = () => {
    pause();
    pos.current = 0;
    setCur(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  useEffect(() => halt, []);

  /** Toca a música, ou só acompanha em silêncio (a partitura anda sozinha), de onde parou. */
  const play = (m: Melody, silent: boolean) => {
    halt();
    setMode(silent ? 'roll' : 'sound');
    const from = pos.current;
    const ev: PlayEvent[] = [];
    let chordFrom = 0;
    for (const e of m.events) {
      if (e.rest || e.sounding === null || e.onsetUnits < from) continue;
      if (e.tiedFromPrev) {
        // ligadura: as notas que começaram antes continuam soando
        for (let j = chordFrom; j < ev.length; j++) ev[j] = { ...ev[j]!, dur: ev[j]!.dur + e.units * unitSec };
        continue;
      }
      const at = (e.onsetUnits - from) * unitSec;
      const dur = e.units * unitSec;
      // acorde: um leve arpejo de baixo para cima, como na mão
      const extra = [...(e.extra ?? [])].reverse();
      chordFrom = ev.length;
      extra.forEach((x, k) => ev.push({ midi: x.sounding, at: at + k * 0.012, dur }));
      ev.push({ midi: e.sounding, at: at + extra.length * 0.012, dur });
    }
    const id = run.current;
    void (silent ? Promise.resolve() : playEvents(ev, settings.aRef)).then(() => {
      if (id !== run.current) return; // parou antes de começar
      let last = performance.now();
      const end = m.events.length ? m.events[m.events.length - 1]!.onsetUnits + m.events[m.events.length - 1]!.units : 0;
      const tick = () => {
        const now = performance.now();
        // a velocidade pode mudar no meio: soma só o pedacinho que passou
        pos.current += (now - last) / 1000 / unitNow.current;
        last = now;
        if (pos.current >= end) {
          pos.current = 0;
          setCur(null);
          setMode(null);
          return;
        }
        let i = 0;
        while (i + 1 < m.events.length && m.events[i + 1]!.onsetUnits <= pos.current) i++;
        setCur(i);
        raf.current = requestAnimationFrame(tick);
      };
      tick();
    });
  };
  // com som, a velocidade nova só vale recomeçando o áudio do lugar onde está
  const firstBpm = useRef(bpm);
  useEffect(() => {
    if (firstBpm.current === bpm) return;
    firstBpm.current = bpm;
    if (mode !== 'sound' || !melody) return;
    const t = setTimeout(() => play(melody, false), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bpm]);

  const marks = useMemo(() => (cur === null ? undefined : new Map<number, EventMark>([[cur, 'current']])), [cur]);

  return (
    <section className="page play-view">
      <div className="pdf-bar">
        <strong>{score.title}</strong>
        {melody && (
          <div className="actions">
            <button type="button" title="Toca a música e marca a nota da vez" onClick={() => (mode === 'sound' ? pause() : play(melody, false))}>
              {mode === 'sound' ? 'Parar som' : 'Ouvir'}
            </button>
          </div>
        )}
      </div>
      {error && <p className="warn">{error}</p>}
      {melody && (
        <>
          <MelodyStaff melody={melody} label={score.title} fit page={{ zoom }} showTab showChords marks={marks} />
          <div className="extra actions play-controls">
            <span className="muted small">{meterLabel(score.meter)} · {keyLabel(score.fifths)}</span>
            <span className="small">Tamanho</span>
            <button type="button" aria-label="Diminuir a partitura" disabled={zoom <= 0.8} onClick={() => setZoom((z) => z / 1.15)}>−</button>
            <button type="button" aria-label="Aumentar a partitura" disabled={zoom >= 1.9} onClick={() => setZoom((z) => z * 1.15)}>＋</button>
          </div>
          <p className="extra muted small center">Rolar anda sozinho, sem som, para você tocar junto; a barrinha muda a velocidade. Ouvir toca a música. A tela fica acesa.</p>
          <ScrollBar
            on={mode !== null}
            onToggle={() => (mode ? pause() : play(melody, true))}
            value={bpm}
            min={20}
            max={160}
            text={`${bpm} bpm`}
            onChange={setBpm}
            onRestart={mode === null && cur !== null ? restart : undefined}
          />
        </>
      )}
    </section>
  );
}
