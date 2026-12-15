import { useMemo } from 'react';
import { playEvents, type PlayEvent } from '../audio/player';
import type { Instrument } from '../core/instrument/instrument';
import type { Melody } from '../core/melody/melody';
import { buildScoreMelody, type ScoreDef } from '../core/score/score';

/** Pré-visualização da pauta, com a mensagem de erro se não der para montar. */
export function usePreview(score: ScoreDef | null, inst: Instrument): { melody: Melody | null; error: string | null } {
  return useMemo(() => {
    if (!score || !score.measures.some((m) => m.some((n) => !n.rest))) return { melody: null, error: null };
    try {
      return { melody: buildScoreMelody(score, inst), error: null };
    } catch (e) {
      return { melody: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [score, inst]);
}

/** Toca a melodia (alturas soantes) num andamento dado. */
export function playMelody(m: Melody, bpm: number, aRef: number) {
  const unitSec = 60 / bpm / 4;
  const ev: PlayEvent[] = [];
  for (const e of m.events) {
    if (e.rest || e.sounding === null) continue;
    if (e.tiedFromPrev && ev.length) {
      const last = ev[ev.length - 1]!;
      ev[ev.length - 1] = { ...last, dur: last.dur + e.units * unitSec };
      continue;
    }
    ev.push({ midi: e.sounding, at: e.onsetUnits * unitSec, dur: e.units * unitSec });
  }
  void playEvents(ev, aRef);
}

