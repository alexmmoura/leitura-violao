import { useEffect, useState } from 'react';
import { loadAcervo, PIECES, type Piece } from '../core/repertoire/pieces';

let all: readonly Piece[] | null = null;

/**
 * Todas as obras: as escritas à mão já de saída; o acervo (mais de 2 mil) chega logo
 * depois, sem travar a abertura da tela. `ready` = acervo carregado (ou indisponível).
 */
export function usePieces(): { pieces: readonly Piece[]; ready: boolean } {
  const [state, setState] = useState(() => ({ pieces: all ?? PIECES, ready: all !== null }));
  useEffect(() => {
    if (all) return;
    let alive = true;
    loadAcervo()
      .then((xs) => {
        all ??= [...PIECES, ...xs];
        if (alive) setState({ pieces: all, ready: true });
      })
      .catch(() => alive && setState({ pieces: PIECES, ready: true }));
    return () => {
      alive = false;
    };
  }, []);
  return state;
}
