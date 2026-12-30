import { describe, expect, it } from 'vitest';
import { createRng } from '../exercise/rng';
import { soundingAt, STANDARD_GUITAR } from '../instrument/instrument';
import { displayedAccidental } from '../theory/accidentals';
import { chordSymbol } from '../theory/chords';
import { evaluateVoicing } from './voicing';
import { spelledToMidi } from '../theory/pitch';
import { barreOf, chordShapes, fieldVoicing, voicingId, isReading, keyFifths, writtenVoicing, FIELD_PATH, fieldChords, fieldKc, fieldLevel, isRootAt, degreeName, keyName, makeFieldQuestion, parseFieldKc, rootLocations, voicingRoles, type FieldQuestionType } from './field';

const step = (id: string) => parseFieldKc(id)!;

describe('campo harmônico', () => {
  it('tríades e tétrades de Sol maior', () => {
    const g = step('campo:G:3');
    expect(fieldChords(g.key, 3).map((c) => chordSymbol(c.chord))).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯°']);
    expect(fieldChords(g.key, 4).map((c) => chordSymbol(c.chord))).toEqual(['G7M', 'Am7', 'Bm7', 'C7M', 'D7', 'Em7', 'F♯m7♭5']);
    expect(fieldChords(g.key, 4).map((c) => c.label)).toEqual(['I7M', 'IIm7', 'IIIm7', 'IV7M', 'V7', 'VIm7', 'VIIm7(♭5)']);
  });

  it('grafia correta em tons com bemóis e no menor', () => {
    expect(fieldChords(step('campo:E♭:3').key, 3).map((c) => chordSymbol(c.chord))).toEqual(['E♭', 'Fm', 'Gm', 'A♭', 'B♭', 'Cm', 'D°']);
    const fsm = step('campo:F♯m:3');
    expect(fieldChords(fsm.key, 3).map((c) => chordSymbol(c.chord))).toEqual(['F♯m', 'G♯°', 'A', 'Bm', 'C♯m', 'D', 'E']);
    expect(fieldChords(fsm.key, 3).map((c) => c.label)).toEqual(['Im', 'II°', '♭III', 'IVm', 'Vm', '♭VI', '♭VII']);
    expect(keyName(fsm.key)).toBe('F♯m');
    expect([0, 1, 2, 3, 4, 5, 6].map((d) => degreeName('major', d)).join(' ')).toBe('tônica supertônica mediante subdominante dominante superdominante sensível');
    expect(degreeName('minor', 6)).toBe('subtônica');
  });

  it('caminho: ids únicos e começa em Dó maior com tríades', () => {
    expect(new Set(FIELD_PATH.map(fieldKc)).size).toBe(FIELD_PATH.length);
    expect(fieldKc(FIELD_PATH[0]!)).toBe('campo:C:3');
    expect(parseFieldKc('campo:X:3')).toBeNull();
  });

  it('nível sobe com 8 acertos em 10 respostas seguidas do tom', () => {
    expect(fieldLevel([])).toBe(0);
    const c = Array.from({ length: 10 }, (_, i) => ({ kcId: 'campo:C:3', correct: i >= 2 }));
    expect(fieldLevel(c)).toBe(1);
    expect(fieldLevel(c.slice(3))).toBe(0); // só 7 respostas
    const wrong = { kcId: 'campo:C:3', correct: false };
    expect(fieldLevel([...c, wrong, wrong, wrong, wrong])).toBe(1); // firmado não volta atrás
  });

  it('perguntas de todos os tipos em todos os passos', () => {
    const rng = createRng(7);
    const types: FieldQuestionType[] = ['degree>chord', 'chord>degree', 'tab>chord', 'staff>chord', 'find-root'];
    for (const s of FIELD_PATH) {
      for (const type of types) {
        const q = makeFieldQuestion(s, STANDARD_GUITAR, rng, { type });
        if (type === 'degree>chord' || isReading(type)) {
          expect(q.options.length).toBe(4);
          expect(q.options.filter((o) => chordSymbol(o) === chordSymbol(q.target.chord)).length).toBe(1);
          expect(new Set(q.options.map((o) => chordSymbol(o))).size).toBe(4);
        }
        if (isReading(type)) {
          expect(q.voicing.length).toBeGreaterThanOrEqual(3);
          // toda nota da tablatura pertence ao acorde
          expect(voicingRoles(q.voicing, q.target.chord, STANDARD_GUITAR).every((r) => r.role !== '×')).toBe(true);
        }
      }
    }
  });

  it('acorde no pentagrama: as mesmas notas da digitação, escritas uma oitava acima e sem acidente fora da armadura', () => {
    const rng = createRng(3);
    for (const s of FIELD_PATH) {
      for (let i = 0; i < 5; i++) {
        const q = makeFieldQuestion(s, STANDARD_GUITAR, rng, { type: 'staff>chord' });
        const w = writtenVoicing(q.voicing, q.target.chord, STANDARD_GUITAR);
        const heard = [...new Set(q.voicing.map((l) => soundingAt(l, STANDARD_GUITAR) + 12))].sort((a, b) => a - b);
        expect(w.map(spelledToMidi)).toEqual(heard);
        for (const p of w) expect(displayedAccidental(p.letter, p.alter, keyFifths(s.key))).toBeNull();
      }
    }
  });

  it('outras formas: só notas do acorde, sem repetir, com a perguntada entre elas', () => {
    const rng = createRng(5);
    for (const s of FIELD_PATH) {
      for (const { chord } of fieldChords(s.key, s.family)) {
        const asked = fieldVoicing(chord, STANDARD_GUITAR, rng);
        const shapes = chordShapes(chord, STANDARD_GUITAR, asked);
        expect(shapes.map(voicingId)).toContain(voicingId(asked));
        expect(shapes.length, chordSymbol(chord)).toBeGreaterThanOrEqual(2);
        expect(new Set(shapes.map(voicingId)).size).toBe(shapes.length);
        for (const v of shapes) expect(evaluateVoicing(v, { chord, omit5: chord.quality === 'dom7' }, STANDARD_GUITAR).correct, `${chordSymbol(chord)} ${voicingId(v)}`).toBe(true);
      }
    }
    const e = fieldChords(step('campo:B:3').key, 3)[3]!.chord;
    const c = [7, 6, 4, 5, 4].map((fret, i) => ({ string: 5 - i, fret }));
    expect(chordShapes(e, STANDARD_GUITAR, c).length).toBe(5); // as cinco formas de E
  });

  it('pestana: B♭ na forma de Mi tem, acorde com corda solta não', () => {
    const v = (frets: (number | null)[]) => frets.flatMap((fret, i) => (fret === null ? [] : [{ string: 6 - i, fret }]));
    expect(barreOf(v([6, 8, 8, 7, 6, 6]))).toEqual({ fret: 6, from: 6, to: 1 });
    expect(barreOf(v([null, 3, 5, 5, 4, 3]))).toEqual({ fret: 3, from: 5, to: 1 });
    expect(barreOf(v([null, 0, 2, 2, 2, 0]))).toBeNull();
    expect(barreOf(v([null, null, 3, 5, 6, 5]))).toBeNull();
  });

  it('achar a fundamental no braço', () => {
    const c = fieldChords(step('campo:C:3').key, 3)[3]!.chord; // F
    expect(isRootAt({ string: 6, fret: 1 }, c, STANDARD_GUITAR)).toBe(true);
    expect(isRootAt({ string: 4, fret: 3 }, c, STANDARD_GUITAR)).toBe(true);
    expect(isRootAt({ string: 5, fret: 3 }, c, STANDARD_GUITAR)).toBe(false);
    expect(rootLocations(c, STANDARD_GUITAR).length).toBe(6); // uma por corda até a casa 12
  });
});
