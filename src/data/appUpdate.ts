import { Capacitor } from '@capacitor/core';

/**
 * App Android (.apk): ele NÃO se atualiza sozinho como o site. Ao abrir (e ao voltar
 * para ele, no máximo a cada 3 h) o app pergunta ao GitHub qual é a versão mais nova
 * publicada e, se for maior que a instalada, mostra um aviso com o link para baixar. A consulta é anônima (não
 * envia nada do usuário) e, sem internet, simplesmente não aparece aviso.
 */
export const REPO = 'alexmmoura/leitura-violao';
/** Link fixo para o .apk da versão mais nova. */
export const APK_URL = `https://github.com/${REPO}/releases/latest/download/Claves.apk`;
const LATEST_API = `https://api.github.com/repos/${REPO}/releases/latest`;
const CHECK_KEY = 'lv-apk-check';
/** Intervalo mínimo entre duas consultas automáticas. */
export const CHECK_EVERY_MS = 3 * 60 * 60 * 1000;

/** Rodando dentro do app Android (Capacitor), e não no navegador. */
export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * App Android: grava o backup na pasta do app e abre o "Compartilhar" do Android
 * (Drive, WhatsApp, e-mail…). Os plugins só são carregados aqui (não pesam no site).
 */
export async function shareBackupFile(name: string, text: string): Promise<void> {
  const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const { uri } = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title: 'Backup do Claves', files: [uri], dialogTitle: 'Guardar o backup do Claves' });
}

/** Compara "1.10.0" com "1.9.2" (número a número). */
export function isNewer(latest: string, current: string): boolean {
  const a = latest.replace(/^v/, '').split('.').map(Number);
  const b = current.replace(/^v/, '').split('.').map(Number);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (x !== y) return x > y;
  }
  return false;
}

/**
 * Versão mais nova publicada, se for maior que a instalada (null se não há ou sem internet).
 * Consultou há menos de 3 h? Usa a resposta guardada — a menos que `force` (botão "Procurar atualização").
 */
export async function checkApkUpdate(current: string, { now = Date.now(), force = false }: { now?: number; force?: boolean } = {}): Promise<string | null> {
  if (!isNativeApp()) return null;
  try {
    const last = JSON.parse(localStorage.getItem(CHECK_KEY) ?? 'null') as { at: number; latest: string } | null;
    if (!force && last && now - last.at < CHECK_EVERY_MS) return isNewer(last.latest, current) ? last.latest : null;
  } catch {
    /* sem armazenamento: checa de novo */
  }
  try {
    const res = await fetch(LATEST_API, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const latest = String(((await res.json()) as { tag_name?: string }).tag_name ?? '').replace(/^v/, '');
    if (!latest) return null;
    try {
      localStorage.setItem(CHECK_KEY, JSON.stringify({ at: now, latest }));
    } catch {
      /* ok */
    }
    return isNewer(latest, current) ? latest : null;
  } catch {
    return null;
  }
}

/*
 * Atualização DENTRO do app (sem baixar outro .apk). A cada versão nova, o site publica
 * `app-update/update.json` e um .zip com as telas (a pasta dist). O app confere esse
 * arquivo e, se houver versão nova, baixa só o .zip (~3 MB), troca as telas e recarrega
 * — o progresso fica (está no aparelho, fora do pacote de telas).
 * Só quando muda a parte nativa (plugins, permissões) é preciso um .apk novo: o
 * update.json diz a partir de qual .apk ("minApk") o pacote funciona.
 */
export const WEB_UPDATE_URL = 'https://alexmmoura.github.io/leitura-violao/app-update/update.json';
const WEB_CHECK_KEY = 'lv-web-check';

interface WebManifest {
  version: string;
  minApk: string;
  url: string;
  /** SHA-256 (hex) do .zip: o atualizador recusa baixar sem ele. */
  checksum: string;
}

/** Atualização disponível: pacote de telas (atualiza no app) ou .apk novo (precisa baixar). */
export type UpdateOffer = { kind: 'web'; version: string; url: string; checksum: string } | { kind: 'apk'; version: string };

/** Versão do .apk instalado (a parte nativa), que não muda com a atualização das telas. */
async function installedApkVersion(): Promise<string | null> {
  try {
    const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
    return (await CapacitorUpdater.getBuiltinVersion()).version;
  } catch {
    return null;
  }
}

async function fetchManifest(now: number, force: boolean): Promise<WebManifest | null> {
  try {
    const last = JSON.parse(localStorage.getItem(WEB_CHECK_KEY) ?? 'null') as { at: number; m: WebManifest } | null;
    if (!force && last && now - last.at < CHECK_EVERY_MS) return last.m;
  } catch {
    /* sem armazenamento: consulta de novo */
  }
  try {
    const res = await fetch(`${WEB_UPDATE_URL}?t=${now}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const m = (await res.json()) as Partial<WebManifest>;
    if (!m.version || !m.url || !m.minApk) return null;
    const man = { version: String(m.version), url: String(m.url), minApk: String(m.minApk), checksum: String(m.checksum ?? '') };
    try {
      localStorage.setItem(WEB_CHECK_KEY, JSON.stringify({ at: now, m: man }));
    } catch {
      /* ok */
    }
    return man;
  } catch {
    return null;
  }
}

/**
 * Há versão nova? Prefere a atualização dentro do app; se o pacote exigir um .apk mais
 * novo que o instalado (ou o atualizador não existir), oferece o .apk.
 */
export async function checkUpdate(current: string, { now = Date.now(), force = false }: { now?: number; force?: boolean } = {}): Promise<UpdateOffer | null> {
  if (!isNativeApp()) return null;
  const m = await fetchManifest(now, force);
  if (m && isNewer(m.version, current)) {
    const apk = await installedApkVersion();
    // sem checksum (pacote antigo) o atualizador não aceita: aí só resta o .apk
    if (apk && !isNewer(m.minApk, apk) && m.checksum) return { kind: 'web', version: m.version, url: m.url, checksum: m.checksum };
    return { kind: 'apk', version: m.version };
  }
  const v = await checkApkUpdate(current, { now, force });
  return v ? { kind: 'apk', version: v } : null;
}

/** Baixa o pacote de telas e troca o app por ele (o app recarrega sozinho ao terminar). */
export async function applyWebUpdate(u: { version: string; url: string; checksum: string }, onProgress?: (percent: number) => void): Promise<void> {
  const { CapacitorUpdater } = await import('@capgo/capacitor-updater');
  const h = await CapacitorUpdater.addListener('download', (e) => onProgress?.(e.percent));
  try {
    const bundle = await CapacitorUpdater.download({ url: u.url, version: u.version, checksum: u.checksum });
    await CapacitorUpdater.set({ id: bundle.id });
  } finally {
    void h.remove();
  }
}

/**
 * Avisa o atualizador que as telas abriram bem. Sem isso, em 10 s ele considera o
 * pacote novo quebrado e volta sozinho para o anterior (proteção contra atualização ruim).
 */
export function markAppReady(): void {
  if (!isNativeApp()) return;
  void import('@capgo/capacitor-updater').then(({ CapacitorUpdater }) => CapacitorUpdater.notifyAppReady()).catch(() => undefined);
}
