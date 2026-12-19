import { useEffect, useRef, useState } from 'react';
import { playEvents, stopPlayback } from '../audio/player';
import { randomSeed } from '../core/exercise/rng';
import { kindInfo, makeQuizQuestion, pickKind, playableKinds, QUIZ_KINDS, type QuizKind, type QuizOption, type QuizQuestion } from '../core/quiz/quiz';
import { db, localDay } from '../data/db';
import type { Settings } from '../data/settings';
import { useNextAction } from './nextAction';
import { FigureGlyph, MelodyGlyph, RhythmGlyph } from './QuizScore';

/**
 * Perguntas rápidas de teoria e de ouvido, numa tela limpa: enunciado grande,
 * opções, e embaixo "Verificar" (vira "Continuar") e o botão de ouvir de novo.
 * Com o som desligado, as perguntas de ouvido são puladas.
 */
const STORE = 'claves.quiz.kinds';
const ALL: QuizKind[] = QUIZ_KINDS.map((k) => k.id);
const PER_ROUND = 10;

function loadKinds(): QuizKind[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? 'null') as unknown;
    if (Array.isArray(v)) return v.filter((k): k is QuizKind => ALL.includes(k as QuizKind));
  } catch {
    /* sem escolha salva */
  }
  return [...ALL];
}

function logQuiz(q: QuizQuestion, correct: boolean, choice: number, rtMs: number) {
  const now = Date.now();
  const ear = kindInfo(q.kind).sound;
  db.attempts
    .add({
      ts: now,
      day: localDay(now),
      module: 'H',
      kcId: q.kc,
      direction: ear ? 'ear' : 'chord',
      seed: 0,
      correct,
      score: correct ? 1 : 0,
      errorCode: null,
      rtMs,
      inputMethod: 'mouse',
      answer: { choice: String(choice) },
      written: '',
      sessionId: 'quiz',
    })
    .catch(() => undefined);
}

export default function QuizPage({ settings }: { settings: Settings }) {
  const [kinds, setKinds] = useState<QuizKind[]>(loadKinds);
  const [running, setRunning] = useState(false);
  const [round, setRound] = useState(0);
  useEffect(() => localStorage.setItem(STORE, JSON.stringify(kinds)), [kinds]);

  if (running) {
    return <QuizRun key={round} settings={settings} kinds={kinds} count={PER_ROUND} onExit={() => setRunning(false)} onAgain={() => setRound((r) => r + 1)} />;
  }

  const playable = playableKinds(kinds, settings.soundOn);
  const toggle = (k: QuizKind) => setKinds((ks) => (ks.includes(k) ? ks.filter((x) => x !== k) : [...ks, k]));
  const group = (title: string, sound: boolean) => (
    <section className="quiz-group">
      <h2>{title}</h2>
      {QUIZ_KINDS.filter((k) => k.sound === sound).map((k) => {
        const off = sound && !settings.soundOn;
        return (
          <label key={k.id} className={`quiz-kind${off ? ' is-off' : ''}`}>
            <span className="quiz-kind-icon" aria-hidden>{sound ? '♪' : '❏'}</span>
            <span className="quiz-kind-text">
              <strong>{k.title}</strong>
              <span className="muted">{off ? 'pulado com o som desligado' : k.about}</span>
            </span>
            <input type="checkbox" className="switch" checked={kinds.includes(k.id)} onChange={() => toggle(k.id)} />
          </label>
        );
      })}
    </section>
  );

  return (
    <section className="page quiz-pick">
      {group('Teoria', false)}
      {group('Ouvido', true)}
      <div className="quiz-foot">
        <span className="muted">{playable.length} {playable.length === 1 ? 'tipo' : 'tipos'}</span>
        <button type="button" className="quiz-go" disabled={playable.length === 0} onClick={() => { setRound((r) => r + 1); setRunning(true); }}>
          Iniciar
        </button>
      </div>
    </section>
  );
}

function OptionView({ o }: { o: QuizOption }) {
  if ('text' in o) return <span>{o.text}</span>;
  if ('rhythm' in o) return <RhythmGlyph events={o.rhythm} meter={o.meter} />;
  return <MelodyGlyph melody={o.melody} fifths={o.fifths} />;
}

/**
 * Uma rodada de `count` perguntas. Na Sessão de hoje, `onDone` encerra a etapa;
 * na tela livre, `onExit` volta à escolha de tipos e `onAgain` começa outra rodada.
 */
