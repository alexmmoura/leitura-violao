import { describe, expect, it } from 'vitest';
import { makeQuizQuestion, pickKind, playableKinds, QUIZ_KINDS, type QuizOption } from './quiz';

const optKey = (o: QuizOption) => JSON.stringify(o);

describe('perguntas de teoria e ouvido', () => {
  for (const k of QUIZ_KINDS) {
    it(`${k.id}: opções diferentes, resposta válida, som só nas de ouvido`, () => {
      for (let seed = 1; seed <= 200; seed++) {
        const q = makeQuizQuestion(k.id, seed * 7919);
        expect(q.options.length).toBeGreaterThanOrEqual(2);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(new Set(q.options.map(optKey)).size).toBe(q.options.length);
        expect(Boolean(q.sound?.length)).toBe(k.sound);
        expect(q.kc.startsWith('quiz:')).toBe(true);
      }
    });
  }

  it('acorde pelas notas: C, E, G, B♭ é C7', () => {
    for (let seed = 1; seed < 3000; seed++) {
      const q = makeQuizQuestion('chord-notes', seed);
      if (q.prompt.includes('notas C, E, G, B♭?')) {
        expect(q.options[q.answer]).toEqual({ text: 'C7' });
        return;
      }
    }
    throw new Error('C7 não sorteado');
  });

  it('grau no campo: F♯m em Mi maior é o II', () => {
    for (let seed = 1; seed < 5000; seed++) {
      const q = makeQuizQuestion('field-degree', seed);
      if (q.prompt.startsWith('O acorde F♯m ') && q.prompt.includes('Mi maior')) {
        expect(q.options[q.answer]).toEqual({ text: 'II' });
        return;
      }
    }
    throw new Error('F♯m em Mi maior não sorteado');
  });

  it('sem som, só sobram as perguntas de teoria', () => {
    const all = QUIZ_KINDS.map((k) => k.id);
    expect(playableKinds(all, false)).toEqual(['figure', 'chord-notes', 'field-degree', 'field-name']);
    expect(playableKinds(all, true)).toEqual(all);
    expect(playableKinds(['ear-chord'], false)).toEqual([]);
  });

  it('não repete o tipo anterior quando há outro', () => {
    for (let s = 1; s < 50; s++) expect(pickKind(['figure', 'ear-chord'], 'figure', s)).toBe('ear-chord');
    expect(pickKind(['figure'], 'figure', 1)).toBe('figure');
    expect(pickKind([], null, 1)).toBeNull();
  });
});
