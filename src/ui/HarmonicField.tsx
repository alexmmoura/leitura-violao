import { useEffect, useMemo, useRef, useState } from 'react';
import { useEnterNext, useNextAction } from './nextAction';
import { harmonic, playEvents } from '../audio/player';
import { createRng, randomSeed } from '../core/exercise/rng';
import {
  DEGREE_ROMAN,
  FIELD_PATH,
  fieldKc,
  fieldLevel,
  fieldVoicing,
  FUNCTION_LABEL,
  FUNCTION_OF,
  isReading,
  isRootAt,
  keyFifths,
  degreeName,
  keyName,
  makeFieldQuestion,
  parseFieldKc,
  pickFieldStep,
  rootLocations,
  stepLabel,
  stepScore,
  voicingRoles,
  chordShapes,
  voicingId,
  writtenVoicing,
  FIELD_PASS,
  type FieldAttempt,
  type FieldQuestion,
} from '../core/harmony/field';
import { soundingAt, type FretLocation, type Instrument } from '../core/instrument/instrument';
import { chordSymbol, chordTones, type Chord } from '../core/theory/chords';
import { displayedAccidental } from '../core/theory/accidentals';
import { alterSymbol, letterName, type Naming, type SpelledPitch } from '../core/theory/pitch';
import { db, localDay } from '../data/db';
import type { Settings } from '../data/settings';
import { preferredSpelling } from '../core/theory/spelling';
import FieldHelp from './FieldHelp';
import ChordBox from './ChordBox';
import Result from './Result';
import Staff, { type StaffNote } from './Staff';
import Fretboard, { type Mark } from './Fretboard';

/**
 * Exercício de campo harmônico: graus ↔ acordes, acorde em tablatura e a fundamental
 * no braço, tom a tom (Dó, Sol, Fá… primeiro com tríades, depois tétrades e menores).
 * O passo sobe sozinho com 8 acertos em 10 respostas daquele tom.
 */
const noteLabel = (p: SpelledPitch, naming: Naming) => `${letterName(p.letter, naming)}${alterSymbol(p.alter)}`;
const sym = (c: Chord, _naming?: Naming) => chordSymbol(c);

function logField(kcId: string, correct: boolean, choice: string) {
  const now = Date.now();
  db.attempts
    .add({ ts: now, day: localDay(now), module: 'G', kcId, direction: 'chord', seed: 0, correct, score: correct ? 1 : 0, errorCode: null, rtMs: 0, inputMethod: 'mouse', answer: { choice }, written: '', sessionId: 'campo' })
    .catch(() => undefined);
}

async function loadFieldAttempts(): Promise<FieldAttempt[]> {
  try {
    const rows = await db.attempts.where('kcId').startsWith('campo:').toArray();
    return rows.sort((a, b) => a.ts - b.ts).map((r) => ({ kcId: r.kcId, correct: r.correct }));
  } catch {
    return [];
  }
}

/** Tablatura curta de um acorde (corda 1 em cima, como nas tabs). */
export function MiniTab({ voicing, inst }: { voicing: readonly FretLocation[]; inst: Instrument }) {
  const n = inst.strings.length;
  const names = ['e', 'B', 'G', 'D', 'A', 'E'];
  const gap = 18;
  const h = gap * (n - 1) + 24;
  return (
    <svg className="mini-tab" viewBox={`0 0 150 ${h}`} role="img" aria-label="Tablatura do acorde">
      {Array.from({ length: n }, (_, i) => {
        const s = i + 1;
        const y = 12 + i * gap;
        const loc = voicing.find((l) => l.string === s);
        return (
          <g key={s}>
            <text x="6" y={y + 4} className="mini-tab-name">{names[i] ?? s}</text>
            <line x1="22" x2="144" y1={y} y2={y} className="mini-tab-line" />
            {loc && (
              <>
                <rect x={74} y={y - 8} width={loc.fret >= 10 ? 24 : 16} height={16} className="mini-tab-bg" />
                <text x={loc.fret >= 10 ? 86 : 82} y={y + 5} textAnchor="middle" className="mini-tab-fret">{loc.fret}</text>
              </>
            )}
          </g>
        );
      })}
      <line x1="22" x2="22" y1="12" y2={12 + (n - 1) * gap} className="mini-tab-line" />
    </svg>
  );
}

