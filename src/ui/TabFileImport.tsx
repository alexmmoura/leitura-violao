import { useRef, useState } from 'react';
import type { Instrument } from '../core/instrument/instrument';
import { parseGuitarPro } from '../core/score/guitarPro';
import { isSavedWebPage, SAVED_PAGE_MESSAGE } from '../core/score/savedPage';
import { parseMidi, type MidiFile } from '../core/score/midi';
import type { ScoreDef, ScoreSource } from '../core/score/score';
import type { Settings } from '../data/settings';
import PartsReview from './PartsReview';

/**
 * Abrir um arquivo do Guitar Pro (.gp, .gp5, .gpx…) ou MIDI: escolhe a faixa e vira
 * partitura + tablatura (no Guitar Pro, nas mesmas cordas e casas do arquivo).
 * Tudo no aparelho, sem internet.
 */
export default function TabFileImport({ inst, settings, onSave, onCancel }: { inst: Instrument; settings: Settings; onSave: (s: ScoreDef) => void; onCancel: () => void }) {
  const [loaded, setLoaded] = useState<{ file: MidiFile; bpm: number | null; title: string; source: ScoreSource; key: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    setError(null);
    setLoaded(null);
    try {
      const bytes = new Uint8Array(await f.arrayBuffer());
      const base = f.name.replace(/\.[^.]+$/, '');
      if (isSavedWebPage(f.name, bytes)) throw new Error(SAVED_PAGE_MESSAGE);
      if (/\.midi?$/i.test(f.name) || (bytes[0] === 0x4d && bytes[1] === 0x54 && bytes[2] === 0x68 && bytes[3] === 0x64)) {
        const m = parseMidi(bytes);
        if (!m.parts.some((p) => !p.drums)) throw new Error('Esse MIDI não tem notas para tocar no violão.');
        setLoaded({ file: m, bpm: m.bpm, title: base, source: 'midi', key: Date.now() });
      } else {
        const g = await parseGuitarPro(bytes);
        const title = g.title ? (g.artist ? `${g.title} — ${g.artist}` : g.title) : base;
        setLoaded({ file: g, bpm: g.bpm, title, source: 'guitarpro', key: Date.now() });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <p>
        Arquivos de tablatura com ritmo: <strong>Guitar Pro</strong> (.gp, .gp5, .gpx, .gp4, .gp3) — os mais comuns nos sites de tablatura — ou <strong>MIDI</strong>{' '}
        (.mid). A tablatura sai nas mesmas cordas e casas do arquivo, com os acordes.
      </p>
      <div className="actions">
        <button type="button" className="btn-primary" onClick={() => fileRef.current?.click()} disabled={busy}>
          {busy ? 'Lendo…' : loaded ? 'Trocar arquivo…' : 'Escolher arquivo…'}
        </button>
        <input ref={fileRef} type="file" accept=".gp,.gp3,.gp4,.gp5,.gpx,.gtp,.mid,.midi,audio/midi,audio/x-midi" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
      {error && <p className="warn">{error}</p>}
      {loaded && <PartsReview key={loaded.key} file={loaded.file} bpm={loaded.bpm} source={loaded.source} initialTitle={loaded.title} inst={inst} settings={settings} onSave={onSave} />}
    </div>
  );
}

