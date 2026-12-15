import { useMemo, useState } from 'react';
import type { Instrument } from '../core/instrument/instrument';
import { meterLabel } from '../core/rhythm/rhythm';
import { isGuitarPart, midiPartToScore, type MidiFile } from '../core/score/midi';
import { newScoreId, scoreNoteCount, type ScoreDef, type ScoreSource } from '../core/score/score';
import { keyLabel } from '../core/theory/keySignature';
import type { Settings } from '../data/settings';
import MelodyStaff from './MelodyStaff';
import { playMelody, usePreview } from './scorePreview';

/** Parte mais provável de ser o violão/guitarra (a com mais notas). */
export function defaultPartId(f: MidiFile): string | null {
  const playable = f.parts.filter((p) => !p.drums);
  const guitar = playable.filter(isGuitarPart).sort((a, b) => b.notes.length - a.notes.length)[0];
  return (guitar ?? playable[0])?.id ?? null;
}

/**
 * Escolher a faixa (instrumento), dar o título, ver partitura + tablatura (com os
 * acordes) e salvar. Usado pela transcrição de áudio e pelos arquivos Guitar Pro/MIDI.
 */
export default function PartsReview({
  file,
  bpm,
  source,
  initialTitle,
  inst,
  settings,
  onSave,
}: {
  file: MidiFile;
  bpm: number | null;
  source: ScoreSource;
  initialTitle: string;
  inst: Instrument;
  settings: Settings;
  onSave: (s: ScoreDef) => void;
}) {
  const [partId, setPartId] = useState<string | null>(() => defaultPartId(file));
  const [title, setTitle] = useState(initialTitle);
  const part = file.parts.find((p) => p.id === partId) ?? null;

  const built = useMemo(() => {
    if (!part) return { draft: null as ScoreDef | null, error: null as string | null };
    try {
      const s = midiPartToScore(file, part, inst, title);
      return { draft: { id: 'rascunho', title: s.title, fifths: s.fifths, meter: s.meter, measures: s.measures, source, createdAt: Date.now(), warnings: s.warnings } as ScoreDef, error: null };
    } catch (e) {
      return { draft: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [file, part, inst, title, source]);
  const { melody, error: buildError } = usePreview(built.draft, inst);

  return (
    <>
      <div className="config-grid">
        <fieldset>
          <legend>Instrumento (faixa)</legend>
          <select value={partId ?? ''} onChange={(e) => setPartId(e.target.value)} aria-label="Faixa">
            {file.parts
              .filter((p) => !p.drums)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.notes.length} notas
                </option>
              ))}
          </select>
        </fieldset>
        <fieldset>
          <legend>Música</legend>
          <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título" />
          {built.draft && (
            <span className="small muted">
              {meterLabel(built.draft.meter)} · {keyLabel(built.draft.fifths)} · {built.draft.measures.length} compassos · {scoreNoteCount(built.draft)} notas
              {bpm ? ` · ≈ ${Math.round(bpm)} bpm` : ''}
            </span>
          )}
        </fieldset>
      </div>
      {built.draft?.warnings?.length ? (
        <ul className="small muted">
          {built.draft.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      ) : null}
      {(built.error || buildError) && <p className="warn">{built.error ?? buildError}</p>}
      {melody && <MelodyStaff melody={melody} showTab showChords label="Partitura e tablatura" />}
      <div className="actions">
        <button
          type="button"
          className="btn-primary"
          disabled={!melody || !built.draft}
          onClick={() => built.draft && onSave({ ...built.draft, id: newScoreId(), title: title.trim() || 'Sem título', createdAt: Date.now() })}
        >
          Salvar
        </button>
        <button type="button" disabled={!melody} onClick={() => melody && playMelody(melody, bpm ?? 80, settings.aRef)}>
          🔊 Ouvir
        </button>
      </div>
    </>
  );
}
