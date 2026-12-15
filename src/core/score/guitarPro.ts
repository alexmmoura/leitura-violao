import { STANDARD_TUNING } from '../instrument/instrument';
import type { MidiFile, MidiNote, MidiPart } from './midi';
import { ScoreError } from './score';

/**
 * Arquivos do Guitar Pro (.gp3, .gp4, .gp5, .gpx, .gp) e outros que o alphaTab lê.
 * Viram o mesmo formato da transcrição (partes com notas em ticks), mas cada nota
 * traz a corda e a casa do arquivo — a tablatura sai igual à original.
 * O alphaTab (MPL-2.0) é carregado só quando um arquivo desses é aberto.
 */
export interface TabFile extends MidiFile {
  readonly title: string;
  readonly artist: string;
}

/** Ticks por semínima no alphaTab. */
const PPQ = 960;


export async function parseGuitarPro(bytes: Uint8Array): Promise<TabFile> {
  const at = await import('@coderline/alphatab/core');
  let score: import('@coderline/alphatab/core').model.Score;
  try {
    score = at.importer.ScoreLoader.loadScoreFromBytes(bytes, new at.Settings());
  } catch {
    throw new ScoreError('Não consegui ler esse arquivo. Ele é do Guitar Pro (.gp, .gp5, .gpx…)?');
  }

  const mb = score.masterBars[0];
  const timeSig = mb ? { num: mb.timeSignatureNumerator, den: mb.timeSignatureDenominator } : null;
  const parts: MidiPart[] = [];

  score.tracks.forEach((track, ti) => {
    track.staves.forEach((staff, si) => {
      if (staff.isPercussion) return;
      // corda do arquivo → corda do Claves (1 = Mi agudo), só na afinação padrão e sem capotraste
      const tuning = staff.tuning; // da corda mais aguda para a mais grave
      const standard = staff.capo === 0 && tuning.length === 6 && tuning.every((p, i) => p === STANDARD_TUNING[i]);
      const notes: MidiNote[] = [];
      const open = new Map<unknown, { i: number }>();
      for (const bar of staff.bars) {
        for (const voice of bar.voices) {
          for (const beat of voice.beats) {
            if (beat.isRest || !beat.notes.length) continue;
            const tick = beat.absolutePlaybackStart;
            const dur = beat.playbackDuration;
            for (const n of beat.notes) {
              if (n.isDead) continue;
              if (n.isTieDestination && n.tieOrigin && open.has(n.tieOrigin)) {
                // ligadura: a nota de origem continua soando
                const ref = open.get(n.tieOrigin)!;
                const o = notes[ref.i]!;
                notes[ref.i] = { ...o, dur: tick + dur - o.tick };
                open.set(n, ref);
                continue;
              }
              const pitch = n.realValue;
              const str = tuning.length - n.string + 1;
              const loc = standard && n.fret >= 0 ? { string: str, fret: n.fret } : undefined;
              open.set(n, { i: notes.length });
              notes.push({ tick, dur, pitch, ...(loc ? { loc } : {}) });
            }
          }
        }
      }
      if (!notes.length) return;
      const name = (track.name || `Faixa ${ti + 1}`).trim() + (track.staves.length > 1 ? ` (${si + 1})` : '');
      parts.push({ id: `t${ti}s${si}`, name, program: track.playbackInfo.program, drums: false, notes: notes.sort((a, b) => a.tick - b.tick || b.pitch - a.pitch) });
    });
  });

  if (!parts.length) throw new ScoreError('Esse arquivo não tem notas para tocar no violão.');
  return { ppq: PPQ, parts, timeSig, bpm: score.tempo || null, title: score.title?.trim() ?? '', artist: score.artist?.trim() ?? '' };
}
