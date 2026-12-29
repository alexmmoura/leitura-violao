import Dexie, { type EntityTable } from 'dexie';
import { pdfsFromZip } from './scoreFiles';
import { TEACHER_PDFS, type TeacherPdf } from './teacherPdfs';

/**
 * PDFs do aluno (partituras e apostilas), guardados só neste aparelho. Ficam num banco à parte:
 * não entram no backup (seriam grandes demais) nem são apagados ao importar um.
 */
export interface PdfRecord {
  id: string;
  title: string;
  addedAt: number;
  size: number;
  /** Está em "Dominado" no Repertório (ausente = "Novo"). */
  known?: boolean;
}
interface PdfFile {
  id: string;
  data: ArrayBuffer;
}

class PdfDB extends Dexie {
  info!: EntityTable<PdfRecord, 'id'>;
  files!: EntityTable<PdfFile, 'id'>;
  constructor() {
    super('claves-pdfs');
    this.version(1).stores({ info: 'id, title', files: 'id' });
  }
}
const pdfDb = new PdfDB();

const isPdf = (b: Uint8Array) => new TextDecoder('latin1').decode(b.subarray(0, 1024)).includes('%PDF');
const titleOf = (name: string) => name.replace(/\.pdf$/i, '').replace(/_/g, ' ').trim() || 'PDF';

export async function listPdfs(): Promise<PdfRecord[]> {
  const all = await pdfDb.info.toArray();
  return all.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR', { numeric: true }));
}
/** O arquivo guardado; um PDF do Violão para Todos ainda não guardado vem direto do site. */
export async function pdfData(id: string): Promise<ArrayBuffer | undefined> {
  const saved = (await pdfDb.files.get(id))?.data;
  if (saved) return saved;
  const t = TEACHER_PDFS.find((p) => p.id === id);
  return t && fetchTeacher(t);
}
async function fetchTeacher(p: TeacherPdf): Promise<ArrayBuffer> {
  const r = await fetch(p.url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = await r.arrayBuffer();
  if (!isPdf(new Uint8Array(data))) throw new Error('não é PDF');
  return data;
}
/** Guarda PDFs do Violão para Todos em "Novo" (os que já estão aqui, pelo nome, são pulados). */
export async function saveTeacherPdfs(list: readonly TeacherPdf[], onStep?: (done: number, total: number) => void): Promise<{ added: number; failed: number }> {
  const have = new Set((await pdfDb.info.toArray()).map((p) => p.title));
  const todo = list.filter((p) => !have.has(p.title));
  let added = 0;
  let failed = 0;
  const queue = [...todo];
  const work = async () => {
    for (let p = queue.shift(); p; p = queue.shift()) {
      const { id, title } = p;
      try {
        const data = await fetchTeacher(p);
        await pdfDb.transaction('rw', pdfDb.info, pdfDb.files, async () => {
          await pdfDb.info.put({ id, title, addedAt: Date.now(), size: data.byteLength });
          await pdfDb.files.put({ id, data });
        });
        added++;
      } catch {
        failed++;
      }
      onStep?.(added + failed, todo.length);
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  return { added, failed };
}
export const movePdf = (id: string, known: boolean) => pdfDb.info.update(id, { known });
export async function deletePdf(id: string): Promise<void> {
  await pdfDb.transaction('rw', pdfDb.info, pdfDb.files, async () => {
    await pdfDb.info.delete(id);
    await pdfDb.files.delete(id);
  });
}

/** Guarda PDFs escolhidos (ou os de um .zip). O mesmo título com o mesmo tamanho não entra duas vezes. */
export async function addPdfs(files: readonly File[]): Promise<{ added: number; repeated: number; bad: string[] }> {
  const found: { name: string; data: Uint8Array<ArrayBuffer> }[] = [];
  const bad: string[] = [];
  for (const f of files) {
    try {
      const b = new Uint8Array(await f.arrayBuffer());
      if (b[0] === 0x50 && b[1] === 0x4b) {
        const inside = await pdfsFromZip(b);
        if (!inside.length) bad.push(f.name);
        found.push(...inside);
      } else found.push({ name: f.name, data: b });
    } catch {
      bad.push(f.name);
    }
  }
  const have = new Set((await pdfDb.info.toArray()).map((p) => `${p.title}|${p.size}`));
  let added = 0;
  let repeated = 0;
  for (const { name, data } of found) {
    if (!isPdf(data)) {
      bad.push(name);
      continue;
    }
    const title = titleOf(name);
    const key = `${title}|${data.length}`;
    if (have.has(key)) {
      repeated++;
      continue;
    }
    have.add(key);
    const id = `pdf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await pdfDb.transaction('rw', pdfDb.info, pdfDb.files, async () => {
      await pdfDb.info.add({ id, title, addedAt: Date.now(), size: data.length });
      await pdfDb.files.add({ id, data: data.buffer });
    });
    added++;
  }
  return { added, repeated, bad };
}
