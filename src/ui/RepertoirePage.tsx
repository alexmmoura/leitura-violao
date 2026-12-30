import { useEffect, useMemo, useRef, useState } from 'react';
import HelpText from './HelpText';
import { audioContext } from '../audio/metronome';
import { makeGuitar } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { LEVEL_INFO, LEVELS, isGuitarOriginal, pieceById, PIECES, type Level, type Piece } from '../core/repertoire/pieces';
import { autoLevel, levelUpNeed, nextPiece, PICK_REASON_LABEL, PIECE_STATUS_LABEL, pieceStates, type PickReason, type PieceState } from '../core/repertoire/progression';
import { isCompound, meterLabel } from '../core/rhythm/rhythm';
import { keyLabel } from '../core/theory/keySignature';
import { useLearningData } from '../data/learning';
import type { Settings } from '../data/settings';
import ReadingModeFieldset, { DEFAULT_READING_OPTIONS, type ReadingOptions } from './ReadingControls';
import { pieceMelody, rememberPosition } from './pieceMelody';
import { useExerciseBack } from './focus';
import ReadingSession from './ReadingSession';
import { usePieces } from './usePieces';
import { ReviewBanner, useReviewQueue, type ReviewProps } from './review';

/**
 * Obras clássicas (repertório em domínio público), níveis 1 a 5.
 * Nível escolhido à mão, ou automático no estilo Anki: as obras que você lê bem
 * voltam cada vez mais tarde; as que erra voltam logo; o nível sobe sozinho.
 */
type LevelChoice = Level | 'auto';
type Reason = PickReason | 'chosen' | 'review';
const REASON_LABEL: Readonly<Record<Reason, string>> = { ...PICK_REASON_LABEL, chosen: 'escolhida por você', review: 'revisão' };
const DAY = 86_400_000;

function whenLabel(s: PieceState, now: number): string {
  if (s.status === 'new') return PIECE_STATUS_LABEL.new;
  if (s.status === 'due') return PIECE_STATUS_LABEL.due;
  const days = s.dueAt ? Math.max(1, Math.ceil((s.dueAt - now) / DAY)) : null;
  const next = days ? ` · volta em ${days} ${days === 1 ? 'dia' : 'dias'}` : '';
  return `${PIECE_STATUS_LABEL[s.status]}${next}`;
}

