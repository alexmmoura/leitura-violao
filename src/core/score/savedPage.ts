/**
 * Página da internet salva (.mht, .mhtml, .html) — por exemplo uma música do
 * Songsterr salva pelo navegador. Ela só tem o DESENHO da tablatura (e só o trecho
 * que estava na tela), não as notas: não dá para importar. Em vez do erro genérico,
 * o app explica o que fazer.
 */
export const SAVED_PAGE_MESSAGE =
  'Esse arquivo é uma página da internet salva (por exemplo, do Songsterr), não um arquivo de tablatura: ' +
  'nele a música está só desenhada, e muitas vezes só o trecho que aparecia na tela. ' +
  'Baixe a versão Guitar Pro da música (.gp, .gp5 ou .gpx — no Ultimate Guitar procure as marcadas como "Guitar Pro") ' +
  'e abra em "🎼 Abrir Guitar Pro ou MIDI", ou copie a tablatura em texto e use "🎸 Colar tablatura".';

export function isSavedWebPage(name: string, bytes: Uint8Array): boolean {
  if (/\.(mht|mhtml|html?|webarchive)$/i.test(name)) return true;
  const head = new TextDecoder('latin1').decode(bytes.subarray(0, 512)).replace(/^﻿/, '').trimStart().toLowerCase();
  return head.startsWith('<!doctype html') || head.startsWith('<html') || head.startsWith('from: <saved by') || (head.startsWith('mime-version:') && head.includes('multipart/related'));
}
