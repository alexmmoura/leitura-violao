import { describe, expect, it } from 'vitest';
import { makeGuitar } from '../instrument/instrument';
import { fixedPosition, inPosition, OPEN_POSITION, WHOLE_NECK } from '../instrument/position';
import { buildScoreMelody, type ScoreDef } from '../score/score';
import { loadAcervo, pieceScore, PIECES } from './pieces';
import { pickPosition, positionId, scorePositions } from './position';

const g = makeGuitar({ frets: 19 });

describe('posição das obras', () => {
  it('em toda posição oferecida a obra inteira é tocável dentro dela', async () => {
    const all = [...PIECES, ...(await loadAcervo())];
    let varied = 0;
    for (const p of all.filter((_, i) => i < 60 || i % 7 === 0)) {
      const score = pieceScore(p);
      const options = scorePositions(score, g);
      if (options.length > 1) varied++;
      for (const o of options) {
        const m = buildScoreMelody(score, g, o);
        expect(m.config.region, `${p.id} ${positionId(o)}`).toEqual(o);
        expect(m.fingering.notes.every((n) => inPosition(n.loc, o, g.frets))).toBe(true);
      }
    }
    expect(varied).toBeGreaterThan(300);
  }, 60_000);

  it('partitura com corda e casa indicadas segue a digitação dela', () => {
    const score: ScoreDef = { id: 'x', title: 'x', fifths: 0, meter: { num: 4, den: 4 }, source: 'tab', createdAt: 0, measures: [[{ units: 16, rest: false, written: 79, loc: { string: 2, fret: 8 } }]] };
    expect(scorePositions(score, g)).toEqual([]);
    const m = buildScoreMelody(score, g, OPEN_POSITION);
    expect(m.config.region).toEqual(WHOLE_NECK);
    expect(m.fingering.notes[0]!.loc).toEqual({ string: 2, fret: 8 });
  });

  it('não repete a posição da obra anterior e prefere a usada há mais tempo', () => {
    const o = [OPEN_POSITION, fixedPosition(2), fixedPosition(7)];
    expect(positionId(pickPosition(o, ['p2', 'open']))).toBe('p7');
    expect(positionId(pickPosition(o, ['p2', 'p7', 'open']))).toBe('p2');
    expect(pickPosition([], ['p2'])).toEqual(WHOLE_NECK);
  });
});
