import { useEffect, useMemo, useRef, useState } from 'react';
import type { Instrument } from '../core/instrument/instrument';
import { isGuitarPart, midiPartToScore, parseMidi, type MidiFile } from '../core/score/midi';
import { newScoreId, scoreNoteCount, type ScoreDef } from '../core/score/score';
import { meterLabel } from '../core/rhythm/rhythm';
import { keyLabel } from '../core/theory/keySignature';
import type { Settings } from '../data/settings';
import {
  loadTranscriptionConfig,
  saveTranscriptionConfig,
  testTranscriptionService,
  transcribeAudio,
  type InstrumentChoice,
  type ModelSize,
  type TranscriptionConfig,
} from '../data/transcription';
import MelodyStaff from './MelodyStaff';
import { playMelody, usePreview } from './scorePreview';

/**
 * Transcrição de áudio: o arquivo vai para o serviço do usuário (MuScriptor no Modal),
 * volta um MIDI por instrumento e a parte escolhida vira partitura + tablatura.
 */
const MODEL_LABEL: Record<ModelSize, string> = {
  medium: 'Normal (recomendado)',
  small: 'Rápido (um pouco menos preciso)',
  large: 'Máximo (mais lento)',
};

const fmtTime = (s: number) => (s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`);

export default function AudioTranscribe({
  inst,
  settings,
  initialFile = null,
  onFileTaken,
  onSave,
  onCancel,
}: {
  inst: Instrument;
  settings: Settings;
  initialFile?: File | null;
  onFileTaken?: () => void;
  onSave: (s: ScoreDef) => void;
  onCancel: () => void;
}) {
  const [cfg, setCfg] = useState<TranscriptionConfig | null>(() => loadTranscriptionConfig());
  const [editCfg, setEditCfg] = useState(!cfg);
  const [file, setFile] = useState<File | null>(initialFile);
  const [model, setModel] = useState<ModelSize>('medium');
  const [instruments, setInstruments] = useState<InstrumentChoice>('todos');
  const [waiting, setWaiting] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ midi: MidiFile; bpm: number | null } | null>(null);
  const [partId, setPartId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const abort = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialFile) {
      setFile(initialFile);
      onFileTaken?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialFile]);
  useEffect(() => {
    if (file) setTitle(file.name.replace(/\.[^.]+$/, '') || 'Transcrição');
  }, [file]);
  useEffect(() => () => abort.current?.abort(), []);

  const run = async () => {
    if (!cfg || !file) return;
    setError(null);
    setResult(null);
    setWaiting(0);
    const ac = new AbortController();
    abort.current = ac;
    try {
      const r = await transcribeAudio(cfg, file, file.name, { model, instruments }, setWaiting, ac.signal);
      const midi = parseMidi(r.midi);
      const playable = midi.parts.filter((p) => !p.drums);
      if (!playable.length) throw new Error('Não encontrei notas para tocar nessa gravação.');
      const guitar = playable.filter(isGuitarPart).sort((a, b) => b.notes.length - a.notes.length)[0];
      setResult({ midi, bpm: r.bpm });
      setPartId((guitar ?? playable[0]!).id);
    } catch (e) {
      if (!ac.signal.aborted) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setWaiting(null);
      abort.current = null;
    }
  };

  const part = result?.midi.parts.find((p) => p.id === partId) ?? null;
  const built = useMemo(() => {
    if (!result || !part) return { draft: null as ScoreDef | null, error: null as string | null };
    try {
      const s = midiPartToScore(result.midi, part, inst, title);
      return { draft: { id: 'rascunho', title: s.title, fifths: s.fifths, meter: s.meter, measures: s.measures, source: 'audio', createdAt: Date.now(), warnings: s.warnings } as ScoreDef, error: null };
    } catch (e) {
      return { draft: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [result, part, inst, title]);
  const { melody, error: buildError } = usePreview(built.draft, inst);

  if (editCfg) return <ServiceConfig initial={cfg} onDone={(c) => { setCfg(c); setEditCfg(!c); }} onCancel={cfg ? () => setEditCfg(false) : onCancel} />;

  return (
    <div>
      <p>
        Mande uma gravação (mp3, m4a, wav, ogg… — do Telegram: <em>⋮ → Salvar</em> e escolha aqui, ou <em>Compartilhar → Claves</em> no celular). O
        serviço de transcrição devolve cada instrumento; escolha o violão/guitarra e salve.
      </p>
      <div className="config-grid">
        <fieldset>
          <legend>Áudio</legend>
          <div className="actions">
            <button type="button" onClick={() => fileRef.current?.click()} disabled={waiting !== null}>
              {file ? 'Trocar arquivo…' : 'Escolher arquivo…'}
            </button>
            <input ref={fileRef} type="file" accept="audio/*,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.flac" hidden onChange={(e) => { setFile(e.target.files?.[0] ?? null); setResult(null); }} />
          </div>
          <span className="small muted">{file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : 'Nenhum arquivo escolhido.'}</span>
        </fieldset>
        <fieldset>
          <legend>Opções</legend>
          <select value={instruments} onChange={(e) => setInstruments(e.target.value as InstrumentChoice)} aria-label="Instrumentos" disabled={waiting !== null}>
            <option value="todos">Todos os instrumentos (escolho depois)</option>
            <option value="violao">Só violão/guitarra (gravação de violão)</option>
          </select>
          <select value={model} onChange={(e) => setModel(e.target.value as ModelSize)} aria-label="Precisão" disabled={waiting !== null}>
            {(Object.keys(MODEL_LABEL) as ModelSize[]).map((m) => (
              <option key={m} value={m}>{MODEL_LABEL[m]}</option>
            ))}
          </select>
        </fieldset>
      </div>

      <div className="actions">
        {waiting === null ? (
          <button type="button" className="btn-primary" disabled={!file} onClick={() => void run()}>
            Transcrever
          </button>
        ) : (
          <>
            <span>⏳ Transcrevendo… {fmtTime(waiting)} {waiting > 40 && <span className="muted small">(a primeira do dia demora mais: o servidor está ligando)</span>}</span>
            <button type="button" className="btn-ghost" onClick={() => abort.current?.abort()}>Cancelar</button>
          </>
        )}
        <button type="button" className="btn-ghost" onClick={() => setEditCfg(true)} disabled={waiting !== null}>⚙ Serviço</button>
        <button type="button" className="btn-ghost" onClick={onCancel} disabled={waiting !== null}>Voltar</button>
      </div>
      {error && <p className="warn">{error}</p>}

      {result && (
        <>
          <div className="config-grid">
            <fieldset>
              <legend>Instrumento</legend>
              <select value={partId ?? ''} onChange={(e) => setPartId(e.target.value)} aria-label="Parte">
                {result.midi.parts.filter((p) => !p.drums).map((p) => (
                  <option key={p.id} value={p.id}>{p.name} · {p.notes.length} notas</option>
                ))}
              </select>
            </fieldset>
            <fieldset>
              <legend>Música</legend>
              <input value={title} onChange={(e) => setTitle(e.target.value)} aria-label="Título" />
              {built.draft && (
                <span className="small muted">
                  {meterLabel(built.draft.meter)} · {keyLabel(built.draft.fifths)} · {built.draft.measures.length} compassos · {scoreNoteCount(built.draft)} notas
                  {result.bpm ? ` · ≈ ${Math.round(result.bpm)} bpm` : ''}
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
          {melody && <MelodyStaff melody={melody} showTab label="Partitura e tablatura transcritas" />}
          <div className="actions">
            <button type="button" className="btn-primary" disabled={!melody || !built.draft} onClick={() => built.draft && onSave({ ...built.draft, id: newScoreId(), title: title.trim() || 'Transcrição', createdAt: Date.now() })}>
              Salvar em Minhas partituras
            </button>
            <button type="button" disabled={!melody} onClick={() => melody && playMelody(melody, result.bpm ?? 80, settings.aRef)}>
              🔊 Ouvir
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function ServiceConfig({ initial, onDone, onCancel }: { initial: TranscriptionConfig | null; onDone: (c: TranscriptionConfig | null) => void; onCancel: () => void }) {
  const [url, setUrl] = useState(initial?.url ?? '');
  const [key, setKey] = useState(initial?.key ?? '');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const valid = /^https:\/\/\S+$/.test(url.trim()) && key.trim().length >= 8;

  const save = async () => {
    const c = { url: url.trim().replace(/\/+$/, ''), key: key.trim() };
    setBusy(true);
    setStatus('Conferindo…');
    try {
      await testTranscriptionService(c);
      saveTranscriptionConfig(c);
      onDone(loadTranscriptionConfig());
    } catch (e) {
      setStatus(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <h2>Serviço de transcrição</h2>
      <p>
        A transcrição roda num serviço <strong>seu</strong> no Modal (grátis até US$ 30/mês de uso). O passo a passo para criar está no arquivo{' '}
        <a href="https://github.com/alexmmoura/leitura-violao/blob/main/transcricao/LEIA-ME.md" target="_blank" rel="noreferrer">transcricao/LEIA-ME.md</a>. Endereço e chave
        ficam só neste aparelho.
      </p>
      <div className="config-grid">
        <fieldset>
          <legend>Endereço do serviço</legend>
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…--claves-transcricao-api.modal.run" aria-label="Endereço do serviço" inputMode="url" autoComplete="off" />
        </fieldset>
        <fieldset>
          <legend>Chave do Claves</legend>
          <input type="password" value={key} onChange={(e) => setKey(e.target.value)} aria-label="Chave do Claves" autoComplete="off" />
        </fieldset>
      </div>
      <div className="actions">
        <button type="button" className="btn-primary" disabled={!valid || busy} onClick={() => void save()}>
          Salvar e conferir
        </button>
        {initial && (
          <button type="button" className="btn-ghost" onClick={() => { saveTranscriptionConfig(null); onDone(null); }}>
            Esquecer neste aparelho
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Voltar
        </button>
      </div>
      {status && <p className="small">{status}</p>}
    </div>
  );
}