function FieldRow({ q, naming, show }: { q: FieldQuestion; naming: Naming; show: boolean }) {
  return (
    <div className="field-row" aria-label={`Campo harmônico de ${keyName(q.step.key)}`}>
      {q.field.map((f) => (
        <span key={f.degree} className={`field-cell${show && f === q.target ? ' is-target' : ''}`}>
          <span className="field-degree">{f.label}</span>
          <strong>{sym(f.chord, naming)}</strong>
          {show && <span className="field-name">{degreeName(q.step.key.mode, f.degree)}</span>}
          <span className="field-fn">{FN_SHORT[FUNCTION_OF[q.step.key.mode][f.degree]!]}</span>
        </span>
      ))}
      <span className="field-legend muted">T = tônica · SD = subdominante · D = dominante</span>
    </div>
  );
}

const FN_SHORT = { T: 'T', S: 'SD', D: 'D' } as const;

interface Props {
  settings: Settings;
  inst: Instrument;
  /** Quantas perguntas (sessão de hoje). Sem isso, prática livre. */
  units?: number;
  onDone?: () => void;
  /** Revisão de um item "campo:…": todas as perguntas daquele tom. */
  force?: string;
  /** Na revisão: depois de responder, vai ao próximo item da fila. */
  onNext?: () => void;
}

