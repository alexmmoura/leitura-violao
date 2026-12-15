import { Capacitor } from '@capacitor/core';

/**
 * "Compartilhar → Claves" no Android (ex.: um áudio do Telegram ou do WhatsApp).
 * O plugin copia o arquivo para o cache do app; aqui ele vira um File para a tela
 * de transcrição. No navegador não faz nada. Num .apk antigo (atualizado só pelo
 * "Atualizar agora") a peça nativa não existe: também não faz nada, sem erro.
 */
export function onSharedAudio(cb: (file: File) => void): () => void {
  if (!Capacitor.isNativePlatform() || !Capacitor.isPluginAvailable('CapacitorShareTarget')) return () => undefined;
  let handle: { remove: () => Promise<void> } | null = null;
  let stopped = false;
  void import('@capgo/capacitor-share-target').then(async ({ CapacitorShareTarget }) => {
    const h = await CapacitorShareTarget.addListener('shareReceived', async (ev) => {
      const f = ev.files?.find((x) => /^audio\/|ogg|opus|mpeg|mp4|m4a|wav|flac/i.test(`${x.mimeType} ${x.name}`)) ?? ev.files?.[0];
      if (!f) return;
      try {
        const res = await fetch(f.uri.startsWith('data:') ? f.uri : Capacitor.convertFileSrc(f.uri));
        const blob = await res.blob();
        const name = /\.[a-z0-9]{2,5}$/i.test(f.name) ? f.name : `${f.name || 'audio'}.${(f.mimeType.split('/')[1] ?? 'ogg').replace('mpeg', 'mp3')}`;
        cb(new File([blob], name, { type: f.mimeType || blob.type }));
      } catch {
        /* arquivo inacessível: ignora */
      }
    });
    if (stopped) void h.remove();
    else handle = h;
  }).catch(() => {
    /* .apk sem a peça de compartilhar: segue sem ela */
  });
  return () => {
    stopped = true;
    void handle?.remove();
  };
}
