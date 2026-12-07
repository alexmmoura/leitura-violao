import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// simula o app Android (Capacitor) para exercitar a consulta ao GitHub
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: () => true } }));
// versão do .apk instalado (o teste troca à vontade)
const native = vi.hoisted(() => ({ apk: '1.9.0' }));
vi.mock('@capgo/capacitor-updater', () => ({ CapacitorUpdater: { getBuiltinVersion: async () => ({ version: native.apk }) } }));
const { CHECK_EVERY_MS, checkApkUpdate } = await import('./appUpdate');

describe('aviso de versão nova — dentro do app Android', () => {
  let latest = '1.7.1';
  const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({ tag_name: `v${latest}` }) }));
  beforeEach(() => {
    latest = '1.7.1';
    fetchMock.mockClear();
    vi.stubGlobal('fetch', fetchMock);
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('avisa quando a versão publicada é maior que a instalada', async () => {
    expect(await checkApkUpdate('1.7.0', { now: 0 })).toBe('1.7.1');
    expect(await checkApkUpdate('1.7.1', { now: 1 })).toBeNull();
  });

  it('dentro de 3 h usa a resposta guardada; depois disso pergunta de novo', async () => {
    await checkApkUpdate('1.7.0', { now: 0 });
    latest = '1.8.0';
    expect(await checkApkUpdate('1.7.0', { now: CHECK_EVERY_MS - 1 })).toBe('1.7.1');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(await checkApkUpdate('1.7.0', { now: CHECK_EVERY_MS })).toBe('1.8.0');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('o botão "Procurar atualização" ignora a resposta guardada', async () => {
    await checkApkUpdate('1.7.0', { now: 0 });
    latest = '1.8.0';
    expect(await checkApkUpdate('1.7.0', { now: 5, force: true })).toBe('1.8.0');
  });

  it('sem internet não aparece aviso (e não quebra)', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    expect(await checkApkUpdate('1.7.0', { now: 0 })).toBeNull();
  });
});

describe('atualização dentro do app (pacote de telas)', () => {
  const store = new Map<string, string>();
  let manifest: unknown = null;
  beforeEach(() => {
    store.clear();
    manifest = { version: '1.9.1', minApk: '1.9.0', url: 'https://exemplo/claves-web-1.9.1.zip', checksum: 'abc123' };
    native.apk = '1.9.0';
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) =>
        String(url).includes('update.json')
          ? { ok: manifest !== null, json: async () => manifest }
          : { ok: true, json: async () => ({ tag_name: 'v1.9.1' }) },
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('versão nova que roda no .apk instalado: atualiza dentro do app', async () => {
    const { checkUpdate } = await import('./appUpdate');
    expect(await checkUpdate('1.9.0', { now: 0 })).toEqual({ kind: 'web', version: '1.9.1', url: 'https://exemplo/claves-web-1.9.1.zip', checksum: 'abc123' });
  });

  it('versão que exige .apk mais novo: oferece baixar o .apk', async () => {
    manifest = { version: '2.0.0', minApk: '2.0.0', url: 'x' };
    const { checkUpdate } = await import('./appUpdate');
    expect(await checkUpdate('1.9.1', { now: 0 })).toEqual({ kind: 'apk', version: '2.0.0' });
  });

  it('pacote sem checksum (o atualizador recusaria): oferece o .apk', async () => {
    manifest = { version: '1.9.1', minApk: '1.9.0', url: 'x' };
    const { checkUpdate } = await import('./appUpdate');
    expect(await checkUpdate('1.9.0', { now: 0 })).toEqual({ kind: 'apk', version: '1.9.1' });
  });

  it('já na versão mais nova: nada a oferecer', async () => {
    manifest = { version: '1.9.1', minApk: '1.9.0', url: 'x' };
    const { checkUpdate } = await import('./appUpdate');
    expect(await checkUpdate('1.9.1', { now: 0 })).toBeNull();
  });
});