export default function RepertoirePage({ settings, review, onReviewDone }: { settings: Settings } & ReviewProps) {
  const inst = useMemo(() => makeGuitar({ frets: settings.frets }), [settings.frets]);
  const { data, reload } = useLearningData(settings.retention);
  const [choice, setChoice] = useState<LevelChoice>(() => {
    try {
      const v = localStorage.getItem('lv-rep-level');
      return v === null || v === 'auto' ? 'auto' : (Math.min(5, Math.max(1, Number(v))) as Level);
    } catch {
      return 'auto';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('lv-rep-level', String(choice));
    } catch {
      /* sem armazenamento: só não lembra a escolha */
    }
  }, [choice]);
  const [onlyGuitar, setOnlyGuitar] = useState<boolean>(() => {
    try {
      return localStorage.getItem('lv-rep-violao') === '1';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('lv-rep-violao', onlyGuitar ? '1' : '0');
    } catch {
      /* sem armazenamento: só não lembra a escolha */
    }
  }, [onlyGuitar]);
  const [opts, setOpts] = useState<ReadingOptions>(DEFAULT_READING_OPTIONS);
  const [run, setRun] = useState<{ piece: Piece; melody: Melody; reason: Reason; key: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showConfig, setShowConfig] = useState(false);
  const rq = useReviewQueue(review);
  const { pieces: all, ready } = usePieces();
  /** Obras que já apareceram nesta prática (tocadas ou puladas): não voltam em seguida. */
  const shownPieces = useRef<string[]>([]);
  const [listLevel, setListLevel] = useState<Level | null>(null);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(30);

  const now = Date.now();
  // "só obras de violão" vale para a lista E para a escolha da próxima obra
  const pool = useMemo(() => (onlyGuitar ? all.filter(isGuitarOriginal) : all), [all, onlyGuitar]);
  const states = useMemo(() => pieceStates(data?.model ?? null, now, pool), [data, pool]); // eslint-disable-line react-hooks/exhaustive-deps
  const guitarCount = useMemo(() => all.filter(isGuitarOriginal).length, [all]);
  const level = choice === 'auto' ? autoLevel(states) : choice;
  const here = states.filter((s) => s.piece.level === level);
  const passedHere = here.filter((s) => s.passed).length;
  const preview = nextPiece(states, choice, shownPieces.current);

  const play = (piece: Piece, reason: Reason) => {
    if (opts.mode !== 'static') void audioContext().resume();
    try {
      setError(null);
      setShowConfig(false);
      const melody = pieceMelody(piece, inst);
      rememberPosition(melody);
      shownPieces.current = [...shownPieces.current.filter((id) => id !== piece.id), piece.id];
      setRun({ piece, melody, reason, key: Date.now() });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const playNext = () => {
    // revisões vindas de "Meu treinamento" têm prioridade
    if (rq.active && rq.current) {
      const p = pieceById(rq.current.slice('repertorio:'.length), all);
      if (p) return play(p, 'review');
    }
    const pick = nextPiece(states, choice, shownPieces.current);
    if (pick) play(pick.piece, pick.reason);
  };

  // revisão: a obra abre sozinha, sem parar na tela de opções
  useEffect(() => {
    if (!rq.current || run) return;
    const p = pieceById(rq.current.slice('repertorio:'.length), all);
    if (p) play(p, 'review');
    else if (ready) rq.advance();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rq.current, all, ready]);

  const focus = !!run && !showConfig;
  useExerciseBack(run ? rq.active && onReviewDone ? onReviewDone : () => { setRun(null); setShowConfig(false); } : null);
  const MODE_SHORT = { static: 'nota a nota', continuous: `contínuo, ${opts.bpm} bpm`, guitar: `no violão, ${opts.bpm} bpm` } as const;

  return (
    <section className="page repertoire">
      {!focus && !(rq.active && !run) && (
        <header className="page-head">
          <h1>Obras clássicas</h1>
          <HelpText>
            Trechos de obras e canções em domínio público, do nível 1 ao 5. No modo automático, como no Anki, as obras que você lê bem voltam cada vez mais
            tarde e as que você erra voltam logo; quando você aprova a maior parte de um nível, o seguinte abre sozinho.
          </HelpText>
        </header>
      )}
      <ReviewBanner q={rq} naming={settings.naming} onExit={onReviewDone} />

      {run && <p className="piece-title">{run.piece.title} <span className="muted">· {run.piece.composer}</span></p>}
      {focus && run && (
        <div className="focus-bar">
          <span className="focus-summary">
            <strong>{run.piece.title}</strong> · {run.piece.composer} · nível {run.piece.level} · {REASON_LABEL[run.reason]} · {keyLabel(run.piece.fifths)} · {meterLabel(run.piece.meter)} ·{' '}
            {MODE_SHORT[opts.mode]}
          </span>
          <button type="button" className="btn-ghost" onClick={() => setShowConfig(true)}>⚙ Opções</button>
          <button type="button" className="btn-primary" onClick={playNext}>Próxima obra</button>
        </div>
      )}

      {!focus && !(rq.active && !run) && (
        <>
          <div className="config-grid">
            <fieldset>
              <legend>Nível</legend>
              <div className="level-pick" role="radiogroup" aria-label="Nível">
                <button type="button" role="radio" aria-checked={choice === 'auto'} className={`level-btn${choice === 'auto' ? ' is-on' : ''}`} onClick={() => setChoice('auto')}>
                  Automático <span className="muted small">(tipo Anki)</span>
                </button>
                {LEVELS.map((l) => (
                  <button key={l} type="button" role="radio" aria-checked={choice === l} className={`level-btn${choice === l ? ' is-on' : ''}`} onClick={() => setChoice(l)}>
                    {l}
                  </button>
                ))}
              </div>
              <p className="muted small field-hint">
                {choice === 'auto' ? <>Seu nível agora: <strong>{level}</strong>. </> : null}
                {LEVEL_INFO[level].about} {passedHere} de {here.length} obras aprovadas
                {choice === 'auto' && level < 5 ? ` (o nível ${level + 1} abre com ${levelUpNeed(here.length)})` : ''}.
              </p>
              <label className="rep-only-guitar">
                <input type="checkbox" checked={onlyGuitar} onChange={(e) => setOnlyGuitar(e.target.checked)} /> Só obras originais de violão{' '}
                <span className="muted small">({guitarCount}: Sor, Giuliani, Carcassi, Aguado, Tárrega…)</span>
              </label>
            </fieldset>
            <ReadingModeFieldset o={opts} set={(p) => setOpts((o) => ({ ...o, ...p }))} compound={run ? isCompound(run.piece.meter) : false} />
          </div>

          <div className="actions">
            <button type="button" className="btn-primary" disabled={!preview && !rq.active} onClick={playNext}>
              {run ? 'Próxima obra' : 'Começar'}
            </button>
            {run && <button type="button" className="btn-ghost" onClick={() => setShowConfig(false)}>Fechar opções</button>}
            {preview && !rq.active && (
              <span className="muted small">
                A seguir: <strong>{preview.piece.title}</strong> ({REASON_LABEL[preview.reason]})
              </span>
            )}
          </div>
        </>
      )}
      {error && <p className="warn">{error} {rq.active && <button type="button" onClick={() => { setError(null); rq.advance(); }}>Próxima</button>}</p>}

      {run && (
        <ReadingSession
          key={run.key}
          melody={run.melody}
          mode={opts.mode}
          bpm={opts.bpm}
          inst={inst}
          settings={settings}
          module="D"
          lookAhead={opts.lookAhead}
          preReadSec={opts.preRead}
          clickDuring={opts.clickDuring}
          sing={opts.sing}
          onDone={() => {
            setTimeout(reload, 300); // a gravação da tentativa é assíncrona
            if (rq.active) {
              rq.advance();
              setRun(null);
            } else playNext();
          }}
          continueLabel={rq.active ? 'Próxima revisão' : 'Próxima obra'}
        />
      )}

      {!focus && !(rq.active && !run) && (
        <div className="rep-list">
          <div className="rep-tabs" role="tablist" aria-label="Obras por nível">
            {LEVELS.map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={(listLevel ?? level) === l}
                className={`rep-tab${(listLevel ?? level) === l ? ' is-on' : ''}${l === level ? ' is-current' : ''}`}
                onClick={() => {
                  setListLevel(l);
                  setShown(30);
                }}
              >
                Nível {l} <span className="muted small">({states.filter((x) => x.piece.level === l).length})</span>
              </button>
            ))}
            <input
              type="search"
              className="rep-search"
              placeholder="Buscar obra ou compositor"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(30);
              }}
              aria-label="Buscar obra ou compositor"
            />
          </div>
          {(() => {
            const l = listLevel ?? level;
            const q = query.trim().toLowerCase();
            const list = states.filter((x) => (q ? `${x.piece.title} ${x.piece.composer}`.toLowerCase().includes(q) : x.piece.level === l));
            return (
              <div className="rep-level">
                <h2>
                  {q ? `Busca: ${list.length} obras` : LEVEL_INFO[l].title} {!q && <span className="muted small">— {LEVEL_INFO[l].about}</span>}
                </h2>
                <ul>
                  {list.slice(0, shown).map((x) => (
                    <li key={x.piece.id} className={`rep-item is-${x.status}`}>
                      <div className="rep-text">
                        <strong>{x.piece.title}</strong>
                        <span className="muted small">
                          {q ? `Nível ${x.piece.level} · ` : ''}
                          {x.piece.composer} · {keyLabel(x.piece.fifths).split(' (')[0]} · {meterLabel(x.piece.meter)}
                          {isGuitarOriginal(x.piece) ? ' · 🎸 original para violão' : x.piece.semitones && x.piece.semitones % 12 !== 0 ? ' · transposta para o violão' : ''}
                          {x.piece.about ? ` · ${x.piece.about}` : ''}
                        </span>
                        {x.piece.source?.startsWith('Mutopia') && <span className="muted small rep-credit">{x.piece.source}</span>}
                      </div>
                      <span className={`rep-status is-${x.status}`}>{whenLabel(x, now)}</span>
                      <button type="button" className="btn-ghost" onClick={() => play(x.piece, 'chosen')}>Tocar</button>
                    </li>
                  ))}
                </ul>
                {list.length > shown && (
                  <button type="button" className="btn-ghost rep-more" onClick={() => setShown((n) => n + 30)}>
                    Mostrar mais ({list.length - shown} restantes)
                  </button>
                )}
              </div>
            );
          })()}
          <p className="muted small">
            {all.length} obras: {PIECES.length} trechos famosos escritos à mão; {all.length - PIECES.length - guitarCount + 1} melodias baixadas do corpus aberto do music21 (corais de Bach;
            O'Neill's Music of Ireland; Ryan's Mammoth Collection, 1883), em domínio público, com as tonalidades difíceis transpostas para o violão; e{' '}
            {guitarCount - 1} obras originais de violão (Sor, Giuliani, Carcassi, Aguado, Carulli, Coste, Mertz, Tárrega e outros, todos mortos há mais de 70 anos) nas
            edições livres do <a href="https://www.mutopiaproject.org" target="_blank" rel="noreferrer">Mutopia Project</a>, na tonalidade original. Delas fica a
            melodia (a voz de cima; nos duos, o 1º violão), sem baixo e acompanhamento. As edições do Mutopia estão em domínio público ou sob licenças Creative
            Commons (CC BY / CC BY-SA), creditadas em cada obra; as melodias tiradas delas seguem a mesma licença.
          </p>
        </div>
      )}
    </section>
  );
}
