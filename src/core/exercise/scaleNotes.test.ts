import { describe, expect, it } from 'vitest';
import { makeGuitar } from '../instrument/instrument';
import { fixedPosition, WHOLE_NECK } from '../instrument/position';
import { pitchName } from '../theory/pitch';
import { SCALES } from '../theory/tools';
import type { NoteQuestionConfig } from './noteQuestion';
import { nearestLocation, scaleCycle, scalePool, scaleSpelling } from './scaleNotes';

const sc = (id: string) => SCALES.find((s) => s.id === id)!;
const names = (tonic: number, id: string) => scaleSpelling(tonic, sc(id)).map((x) => x.letter + (x.alter === 1 ? '#' : x.alter === -1 ? 'b' : x.alter === 0 ? '' : String(x.alter)));
const g = makeGuitar({ frets: 19 });
const cfg = (position = WHOLE_NECK): NoteQuestionConfig => ({
  fifths: 0, accidentals: 'chromatic', strings: [1, 2, 3, 4, 5, 6], position, minFret: 0, maxFret: 19, minWritten: 52, maxWritten: 95, answerMode: 'any',
});

describe('escalas nos exercícios de achar a nota', () => {
  it('escreve cada escala com a grafia certa', () => {
    expect(names(0, 'major')).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    expect(names(9, 'pentam')).toEqual(['A', 'C', 'D', 'E', 'G']);
    expect(names(9, 'blues')).toEqual(['A', 'C', 'D', 'Eb', 'E', 'G']);
    expect(names(2, 'dorian')).toEqual(['D', 'E', 'F', 'G', 'A', 'B', 'C']);
    expect(names(5, 'lydian')).toEqual(['F', 'G', 'A', 'B', 'C', 'D', 'E']);
    expect(names(7, 'mixo')).toEqual(['G', 'A', 'B', 'C', 'D', 'E', 'F']);
    expect(names(4, 'phrygian')).toEqual(['E', 'F', 'G', 'A', 'B', 'C', 'D']);
    expect(names(1, 'minor')).toEqual(['C#', 'D#', 'E', 'F#', 'G#', 'A', 'B']);
    expect(names(10, 'major')).toEqual(['Bb', 'C', 'D', 'Eb', 'F', 'G', 'A']);
    expect(names(9, 'harm')).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G#']);
    expect(names(0, 'whole')).toEqual(['C', 'D', 'E', 'F#', 'G#', 'Bb']);
  });

  it('pega só notas da escala dentro da região, da grave para a aguda', () => {
    const pool = scalePool(cfg(fixedPosition(5)), g, 9, sc('pentam'));
    expect(pool.map((p) => pitchName(p, { naming: 'english' }))).toEqual(['A3', 'C4', 'D4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5', 'A5', 'C6']);
  });

  it('a volta subindo e descendo não repete as pontas', () => {
    const pool = scalePool(cfg(fixedPosition(5)), g, 9, sc('pentam'));
    const c = scaleCycle(pool, 'updown');
    expect(c.length).toBe(pool.length * 2 - 2);
    expect(scaleCycle(pool, 'down')[0]).toEqual(pool[pool.length - 1]);
  });

  it('o próximo local fica perto do anterior', () => {
    expect(nearestLocation([{ string: 1, fret: 5 }, { string: 2, fret: 10 }], { string: 2, fret: 8 })).toEqual({ string: 2, fret: 10 });
  });
});
