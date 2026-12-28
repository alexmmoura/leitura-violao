import { useEffect, useRef, useState } from 'react';
import { addPdfs, deletePdf, listPdfs, type PdfRecord } from '../data/pdfs';

/** Lista dos PDFs do aluno em "Minhas partituras": adicionar (vários ou um .zip), procurar e abrir. */
export default function PdfShelf({ onOpen }: { onOpen: (p: PdfRecord) => void }) {
  const [list, setList] = useState<PdfRecord[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [edit, setEdit] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reload = () => void listPdfs().then(setList).catch(() => setList([]));
  useEffect(reload, []);

  const add = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await addPdfs(files);
      const parts = [`${r.added} ${r.added === 1 ? 'PDF guardado' : 'PDFs guardados'}`];
      if (r.repeated) parts.push(`${r.repeated} já ${r.repeated === 1 ? 'estava' : 'estavam'} aqui`);
      if (r.bad.length) parts.push(`não consegui abrir: ${r.bad.join(', ')}`);
      setMsg(`${parts.join(' · ')}.`);
    } catch {
      setMsg('Não deu para guardar. Pode ser falta de espaço no aparelho.');
    } finally {
      setBusy(false);
      reload();
    }
  };

  const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const shown = list.filter((p) => plain(p.title).includes(plain(filter.trim())));
  return (
    <section className="pdf-shelf">
      <div className="pdf-head">
        <h2>PDFs</h2>
        <div className="actions">
          {list.length > 0 && (
            <button type="button" className="btn-ghost" aria-pressed={edit} onClick={() => setEdit((e) => !e)}>
              {edit ? 'Pronto' : 'Editar'}
            </button>
          )}
          <button type="button" className="btn-primary" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Guardando…' : '＋ Adicionar'}
          </button>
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
            void add(files);
          }}
        />
      </div>
      {msg && <p className="small" role="status">{msg}</p>}
      {list.length === 0 ? (
        <p className="muted">Guarde aqui suas partituras em PDF para tocar junto. Dá para escolher várias ou um .zip.</p>
      ) : (
        <>
          {list.length > 8 && <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Procurar…" aria-label="Procurar PDF" />}
          <ul className="pdf-list">
            {shown.map((p) => (
              <li key={p.id}>
                <button type="button" className="pdf-item" onClick={() => onOpen(p)}>
                  {p.title}
                </button>
                {edit && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      if (confirm(`Excluir "${p.title}" do app? O arquivo original não é apagado.`)) void deletePdf(p.id).then(reload);
                    }}
                  >
                    Excluir
                  </button>
                )}
              </li>
            ))}
          </ul>
          {shown.length === 0 && <p className="muted">Nada com esse nome.</p>}
        </>
      )}
    </section>
  );
}
