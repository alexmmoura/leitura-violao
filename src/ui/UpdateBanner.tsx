import { useState } from 'react';
import { APK_URL, applyWebUpdate, type UpdateOffer } from '../data/appUpdate';

/**
 * Aviso de versão nova no app Android. Normalmente atualiza ali mesmo (baixa só as
 * telas e recarrega); se a versão exigir um .apk novo, mostra o link para baixá-lo.
 */
export default function UpdateBanner({ offer, onClose }: { offer: UpdateOffer; onClose?: () => void }) {
  const [state, setState] = useState<'idle' | 'error' | number>('idle');
  const [why, setWhy] = useState('');
  const busy = typeof state === 'number';

  const update = async () => {
    if (offer.kind !== 'web') return;
    setState(0);
    try {
      await applyWebUpdate(offer, (p) => setState(Math.round(p)));
      // se chegar aqui sem recarregar, o app recarrega na próxima abertura
    } catch (e) {
      setWhy(e instanceof Error ? e.message : String(e));
      setState('error');
    }
  };

  return (
    <div className="apk-update" role="status">
      <span>
        Saiu a versão <strong>{offer.version}</strong> do Claves.
      </span>
      {offer.kind === 'web' ? (
        <button type="button" className="btn-primary" disabled={busy} onClick={() => void update()}>
          {busy ? `Atualizando… ${state}%` : 'Atualizar agora'}
        </button>
      ) : (
        <>
          <a href={APK_URL}>Baixar e instalar</a>
          <span className="muted small">(esta versão precisa do app novo; instala por cima e seu progresso continua)</span>
        </>
      )}
      {state === 'error' && (
        <span className="warn small">
          Não deu para atualizar agora. Tente de novo; se continuar, <a href={APK_URL}>baixe o app novo</a> (instala por cima).
          {why && <span className="muted"> ({why})</span>}
        </span>
      )}
      {onClose && !busy && (
        <button type="button" className="btn-ghost" onClick={onClose} aria-label="Fechar aviso">
          ✕
        </button>
      )}
    </div>
  );
}