export default function HarmonicField({ settings, inst, units, onDone, force, onNext }: Props) {
  const naming = settings.naming;
  const [attempts, setAttempts] = useState<FieldAttempt[] | null>(null);
  const [count, setCount] = useState(0);
  const [q, setQ] = useState<FieldQuestion | null>(null);
  const [choice, setChoice] = useState<string | null>(null);
  const [clicked, setClicked] = useState<FretLocation | null>(null);
  const [hint, setHint] = useState(false);
  const [help, setHelp] = useState(false);
  /** Outra forma do mesmo acorde, escolhida nas setas depois de responder. */
  const [shape, setShape] = useState<number | null>(null);
  const [manual, setManual] = useState<number | null>(null);

  useEffect(() => {
    void loadFieldAttempts().then(setAttempts);
  }, []);

  const auto = attempts ? fieldLevel(attempts) : 0;
  const forced = force ? parseFieldKc(force) : null;
  const level = manual ?? auto;

  const nextQuestion = (lv: number, avoid?: number) => {
    const rng = createRng(randomSeed());
    const step = forced ?? (manual !== null ? FIELD_PATH[lv]! : pickFieldStep(lv, rng));
    setQ(makeFieldQuestion(step, inst, rng, { avoid }));
    setChoice(null);
    setClicked(null);
    setHint(false);
    setHelp(false);
    setShape(null);
  };

  useEffect(() => {
    if (attempts && !q) nextQuestion(level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts]);

  const asked = useMemo(() => (q ? (q.voicing.length ? q.voicing : fieldVoicing(q.target.chord, inst, createRng(1))) : []), [q, inst]);
  const shapes = useMemo(() => (q && isReading(q.type) ? chordShapes(q.target.chord, inst, asked) : [asked]), [q, inst, asked]);
  const shapeAt = shape ?? shapes.findIndex((v) => voicingId(v) === voicingId(asked));
  // pauta, tablatura, desenho, som e notas mostram sempre a mesma forma
  const voicing = shapes[shapeAt] ?? asked;
  const written = useMemo<StaffNote[]>(() => {
    if (q?.type !== 'staff>chord') return [];
    const fifths = keyFifths(q.step.key);
    return writtenVoicing(voicing, q.target.chord, inst).map((pitch) => ({ pitch, accidental: displayedAccidental(pitch.letter, pitch.alter, fifths) }));
  }, [q, inst, voicing]);
  const play = (v: readonly FretLocation[] = voicing) => void playEvents(harmonic(v.map((l) => soundingAt(l, inst)).sort((a, b) => a - b)), settings.aRef);
  const turnShape = (by: number) => {
    const i = (shapeAt + by + shapes.length) % shapes.length;
    setShape(i);
    play(shapes[i]);
  };

  const goNextRef = useRef<() => void>(() => undefined);
  const advance = choice !== null || clicked !== null ? () => goNextRef.current() : null;
  useNextAction(advance);
  useEnterNext(advance);
  if (!attempts || !q) return <p className="muted">Preparando o campo harmônico…</p>;

  const step = q.step;
  const key = keyName(step.key);
  const answered = choice !== null || clicked !== null;
  const right =
    q.type === 'chord>degree'
      ? choice === String(q.target.degree)
      : q.type === 'find-root'
        ? !!clicked && isRootAt(clicked, q.target.chord, inst)
        : choice === chordSymbol(q.target.chord);

  const answer = (c: string | null, loc: FretLocation | null) => {
    if (answered) return;
    setChoice(c);
    setClicked(loc);
    const ok = q.type === 'chord>degree' ? c === String(q.target.degree) : q.type === 'find-root' ? !!loc && isRootAt(loc, q.target.chord, inst) : c === chordSymbol(q.target.chord);
    // com a dica aberta a resposta não conta para subir de passo
    if (!hint) {
      const kc = fieldKc(step);
      logField(kc, ok, c ?? (loc ? `${loc.string}:${loc.fret}` : ''));
      setAttempts((a) => [...(a ?? []), { kcId: kc, correct: ok }]);
    }
    play();
  };

  const last = units !== undefined && count + 1 >= units;
  const goNext = () => {
    if (onNext) return onNext();
    if (last) return onDone?.();
    setCount((n) => n + 1);
    nextQuestion(manual ?? (attempts ? fieldLevel(attempts) : 0), q.target.degree);
  };
  goNextRef.current = goNext;

  const roman = DEGREE_ROMAN[step.key.mode][q.target.degree]!;
  const score = stepScore(attempts, step);
  const target = q.target.chord;
  const fnLabel = FUNCTION_LABEL[FUNCTION_OF[step.key.mode][q.target.degree]!];

  let prompt: React.ReactNode;
  if (q.type === 'degree>chord')
    prompt = <>Tom de <strong>{key}</strong>: qual acorde é o grau <strong>{roman}</strong>?</>;
  else if (q.type === 'chord>degree')
    prompt = <>Tom de <strong>{key}</strong>: o acorde <strong>{sym(target)}</strong> é qual grau?</>;
  else if (isReading(q.type))
    prompt = <>Que acorde do campo de <strong>{key}</strong> é este?</>;
  else prompt = <>Tom de <strong>{key}</strong>: toque a <strong>fundamental</strong> do grau <strong>{roman}</strong>.</>;

  const marks: Mark[] =
    q.type === 'find-root' && answered
      ? [
          ...rootLocations(target, inst, Math.min(12, inst.frets))
            .filter((l) => !(clicked && l.string === clicked.string && l.fret === clicked.fret))
            .map((loc) => ({ loc, kind: 'valid' as const, label: noteLabel(target.root, naming) })),
          ...(clicked ? [{ loc: clicked, kind: right ? ('correct' as const) : ('wrong' as const), label: right ? noteLabel(target.root, naming) : noteLabel(preferredSpelling(soundingAt(clicked, inst)), naming) }] : []),
        ]
      : [];

  return (
    <div className="train-stage field-stage">
      <div
        className="field-status muted small extra"
        title={`Passo ${FIELD_PATH.indexOf(step) + 1} de ${FIELD_PATH.length}. ${FIELD_PASS} certas em 10 passam para o próximo tom.`}
      >
        {units !== undefined && <span>{count + 1}/{units} · </span>}
        <span>
          {stepLabel(step, naming)}
          {!forced && manual === null && score.total > 0 && FIELD_PATH.indexOf(step) === auto && (
            <> · {score.right}/{score.total} certas</>
          )}
        </span>
      </div>

      <p className="prompt field-prompt"><span>{prompt}</span></p>

      {isReading(q.type) && (
        <div className="field-tab">
          {q.type === 'tab>chord' ? <MiniTab voicing={voicing} inst={inst} /> : <Staff fifths={keyFifths(step.key)} notes={written} chord tall label="Acorde no pentagrama" />}
          <div className="field-side">
            <button type="button" className="btn-ghost" aria-label="Ouvir o acorde" title="Ouvir o acorde" onClick={() => play()}>🔊</button>
            {!answered && (
              <button type="button" className="btn-ghost" aria-label="Dica: desenho do acorde" title="Dica: desenho do acorde (a resposta não conta para passar de tom)" aria-pressed={hint} onClick={() => setHint((h) => !h)}>💡</button>
            )}
          </div>
          {(hint || answered) && (
            <div className="chord-shapes">
              <ChordBox voicing={voicing} inst={inst} />
              {answered && shapes.length > 1 && (
                <div className="chord-turn" role="group" aria-label="Outras formas do acorde">
                  <button type="button" className="btn-ghost" aria-label="Forma anterior" title="Forma anterior" onClick={() => turnShape(-1)}>‹</button>
                  <span aria-live="polite" aria-label={`Forma ${shapeAt + 1} de ${shapes.length}`}>{shapeAt + 1}/{shapes.length}</span>
                  <button type="button" className="btn-ghost" aria-label="Próxima forma" title="Próxima forma" onClick={() => turnShape(1)}>›</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {q.type === 'find-root' && (
        <Fretboard inst={inst} settings={settings} window={null} byRegister marks={marks} onCellClick={answered ? undefined : (loc) => answer(null, loc)} disabled={answered} />
      )}

      {(q.type === 'degree>chord' || isReading(q.type)) && (
        <div className="actions answer-row">
          {q.options.map((c) => {
            const s = chordSymbol(c);
            const cls = answered ? (s === chordSymbol(target) ? 'is-right' : choice === s ? 'is-wrong' : '') : '';
            return (
              <button key={s} type="button" className={cls} disabled={answered} onClick={() => answer(s, null)}>
                <strong>{sym(c)}</strong>
              </button>
            );
          })}
        </div>
      )}

      {q.type === 'chord>degree' && (
        <div className="actions answer-row field-degrees">
          {DEGREE_ROMAN[step.key.mode].map((r, i) => {
            const cls = answered ? (i === q.target.degree ? 'is-right' : choice === String(i) ? 'is-wrong' : '') : '';
            return (
              <button key={r} type="button" className={cls} disabled={answered} onClick={() => answer(String(i), null)}>
                {r}
              </button>
            );
          })}
        </div>
      )}

      {!answered && !isReading(q.type) && (
        <div className="actions field-tools extra">
          <button type="button" className="btn-ghost small" aria-expanded={hint} onClick={() => setHint((h) => !h)}>
            {hint ? 'Esconder o campo' : `Ver o campo de ${key} (dica)`}
          </button>
        </div>
      )}
      {!answered && hint && !isReading(q.type) && (
        <>
          <FieldRow q={q} naming={naming} show={false} />
          <p className="muted small field-hint">Com a dica aberta, a resposta não conta para passar de tom.</p>
        </>
      )}

      {answered && (
        <Result
          ok={right}
          answer={
            <>
              <strong>{q.target.label}</strong> = <strong>{sym(target)}</strong> · {degreeName(step.key.mode, q.target.degree)}
              {degreeName(step.key.mode, q.target.degree) !== fnLabel && ` (função de ${fnLabel})`}
            </>
          }
          actions={!isReading(q.type) && <button type="button" className="btn-ghost result-listen" aria-label="Ouvir o acorde" title="Ouvir o acorde" onClick={() => play()}>🔊</button>}
          onNext={goNext}
          nextLabel={!onNext && last ? 'Concluir' : 'Próxima'}
        >
          <p className="small field-tones">
            {isReading(q.type)
              ? voicingRoles(voicing, target, inst)
                  .sort((a, b) => b.loc.string - a.loc.string)
                  .map(({ loc, role, pitch }) => `${loc.string}ª: ${pitch ? noteLabel(pitch, naming) : '?'} (${role === '1' ? 'F' : role})`)
                  .join(' · ')
              : chordTones(target).map((t) => `${noteLabel(t.pitch, naming)} (${t.role === '1' ? 'F' : t.role})`).join(' · ')}
          </p>
          <FieldRow q={q} naming={naming} show />
          <button type="button" className="btn-ghost small help-toggle" aria-expanded={help} onClick={() => setHelp((h) => !h)}>
            {help ? 'Fechar explicação' : 'ⓘ O que significa?'}
          </button>
          {help && <FieldHelp q={q} strings={isReading(q.type)} neck={q.type === 'find-root'} />}
        </Result>
      )}

      {units === undefined && !forced && (
        <div className="field-level extra">
          <label className="small" htmlFor="field-step">Tom para praticar</label>
          <select
            id="field-step"
            value={manual ?? 'auto'}
            onChange={(e) => {
              const v = e.target.value === 'auto' ? null : Number(e.target.value);
              setManual(v);
              const rng = createRng(randomSeed());
              const st = v !== null ? FIELD_PATH[v]! : pickFieldStep(auto, rng);
              setQ(makeFieldQuestion(st, inst, rng));
              setChoice(null);
              setClicked(null);
              setHint(false);
              setHelp(false);
              setShape(null);
            }}
          >
            <option value="auto">Automático (agora: {stepLabel(FIELD_PATH[auto]!, naming)})</option>
            {FIELD_PATH.map((s, i) => (
              <option key={fieldKc(s)} value={i}>
                {i + 1}. {stepLabel(s, naming)}
              </option>
            ))}
          </select>
        </div>
      )}
    </div>
  );
}
