import { useEffect, useMemo, useRef, useState } from 'react';
import { useNextAction } from './nextAction';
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
  isRootAt,
  keyName,
  makeFieldQuestion,
  parseFieldKc,
  pickFieldStep,
  rootLocations,
  stepLabel,
  stepScore,
  voicingRoles,
  FIELD_PASS,
  type FieldAttempt,
  type FieldQuestion,
} from '../core/harmony/field';
import { soundingAt, type FretLocation, type Instrument } from '../core/instrument/instrument';
import { chordShortName, chordSymbol, chordTones, type Chord } from '../core/theory/chords';
import { alterSymbol, letterName, type Naming, type SpelledPitch } from '../core/theory/pitch';
import { db, localDay } from '../data/db';
import type { Settings } from '../data/settings';
import Fretboard, { type Mark } from './Fretboard';

/**
 * Exercício de campo harmônico: graus ↔ acordes, acorde em tablatura e a fundamental
 * no braço, tom a tom (Dó, Sol, Fá… primeiro com tríades, depois tétrades e menores).
 * O passo sobe sozinho com 8 acertos em 10 respostas daquele tom.
 */
const noteLabel = (p: SpelledPitch, naming: Naming) => `${letterName(p.letter, naming)}${alterSymbol(p.alter)}`;
const sym = (c: Chord, _naming?: Naming) => chordSymbol(c);
/** Cifra com o nome por extenso: "Bm (Si menor)". */
const symFull = (c: Chord, naming: Naming) => `${chordSymbol(c)} (${chordShortName(c, naming === 'english' ? 'english' : 'latin')})`;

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
    <div className="field-row" aria-label={`Campo harmônico de ${keyName(q.step.key, naming)}`}>
      {q.field.map((f) => (
        <span key={f.degree} className={`field-cell${show && f === q.target ? ' is-target' : ''}`}>
          <span className="field-degree">{f.label}</span>
          <strong>{sym(f.chord, naming)}</strong>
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
  };

  useEffect(() => {
    if (attempts && !q) nextQuestion(level);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts]);

  const voicing = useMemo(() => (q ? (q.voicing.length ? q.voicing : fieldVoicing(q.target.chord, inst, createRng(1))) : []), [q, inst]);
  const play = () => void playEvents(harmonic(voicing.map((l) => soundingAt(l, inst)).sort((a, b) => a - b)), settings.aRef);

  const goNextRef = useRef<() => void>(() => undefined);
  useNextAction(choice !== null || clicked !== null ? () => goNextRef.current() : null);
  if (!attempts || !q) return <p className="muted">Preparando o campo harmônico…</p>;

  const step = q.step;
  const key = keyName(step.key, naming);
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

  let prompt: React.ReactNode;
  if (q.type === 'degree>chord')
    prompt = <>Em <strong>{key}</strong>, qual acorde é o grau <strong>{roman}</strong>?</>;
  else if (q.type === 'chord>degree')
    prompt = <>Em <strong>{key}</strong>, o acorde <strong>{symFull(target, naming)}</strong> é qual grau?</>;
  else if (q.type === 'tab>chord')
    prompt = <>Esta tablatura é um acorde do campo de <strong>{key}</strong>. Qual?</>;
  else prompt = <>Em <strong>{key}</strong>, toque no braço a <strong>fundamental</strong> do grau <strong>{roman}</strong>.</>;

  const marks: Mark[] =
    q.type === 'find-root' && answered
      ? [
          ...rootLocations(target, inst, Math.min(12, inst.frets))
            .filter((l) => !(clicked && l.string === clicked.string && l.fret === clicked.fret))
            .map((loc) => ({ loc, kind: 'valid' as const, label: noteLabel(target.root, naming) })),
          ...(clicked ? [{ loc: clicked, kind: right ? ('correct' as const) : ('wrong' as const) }] : []),
        ]
      : [];

  return (
    <div className="train-stage field-stage">
      <div
        className="field-status muted small"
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

      {q.type === 'tab>chord' && (
        <div className="field-tab">
          <MiniTab voicing={q.voicing} inst={inst} />
          <button type="button" className="btn-ghost" onClick={play}>🔊 Ouvir</button>
        </div>
      )}

      {q.type === 'find-root' && (
        <Fretboard inst={inst} settings={settings} window={null} marks={marks} onCellClick={answered ? undefined : (loc) => answer(null, loc)} disabled={answered} />
      )}

      {(q.type === 'degree>chord' || q.type === 'tab>chord') && (
        <div className="actions answer-row">
          {q.options.map((c) => {
            const s = chordSymbol(c);
            const cls = answered ? (s === chordSymbol(target) ? 'is-right' : choice === s ? 'is-wrong' : '') : '';
            return (
              <button key={s} type="button" className={cls} disabled={answered} onClick={() => answer(s, null)}>
                <span className="chord-opt">
                  <strong>{sym(c)}</strong>
                  <span className="chord-opt-name">{chordShortName(c, naming === 'english' ? 'english' : 'latin')}</span>
                </span>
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

      {!answered && (
        <div className="actions field-tools">
          <button type="button" className="btn-ghost small" aria-expanded={hint} onClick={() => setHint((h) => !h)}>
            {hint ? 'Esconder o campo' : `Ver o campo de ${key} (dica)`}
          </button>
        </div>
      )}
      {!answered && hint && (
        <>
          <FieldRow q={q} naming={naming} show={false} />
          <p className="muted small field-hint">Com a dica aberta, a resposta não conta para passar de tom.</p>
        </>
      )}

      {answered && (
        <div className={`feedback ${right ? 'is-ok' : 'is-bad'}`}>
          <p className="feedback-title">
            <span className="feedback-result">{right ? '✔ Certo' : '✖ Não foi'}</span>
            <button type="button" className="btn-primary" onClick={goNext}>
              {onNext ? 'Próxima revisão' : last ? 'Concluir' : 'Próxima'}
            </button>
            <span />
          </p>
          <p className="field-explain">
            Em {key}, o grau <strong>{q.target.label}</strong> é <strong>{symFull(target, naming)}</strong> — função de{' '}
            {FUNCTION_LABEL[FUNCTION_OF[step.key.mode][q.target.degree]!]}.
            {q.type === 'find-root' && <> A fundamental é <strong>{noteLabel(target.root, naming)}</strong>; no braço estão marcadas as casas dela até a 12ª.</>}
          </p>
          {q.type !== 'tab>chord' && (
            <p className="small field-tones">
              Notas do acorde: {chordTones(target).map((t) => `${noteLabel(t.pitch, naming)} (${t.role === '1' ? 'F' : t.role})`).join(' · ')}
            </p>
          )}
          {q.type === 'tab>chord' && (
            <ul className="field-notes small">
              {voicingRoles(q.voicing, target, inst)
                .sort((a, b) => b.loc.string - a.loc.string)
                .map(({ loc, role, pitch }) => (
                  <li key={loc.string}>
                    {loc.string}ª corda, {loc.fret === 0 ? 'solta' : `casa ${loc.fret}`} → {pitch ? noteLabel(pitch, naming) : '?'}{' '}
                    <span className="muted">({role === '1' ? 'fundamental' : role === '×' ? 'fora do acorde' : `${role}ª`})</span>
                  </li>
                ))}
            </ul>
          )}
          <FieldRow q={q} naming={naming} show />
          <button type="button" className="btn-ghost small" onClick={play}>🔊 Ouvir o acorde</button>
        </div>
      )}

      {units === undefined && !forced && (
        <div className="field-level">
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