export function QuizRun({
  settings,
  kinds,
  count,
  onDone,
  onExit,
  onAgain,
}: {
  settings: Settings;
  kinds: readonly QuizKind[];
  count: number;
  onDone?: () => void;
  onExit?: () => void;
  onAgain?: () => void;
}) {
  const avail = playableKinds(kinds, settings.soundOn);
  const fresh = (prev: QuizKind | null): QuizQuestion | null => {
    const k = pickKind(avail, prev, randomSeed());
    return k ? makeQuizQuestion(k, randomSeed(), settings.naming) : null;
  };
  const [q, setQ] = useState<QuizQuestion | null>(() => fresh(null));
  const [sel, setSel] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [done, setDone] = useState(0);
  const [qn, setQn] = useState(0);
  const [right, setRight] = useState(0);
  const shownAt = useRef(performance.now());
  const finished = done >= count && !checked;

  // desligou o som no meio de uma pergunta de ouvido: troca por uma de teoria
  useEffect(() => {
    if (q && !checked && kindInfo(q.kind).sound && !settings.soundOn) {
      stopPlayback();
      setQ(fresh(q.kind));
      setSel(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.soundOn]);

  // toca sozinho ao mostrar a pergunta de ouvido
  useEffect(() => {
    shownAt.current = performance.now();
    if (q?.sound && settings.soundOn) void playEvents(q.sound, settings.aRef);
    return () => stopPlayback();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const listen = () => {
    if (q?.sound) void playEvents(q.sound, settings.aRef);
  };
  const verify = () => {
    if (!q || sel === null || checked) return;
    const ok = sel === q.answer;
    setChecked(true);
    setDone((d) => d + 1);
    if (ok) setRight((r) => r + 1);
    logQuiz(q, ok, sel, Math.round(performance.now() - shownAt.current));
  };
  const next = () => {
    setChecked(false);
    setSel(null);
    setQn((n) => n + 1);
    if (done < count) setQ(fresh(q?.kind ?? null));
  };
  useNextAction(checked ? next : finished && onDone ? onDone : null, 'Continuar');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.repeat) return;
      if (checked) next();
      else verify();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!q) {
    return (
      <div className="quiz">
        <p className="muted quiz-empty">Ligue o som para fazer as perguntas de ouvido, ou escolha também as de teoria.</p>
        {(onDone ?? onExit) && (
          <div className="quiz-foot">
            <button type="button" className="quiz-go" onClick={onDone ?? onExit}>Continuar</button>
          </div>
        )}
      </div>
    );
  }

  if (finished) {
    return (
      <div className="quiz quiz-end">
        <p className="quiz-score">
          <strong>{right}</strong> de {count}
        </p>
        <p className="muted">{right === count ? 'Tudo certo!' : right >= count * 0.7 ? 'Muito bem.' : 'Vale repetir.'}</p>
        <div className="quiz-foot">
          {onDone ? (
            <button type="button" className="quiz-go is-ready" onClick={onDone}>Continuar</button>
          ) : (
            <>
              <button type="button" className="quiz-go" onClick={onExit}>Sair</button>
              <button type="button" className="quiz-go is-ready" onClick={onAgain}>De novo</button>
            </>
          )}
        </div>
      </div>
    );
  }

  const state = (i: number) => (checked ? (i === q.answer ? ' is-right' : i === sel ? ' is-wrong' : '') : i === sel ? ' is-sel' : '');
  return (
    <div className="quiz">
      <div className="quiz-top">
        {onExit && (
          <button type="button" className="quiz-close" aria-label="Encerrar" onClick={onExit}>
            ✕
          </button>
        )}
        <div className="quiz-progress" role="progressbar" aria-valuemin={0} aria-valuemax={count} aria-valuenow={done}>
          <span style={{ width: `${(done / count) * 100}%` }} />
        </div>
      </div>
      <h2 className="quiz-prompt">{q.prompt}</h2>
      {q.figure && <FigureGlyph event={q.figure} label="Figura" />}
      <div key={qn} className={`quiz-opts is-${q.layout}`} role="radiogroup" aria-label="Opções">
        {q.options.map((o, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={sel === i}
            className={`quiz-opt${state(i)}`}
            disabled={checked}
            onClick={() => setSel(i)}
          >
            <OptionView o={o} />
          </button>
        ))}
      </div>
      <div className="quiz-foot">
        <button type="button" className={`quiz-go${sel !== null ? ' is-ready' : ''}`} disabled={sel === null} onClick={checked ? next : verify}>
          {checked ? 'Continuar' : 'Verificar'}
        </button>
        {q.sound && (
          <button type="button" className="quiz-listen" aria-label="Ouvir de novo" title="Ouvir de novo" onClick={listen}>
            🔊
          </button>
        )}
      </div>
    </div>
  );
}
