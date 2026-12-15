import { describe, expect, it } from 'vitest';
import { makeGuitar } from '../instrument/instrument';
import { estimateFifths, isGuitarPart, midiPartToScore, parseMidi } from './midi';
import { buildScoreMelody, type ScoreDef } from './score';

const PPQ = 480;
const vlq = (n: number) => {
  const out = [n & 0x7f];
  while ((n >>= 7)) out.unshift((n & 0x7f) | 0x80);
  return out;
};
const str = (s: string) => [...new TextEncoder().encode(s)];
const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const track = (events: number[]) => [...str('MTrk'), ...u32(events.length + 4), ...events, 0x00, 0xff, 0x2f, 0x00];

/** Faixa com notas [inícioEmSemínimas, duraçãoEmSemínimas, altura]. */
function notesTrack(name: string, ch: number, program: number, notes: [number, number, number][]) {
  const ev: { t: number; bytes: number[] }[] = [];
  for (const [s, d, p] of notes) {
    ev.push({ t: s * PPQ, bytes: [0x90 | ch, p, 90] });
    ev.push({ t: (s + d) * PPQ, bytes: [0x80 | ch, p, 0] });
  }
  ev.sort((a, b) => a.t - b.t || a.bytes[0]! - b.bytes[0]!);
  const out = [0x00, 0xff, 0x03, ...vlq(name.length), ...str(name), 0x00, 0xc0 | ch, program];
  let last = 0;
  for (const e of ev) {
    out.push(...vlq(e.t - last), ...e.bytes);
    last = e.t;
  }
  return track(out);
}

function midiFile(...tracks: number[][]) {
  const tempo = track([0x00, 0xff, 0x51, 0x03, 0x07, 0xa1, 0x20, 0x00, 0xff, 0x58, 0x04, 0x03, 0x02, 0x18, 0x08]); // 120 bpm, 3/4
  return new Uint8Array([...str('MThd'), ...u32(6), 0, 1, 0, tracks.length + 1, PPQ >> 8, PPQ & 255, ...tempo, ...tracks.flat()]);
}

const g = makeGuitar({ frets: 19 });

describe('MIDI da transcrição', () => {
  // violão: Mi3 Sol3 | acorde (Dó4+Mi4) | Ré4 ; baixo por baixo
  const bytes = midiFile(
    notesTrack('acoustic guitar', 0, 24, [
      [0, 1, 52],
      [1, 2, 55],
      [3, 1, 60],
      [3, 1, 64],
      [4, 2, 62],
    ]),
    notesTrack('electric bass', 1, 33, [[0, 3, 40]]),
  );

  it('lê partes, nomes em português, andamento e compasso', () => {
    const f = parseMidi(bytes);
    expect(f.bpm).toBe(120);
    expect(f.timeSig).toEqual({ num: 3, den: 4 });
    expect(f.parts.map((p) => p.name)).toEqual(['Violão', 'Baixo elétrico']);
    expect(f.parts.map(isGuitarPart)).toEqual([true, false]);
    expect(f.parts[0]!.notes).toHaveLength(5);
  });

  it('vira partitura de uma voz: acorde fica com a nota de cima, escrita uma oitava acima', () => {
    const f = parseMidi(bytes);
    const s = midiPartToScore(f, f.parts[0]!, g, 'Teste');
    expect(s.meter).toEqual({ num: 3, den: 4 });
    const flat = s.measures.flat();
    expect(flat.filter((n) => !n.rest).map((n) => n.written)).toEqual([64, 67, 76, 74]);
    expect(s.measures).toHaveLength(2);
    expect(s.warnings.some((w) => w.includes('acorde'))).toBe(true);
    const def: ScoreDef = { id: 't', title: s.title, fifths: s.fifths, meter: s.meter, measures: s.measures, source: 'audio', createdAt: 0 };
    expect(() => buildScoreMelody(def, g)).not.toThrow();
  });

  it('acha a tonalidade pela distribuição das notas', () => {
    const scale = (pcs: number[]) => pcs.map((pc, i) => ({ tick: i * PPQ, dur: PPQ * (pc === pcs[0] ? 3 : 1), pitch: 60 + pc }));
    expect(estimateFifths(scale([7, 9, 11, 0, 2, 4, 6, 7, 2, 7]))).toBe(1); // Sol maior
    expect(estimateFifths(scale([5, 7, 9, 10, 0, 2, 4, 5, 0, 5]))).toBe(-1); // Fá maior
  });

  it('recusa o que não é MIDI', () => {
    expect(() => parseMidi(new Uint8Array([1, 2, 3, 4, 5, 6]))).toThrow();
  });
});
