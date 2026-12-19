import { useCallback, useMemo, useRef, useState } from 'react';
import HelpText from './HelpText';
import { validLocations } from '../core/exercise/constraints';
import { buildFretQuestion, generateFretQuestion } from '../core/exercise/fretQuestion';
import { baseConstraints, buildQuestion, candidatePool, generateNoteQuestion, type NoteQuestionConfig } from '../core/exercise/noteQuestion';
import { nearestLocation, SCALE_ORDER_LABEL, scaleCycle, scalePool, scaleSpelling, type ScaleOrder } from '../core/exercise/scaleNotes';
import type { FretLocation } from '../core/instrument/instrument';
import { SCALES } from '../core/theory/tools';
import { createRng, randomSeed } from '../core/exercise/rng';
import { makeGuitar } from '../core/instrument/instrument';
import { fixedPosition, fretWindow, OPEN_POSITION, positionLabel, roman, WHOLE_NECK, type PositionSpec } from '../core/instrument/position';
import { keyLabel } from '../core/theory/keySignature';
import { letterName, alterSymbol, spelledToMidi, writtenMidiOf, writtenToSounding, type SpelledPitch } from '../core/theory/pitch';
import type { Settings } from '../data/settings';
import Fretboard from './Fretboard';
import TrainingSession, { type SessionQuestion } from './TrainingSession';

/**
 * Módulos A e B — reconhecimento configurável nos dois sentidos (§6.1, §6.2).
 * O agendamento espaçado (FSRS) entra na Fase 2; aqui a escolha é aleatória.
 */
type PositionChoice = 'whole' | 'open' | `p${number}`;
type DirectionChoice = 'staff>fretboard' | 'fretboard>staff' | 'mixed';

interface UiConfig {
  direction: DirectionChoice;
  position: PositionChoice;
  stretch1: boolean;
  stretch4: boolean;
  allowOpen: boolean;
  strings: number[];
  accidentals: NoteQuestionConfig['accidentals'];
  fifths: number;
  answerMode: NoteQuestionConfig['answerMode'];
  length: number; // 0 = sem fim; -1 = uma volta da escala
  /** '' = notas avulsas; senão, o id de uma escala de Ferramentas → Escalas. */
  scale: string;
  scaleTonic: number;
  scaleOrder: ScaleOrder;
}

const DEFAULT_UI: UiConfig = {
  direction: 'staff>fretboard',
  position: 'open',
  stretch1: false,
  stretch4: false,
  allowOpen: false,
  strings: [1, 2, 3, 4, 5, 6],
  accidentals: 'diatonic',
  fifths: 0,
  answerMode: 'any',
  length: 20,
  scale: '',
  scaleTonic: 0,
  scaleOrder: 'updown',
};

const DIRECTION_LABEL: Record<DirectionChoice, string> = {
  'staff>fretboard': 'Pauta → braço',
  'fretboard>staff': 'Braço → pauta',
  mixed: 'Misto (os dois sentidos intercalados)',
};

function toPositionSpec(c: UiConfig): PositionSpec {
  if (c.position === 'whole') return WHOLE_NECK;
  if (c.position === 'open') return OPEN_POSITION;
  return fixedPosition(Number(c.position.slice(1)), { stretch1: c.stretch1, stretch4: c.stretch4, allowOpen: c.allowOpen });
}

