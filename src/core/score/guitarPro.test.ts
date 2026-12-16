import * as at from '@coderline/alphatab';
import { describe, expect, it } from 'vitest';
import { makeGuitar } from '../instrument/instrument';
import { parseGuitarPro } from './guitarPro';
import { midiPartToScore } from './midi';
import { buildScoreMelody, newScoreId } from './score';

/** Monta um arquivo .gp (Guitar Pro 7) a partir de alphaTex, como se viesse da internet. */
function gpFrom(tex: string): Uint8Array {
  const s = new at.Settings();
  const imp = new at.importer.AlphaTexImporter();
  imp.initFromString(tex, s);
  return new at.exporter.Gp7Exporter().export(imp.readScore(), s);
}

// alphaTex: casa.corda (corda 1 = Mi agudo); afinação padrão do violão
const TEX = `\\title "Teste" \\tempo 90 . \\track "Violao" \\staff {tabs} \\tuning e4 b3 g3 d3 a2 e2 .
:8 (0.1 1.2 0.3) 3.6 :4 2.4 r | :2 5.1 {d} :8 7.3 :16 5.2 5.2 |`;

describe('Guitar Pro', () => {
  it('lê faixas, andamento, compasso, corda e casa', async () => {
    const f = await parseGuitarPro(gpFrom(TEX));
    expect(f.title).toBe('Teste');
    expect(f.bpm).toBe(90);
    expect(f.timeSig).toEqual({ num: 4, den: 4 });
    expect(f.parts.map((p) => p.name)).toEqual(['Violao']);
    const first = f.parts[0]!.notes.slice(0, 3);
    // acorde Mi4 + Dó4 + Sol3 (soante), da mais aguda para a mais grave, com a tablatura do arquivo
    expect(first.map((n) => n.pitch)).toEqual([64, 60, 55]);
    expect(first.map((n) => n.loc)).toEqual([
      { string: 1, fret: 0 },
      { string: 2, fret: 1 },
      { string: 3, fret: 0 },
    ]);
  });

  it('vira partitura: melodia para os exercícios e o acorde inteiro guardado', async () => {
    const f = await parseGuitarPro(gpFrom(TEX));
    const inst = makeGuitar({ frets: 19 });
    const s = midiPartToScore(f, f.parts[0]!, inst, f.title);
    const notes = s.measures.flat().filter((n) => !n.rest);
    expect(notes[0]!.written).toBe(76); // Mi4 soante = Mi5 escrito
    expect(notes[0]!.loc).toEqual({ string: 1, fret: 0 });
    expect(notes[0]!.chord?.map((c) => c.written)).toEqual([72, 67]);
    expect(notes[0]!.chord?.map((c) => c.loc)).toEqual([
      { string: 2, fret: 1 },
      { string: 3, fret: 0 },
    ]);
    expect(s.meter).toEqual({ num: 4, den: 4 });

    const m = buildScoreMelody({ id: newScoreId(), title: s.title, fifths: 0, meter: s.meter, measures: s.measures, source: 'guitarpro', createdAt: 0 }, inst);
    const ev = m.events.find((e) => !e.rest)!;
    expect(m.fingering.notes[ev.noteIndex]!.loc).toEqual({ string: 1, fret: 0 });
    expect(ev.extra?.map((x) => x.loc)).toEqual([
      { string: 2, fret: 1 },
      { string: 3, fret: 0 },
    ]);
    // pontuada (mínima pontuada = 12 semicolcheias) e semicolcheias
    expect(notes.map((n) => n.units)).toEqual([2, 2, 4, 12, 2, 1, 1]);
  });

  it('recusa o que não é Guitar Pro', async () => {
    await expect(parseGuitarPro(new TextEncoder().encode('não é um arquivo'))).rejects.toThrow(/Guitar Pro/);
  });
});

describe('página salva', () => {
  it('reconhece .mht e html pelo nome ou pelo conteúdo', async () => {
    const { isSavedWebPage } = await import('./savedPage');
    const enc = (t: string) => new TextEncoder().encode(t);
    expect(isSavedWebPage('Wicked Game.mht', enc('qualquer'))).toBe(true);
    expect(isSavedWebPage('x.bin', enc('From: <Saved by Blink>\r\nSnapshot-Content-Location: https://'))).toBe(true);
    expect(isSavedWebPage('x', enc('MIME-Version: 1.0\r\nContent-Type: multipart/related;'))).toBe(true);
    expect(isSavedWebPage('x', enc('  <!DOCTYPE html><html>'))).toBe(true);
    expect(isSavedWebPage('musica.gp5', enc('FICHIER GUITAR PRO v5.00'))).toBe(false);
  });
});
