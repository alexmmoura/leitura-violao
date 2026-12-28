import { describe, expect, it } from 'vitest';
import type { SpelledPitch } from '../theory/pitch';
import { makeGuitar } from './instrument';
import { neckCount, placesLabel, registerName } from './register';

const g = makeGuitar();
const w = (letter: SpelledPitch['letter'], octave: number, alter: SpelledPitch['alter'] = 0): SpelledPitch => ({ letter, alter, octave });

describe('região da nota no braço', () => {
  it('Sol: grave, médio, agudo, com os lugares de cada um', () => {
    expect([3, 4, 5, 6].map((o) => `${registerName(w('G', o), g, 'latin')} ${placesLabel(w('G', o), g)}`)).toEqual([
      'Sol grave 1 lugar',
      'Sol médio 4 lugares',
      'Sol agudo 4 lugares',
      'Sol agudo 1 lugar',
    ]);
    expect(neckCount(w('G', 4), g)).toBe('10 vezes: 1 grave, 4 médios, 5 agudos.');
  });
  it('a oitava troca no Dó: o Dó mais baixo (corda 5, casa 3) já é médio', () => {
    expect(registerName(w('E', 3), g, 'latin')).toBe('Mi grave');
    expect(registerName(w('B', 3), g, 'latin')).toBe('Si grave');
    expect(registerName(w('C', 4), g, 'latin')).toBe('Dó médio');
    expect(registerName(w('D', 4), g, 'latin')).toBe('Ré médio');
    expect(registerName(w('C', 5), g, 'latin')).toBe('Dó agudo');
    expect(neckCount(w('C', 4), g)).toBe('9 vezes: 2 médios, 7 agudos.');
  });
  it('o total de cada nota bate com as casas do braço', () => {
    for (const frets of [12, 19, 24]) {
      const inst = makeGuitar({ frets });
      let sum = 0;
      for (const [l, a] of [['C', 0], ['C', 1], ['D', 0], ['D', 1], ['E', 0], ['F', 0], ['F', 1], ['G', 0], ['G', 1], ['A', 0], ['A', 1], ['B', 0]] as const)
        sum += Number(/^(\d+)/.exec(neckCount(w(l, 4, a), inst))![1]);
      expect(sum).toBe(6 * (frets + 1));
    }
  });
});
