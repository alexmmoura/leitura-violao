/**
 * Cliente do serviço de transcrição (transcricao/servico.py, no Modal do usuário).
 * Endereço e chave ficam só neste aparelho (localStorage) e NÃO entram no backup.
 */
export interface TranscriptionConfig {
  url: string;
  key: string;
}

export type ModelSize = 'small' | 'medium' | 'large';
export type InstrumentChoice = 'todos' | 'violao';

const STORE = 'claves-transcricao';

export function loadTranscriptionConfig(): TranscriptionConfig | null {
  try {
    const c = JSON.parse(localStorage.getItem(STORE) ?? 'null') as TranscriptionConfig | null;
    return c && c.url && c.key ? c : null;
  } catch {
    return null;
  }
}

export function saveTranscriptionConfig(c: TranscriptionConfig | null): void {
  if (c) localStorage.setItem(STORE, JSON.stringify({ url: c.url.trim().replace(/\/+$/, ''), key: c.key.trim() }));
  else localStorage.removeItem(STORE);
}

async function call<T>(cfg: TranscriptionConfig, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${cfg.url}${path}`, { ...init, headers: { ...(init.headers ?? {}), 'X-Claves-Chave': cfg.key } });
  } catch {
    throw new Error('Não consegui falar com o serviço de transcrição (sem internet ou endereço errado).');
  }
  if (res.status === 401) throw new Error('A chave do Claves não confere com a do serviço.');
  if (!res.ok) {
    let detail = '';
    try {
      detail = ((await res.json()) as { detail?: string }).detail ?? '';
    } catch {
      /* resposta sem JSON */
    }
    throw new Error(detail || `O serviço respondeu com erro ${res.status}.`);
  }
  return (await res.json()) as T;
}

/** Confere endereço e chave (a rota de resultado exige a chave). */
export async function testTranscriptionService(cfg: TranscriptionConfig): Promise<void> {
  const r = await call<{ pronto: boolean; erro?: string }>(cfg, '/resultado/teste');
  void r; // qualquer resposta autorizada serve: endereço e chave estão certos
}

export interface TranscriptionResult {
  midi: Uint8Array;
  bpm: number | null;
}

/**
 * Envia o áudio e espera o resultado (consulta a cada 4 s). `onWait` recebe os
 * segundos passados; `signal` permite desistir.
 */
export async function transcribeAudio(
  cfg: TranscriptionConfig,
  file: Blob,
  name: string,
  opts: { model: ModelSize; instruments: InstrumentChoice },
  onWait: (seconds: number) => void,
  signal?: AbortSignal,
): Promise<TranscriptionResult> {
  const form = new FormData();
  form.append('audio', file, name);
  form.append('modelo', opts.model);
  form.append('instrumentos', opts.instruments);
  const { id } = await call<{ id: string }>(cfg, '/transcrever', { method: 'POST', body: form, signal });
  const t0 = Date.now();
  for (;;) {
    if (signal?.aborted) throw new Error('Transcrição cancelada.');
    await new Promise((r) => setTimeout(r, 4000));
    onWait(Math.round((Date.now() - t0) / 1000));
    const r = await call<{ pronto: boolean; erro?: string; midi?: string; bpm?: number | null }>(cfg, `/resultado/${encodeURIComponent(id)}`, { signal });
    if (!r.pronto) continue;
    if (r.erro || !r.midi) throw new Error(r.erro ?? 'O serviço não devolveu a transcrição.');
    const bin = atob(r.midi);
    const midi = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) midi[i] = bin.charCodeAt(i);
    return { midi, bpm: r.bpm ?? null };
  }
}