export default function PracticePage({ settings }: { settings: Settings }) {
  const inst = useMemo(() => makeGuitar({ frets: settings.frets }), [settings.frets]);
  const [ui, setUi] = useState<UiConfig>(DEFAULT_UI);
  const [runKey, setRunKey] = useState<number | null>(null);
  const scale = SCALES.find((s) => s.id === ui.scale) ?? null;
  /** Último local usado numa escala (o próximo fica perto, como na mão). */
  const lastLoc = useRef<FretLocation | null>(null);

  const cfg: NoteQuestionConfig = useMemo(
    () => ({
      // escala: sem armadura, cada alteração aparece desenhada junto da nota
      fifths: scale ? 0 : ui.fifths,
      accidentals: scale ? 'chromatic' : ui.accidentals,
      strings: ui.strings,
      position: toPositionSpec(ui),
      minFret: 0,
      maxFret: inst.frets,
      // E3 escrito (corda 6 solta) até a casa mais aguda da corda 1, escrita.
      minWritten: 52,
      maxWritten: 76 + inst.frets,
      answerMode: ui.direction === 'staff>fretboard' ? ui.answerMode : 'any',
    }),
    [ui, inst.frets, scale],
  );
  const sPool = useMemo<SpelledPitch[] | null>(() => (scale ? scalePool(cfg, inst, ui.scaleTonic, scale) : null), [cfg, inst, ui.scaleTonic, scale]);
  const cycle = useMemo(() => (sPool ? scaleCycle(sPool, ui.scaleOrder) : []), [sPool, ui.scaleOrder]);
  const poolSize = useMemo(() => (sPool ? sPool.length : candidatePool(cfg, inst).length), [sPool, cfg, inst]);
  const total = ui.length === -1 ? (scale ? (ui.scaleOrder === 'random' ? poolSize : cycle.length) : 20) : ui.length;
  const win = useMemo(() => (cfg.position.kind === 'whole' ? null : fretWindow(cfg.position, inst.frets)), [cfg.position, inst.frets]);

  const nextQuestion = useCallback(
    (prev: SessionQuestion | null, index: number): SessionQuestion | null => {
      if (total > 0 && index >= total) return null;
      const seed = randomSeed();
      const dir = ui.direction === 'mixed' ? (createRng(seed).next() < 0.5 ? 'staff>fretboard' : 'fretboard>staff') : ui.direction;
      if (sPool) {
        if (index === 0) lastLoc.current = null;
        let p: SpelledPitch;
        if (ui.scaleOrder === 'random') {
          const rng = createRng(seed);
          p = rng.pick(sPool);
          for (let i = 0; i < 8 && prev && sPool.length > 1 && spelledToMidi(p) === spelledToMidi(prev.written); i++) p = rng.pick(sPool);
        } else p = cycle[index % cycle.length]!;
        const locs = validLocations(writtenToSounding(writtenMidiOf(p), inst.transposition), inst, baseConstraints(cfg));
        const loc = nearestLocation(locs, ui.scaleOrder === 'random' ? null : lastLoc.current);
        lastLoc.current = loc;
        return dir === 'staff>fretboard'
          ? buildQuestion(p, cfg, inst, seed, cfg.answerMode === 'string' ? loc.string : undefined)
          : buildFretQuestion(p, loc, cfg.fifths, inst, seed);
      }
      // Intercalação: nunca a mesma altura duas vezes seguidas, em qualquer sentido.
      for (let attempt = 0; attempt < 10; attempt++) {
        const s = seed + attempt;
        const q: SessionQuestion = dir === 'staff>fretboard' ? generateNoteQuestion(cfg, inst, s, prev?.kcId) : generateFretQuestion(cfg, inst, s, prev?.kcId);
        if (!prev || poolSize < 2 || spelledToMidi(q.written) !== spelledToMidi(prev.written)) return q;
      }
      return dir === 'staff>fretboard' ? generateNoteQuestion(cfg, inst, seed) : generateFretQuestion(cfg, inst, seed);
    },
    [cfg, inst, ui.direction, total, poolSize, sPool, cycle, ui.scaleOrder],
  );

  const toggleString = (s: number) =>
    setUi((u) => {
      const has = u.strings.includes(s);
      const strings = has ? u.strings.filter((x) => x !== s) : [...u.strings, s].sort();
      return { ...u, strings: strings.length ? strings : u.strings };
    });

  const nameOf = (x: { letter: SpelledPitch['letter']; alter: SpelledPitch['alter'] }) => letterName(x.letter, settings.naming) + (x.alter ? alterSymbol(x.alter) : '');
  const tonicName = scale ? nameOf(scaleSpelling(ui.scaleTonic, scale)[0]!) : '';
  const tonicOptions = Array.from({ length: 12 }, (_, pc) => ({ pc, name: nameOf(scaleSpelling(pc, scale ?? SCALES[0]!)[0]!) }));

  if (runKey !== null) {
    return (
      <TrainingSession
        key={runKey}
        inst={inst}
        settings={settings}
        fifths={cfg.fifths}
        window={win}
        module="A"
        title={
          <>
            <strong>{DIRECTION_LABEL[ui.direction].split(' (')[0]}</strong> · {positionLabel(cfg.position)} · {scale ? `${tonicName} ${scale.name.toLowerCase()}` : keyLabel(cfg.fifths).split(' (')[0]}
          </>
        }
        total={total}
        nextQuestion={nextQuestion}
        sessionConfig={{ ...cfg, direction: ui.direction, ...(scale ? { scale: scale.id, scaleTonic: ui.scaleTonic, scaleOrder: ui.scaleOrder } : {}) }}
        onExit={() => setRunKey(null)}
      />
    );
  }

  return (
    <section className="page">
      <header className="page-head">
        <h1>Reconhecimento de notas</h1>
        <HelpText>Módulos A e B — da pauta para o braço e do braço para a pauta, com notas avulsas ou com as notas de uma escala.</HelpText>
      </header>

      <div className="config-grid">
        <fieldset>
          <legend>Sentido</legend>
          <select value={ui.direction} onChange={(e) => setUi({ ...ui, direction: e.target.value as DirectionChoice })} aria-label="Sentido">
            {(Object.keys(DIRECTION_LABEL) as DirectionChoice[]).map((d) => (
              <option key={d} value={d}>
                {DIRECTION_LABEL[d]}
              </option>
            ))}
          </select>
          <select
            value={ui.answerMode}
            disabled={ui.direction !== 'staff>fretboard'}
            onChange={(e) => setUi({ ...ui, answerMode: e.target.value as UiConfig['answerMode'] })}
            aria-label="Modo de resposta"
          >
            <option value="any">Qualquer local válido na região</option>
            <option value="string">Na corda indicada</option>
            <option value="all">Todos os locais da região</option>
          </select>
        </fieldset>

        <fieldset>
          <legend>Região do braço</legend>
          <select value={ui.position} onChange={(e) => setUi({ ...ui, position: e.target.value as PositionChoice })} aria-label="Posição">
            <option value="open">Posição aberta (casas 0–4)</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((p) => (
              <option key={p} value={`p${p}`}>
                {roman(p)} posição (casas {p}–{p + 3})
              </option>
            ))}
            <option value="whole">Braço inteiro</option>
          </select>
          {ui.position.startsWith('p') && (
            <div className="checks">
              <label><input type="checkbox" checked={ui.stretch1} onChange={(e) => setUi({ ...ui, stretch1: e.target.checked })} /> Abertura do dedo 1</label>
              <label><input type="checkbox" checked={ui.stretch4} onChange={(e) => setUi({ ...ui, stretch4: e.target.checked })} /> Abertura do dedo 4</label>
              <label><input type="checkbox" checked={ui.allowOpen} onChange={(e) => setUi({ ...ui, allowOpen: e.target.checked })} /> Cordas soltas</label>
            </div>
          )}
        </fieldset>

        <fieldset>
          <legend>Cordas</legend>
          <div className="chips">
            {[1, 2, 3, 4, 5, 6].map((s) => (
              <button key={s} type="button" className={`chip${ui.strings.includes(s) ? ' is-on' : ''}`} aria-pressed={ui.strings.includes(s)} onClick={() => toggleString(s)}>
                {s}
              </button>
            ))}
          </div>
          <select value={ui.length} onChange={(e) => setUi({ ...ui, length: Number(e.target.value) })} aria-label="Número de questões">
            {scale && <option value={-1}>Uma volta ({total} nota{total === 1 ? '' : 's'})</option>}
            {[10, 20, 30, 50].map((n) => (
              <option key={n} value={n}>{n} questões</option>
            ))}
            <option value={0}>Sem fim</option>
          </select>
        </fieldset>

        <fieldset>
          <legend>Escala</legend>
          <select value={ui.scale} onChange={(e) => setUi({ ...ui, scale: e.target.value, length: e.target.value ? -1 : ui.length === -1 ? 20 : ui.length })} aria-label="Escala">
            <option value="">Notas avulsas (sem escala)</option>
            {SCALES.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          {scale && (
            <>
              <select value={ui.scaleTonic} onChange={(e) => setUi({ ...ui, scaleTonic: Number(e.target.value) })} aria-label="Tônica da escala">
                {tonicOptions.map((t) => (
                  <option key={t.pc} value={t.pc}>Tônica: {t.name}</option>
                ))}
              </select>
              <select value={ui.scaleOrder} onChange={(e) => setUi({ ...ui, scaleOrder: e.target.value as ScaleOrder })} aria-label="Ordem das notas">
                {(Object.keys(SCALE_ORDER_LABEL) as ScaleOrder[]).map((o) => (
                  <option key={o} value={o}>{SCALE_ORDER_LABEL[o]}</option>
                ))}
              </select>
            </>
          )}
        </fieldset>

        {!scale && (
        <fieldset>
          <legend>Notas e armadura</legend>
          <select value={ui.accidentals} onChange={(e) => setUi({ ...ui, accidentals: e.target.value as UiConfig['accidentals'] })} aria-label="Acidentes">
            <option value="diatonic">Só notas da tonalidade</option>
            <option value="chromatic">Com acidentes ocorrentes</option>
          </select>
          <select value={ui.fifths} onChange={(e) => setUi({ ...ui, fifths: Number(e.target.value) })} aria-label="Armadura">
            {Array.from({ length: 15 }, (_, i) => i - 7).map((f) => (
              <option key={f} value={f}>
                {keyLabel(f)}
              </option>
            ))}
          </select>
        </fieldset>
        )}
      </div>

      <div className="preview">
        <p className="muted">
          {positionLabel(cfg.position)} · cordas {ui.strings.join(', ')} · <strong>{poolSize}</strong> nota{poolSize === 1 ? '' : 's'} possíve{poolSize === 1 ? 'l' : 'is'}
        </p>
        {scale && sPool && sPool.length > 0 && (
          <p className="muted small">
            {tonicName} {scale.name.toLowerCase()}: {scaleSpelling(ui.scaleTonic, scale).map(nameOf).join(' – ')}
          </p>
        )}
        <Fretboard inst={inst} settings={{ ...settings, showNoteNames: true }} window={win} />
      </div>

      <div className="actions">
        <button type="button" className="btn-primary" disabled={poolSize === 0} onClick={() => setRunKey(Date.now())}>
          Começar
        </button>
        {poolSize === 0 && <span className="warn">Nenhuma nota disponível com essas opções.</span>}
      </div>
    </section>
  );
}
