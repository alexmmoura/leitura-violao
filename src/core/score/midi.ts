import type { FretLocation, Instrument } from '../instrument/instrument';
import type { Meter } from '../rhythm/rhythm';
import type { ImportedScore } from './musicxml';
import { ScoreError, splitIntoMeasures, type ChordTone, type ScoreNote } from './score';

/**
 * Leitura de arquivos MIDI (Standard MIDI File, formatos 0 e 1) — usada na
 * transcrição de áudio: o serviço (MuScriptor) devolve um MIDI quantizado, com um
 * instrumento por faixa, fórmula de compasso e andamento. Aqui o MIDI vira as
 * "partes" (uma por instrumento) e cada parte pode virar uma partitura do Claves.
 */
export interface MidiNote {
  /** Início, em ticks. */
  readonly tick: number;
  /** Duração, em ticks. */
  readonly dur: number;
  /** Altura SOANTE (MIDI). */
  readonly pitch: number;
  /** Corda e casa (arquivos de tablatura, ex.: Guitar Pro). */
  readonly loc?: FretLocation;
}

export interface MidiPart {
  readonly id: string;
  /** Nome para mostrar (em português quando conhecido). */
  readonly name: string;
  readonly program: number;
  readonly drums: boolean;
  readonly notes: readonly MidiNote[];
}

export interface MidiFile {
  /** Ticks por semínima. */
  readonly ppq: number;
  readonly parts: readonly MidiPart[];
  readonly timeSig: { num: number; den: number } | null;
  readonly bpm: number | null;
}

class Reader {
  pos = 0;
  constructor(readonly b: Uint8Array) {}
  u8() {
    if (this.pos >= this.b.length) throw new ScoreError('Arquivo MIDI cortado.');
    return this.b[this.pos++]!;
  }
  u16() {
    return (this.u8() << 8) | this.u8();
  }
  u32() {
    return ((this.u8() << 24) | (this.u8() << 16) | (this.u8() << 8) | this.u8()) >>> 0;
  }
  vlq() {
    let v = 0;
    for (let i = 0; i < 4; i++) {
      const c = this.u8();
      v = (v << 7) | (c & 0x7f);
      if (!(c & 0x80)) return v;
    }
    throw new ScoreError('Arquivo MIDI inválido (número variável longo demais).');
  }
  str(n: number) {
    const s = this.b.subarray(this.pos, this.pos + n);
    this.pos += n;
    return new TextDecoder('utf-8').decode(s);
  }
}

/** Nomes dos instrumentos do MuScriptor (e alguns do General MIDI) em português. */
const NAME_PT: Record<string, string> = {
  'acoustic guitar': 'Violão',
  'clean electric guitar': 'Guitarra (limpa)',
  'distorted electric guitar': 'Guitarra (distorcida)',
  'acoustic piano': 'Piano',
  'electric piano': 'Piano elétrico',
  'acoustic bass': 'Baixo acústico',
  'electric bass': 'Baixo elétrico',
  organ: 'Órgão',
  violin: 'Violino',
  viola: 'Viola',
  cello: 'Violoncelo',
  flute: 'Flauta',
  drums: 'Bateria',
  voice: 'Voz',
  vocals: 'Voz',
};

function gmName(program: number): string {
  if (program >= 24 && program <= 25) return 'Violão';
  if (program >= 26 && program <= 31) return 'Guitarra';
  if (program >= 32 && program <= 39) return 'Baixo';
  if (program <= 7) return 'Piano';
  return `Instrumento ${program + 1}`;
}

/** É violão ou guitarra (programas 24–31 do General MIDI ou nome com "guitar"/"violão"). */
export const isGuitarPart = (p: MidiPart): boolean => !p.drums && ((p.program >= 24 && p.program <= 31) || /guitar|viol[aã]o|guitarra/i.test(p.name));

export function parseMidi(bytes: Uint8Array): MidiFile {
  const r = new Reader(bytes);
  if (r.str(4) !== 'MThd') throw new ScoreError('Não é um arquivo MIDI.');
  const hlen = r.u32();
  r.u16(); // formato
  const ntrks = r.u16();
  const division = r.u16();
  r.pos += hlen - 6;
  if (division & 0x8000) throw new ScoreError('MIDI com tempo em SMPTE não é suportado.');
  const ppq = division;

  let timeSig: MidiFile['timeSig'] = null;
  let bpm: number | null = null;
  // parte = (faixa, canal, programa); o MuScriptor põe um instrumento por faixa
  const parts = new Map<string, { name: string | null; program: number; drums: boolean; notes: MidiNote[] }>();

  for (let t = 0; t < ntrks && r.pos < bytes.length; t++) {
    if (r.str(4) !== 'MTrk') throw new ScoreError('Arquivo MIDI inválido (faixa sem cabeçalho).');
    const len = r.u32();
    const end = r.pos + len;
    let tick = 0;
    let status = 0;
    let trackName: string | null = null;
    const program = new Array<number>(16).fill(0);
    const open = new Map<string, number[]>(); // "canal:altura" → ticks de início pendentes
    const partOf = (ch: number) => {
      const key = `${t}:${ch}:${ch === 9 ? 'd' : program[ch]}`;
      let p = parts.get(key);
      if (!p) {
        p = { name: null, program: program[ch]!, drums: ch === 9, notes: [] };
        parts.set(key, p);
      }
      if (trackName) p.name = trackName;
      return p;
    };
    while (r.pos < end) {
      tick += r.vlq();
      let b = r.u8();
      if (b === 0xff) {
        const type = r.u8();
        const l = r.vlq();
        const at = r.pos;
        if (type === 0x03) trackName = r.str(l).trim() || null;
        else if (type === 0x51 && bpm === null && l === 3) bpm = Math.round((60_000_000 / ((r.u8() << 16) | (r.u8() << 8) | r.u8())) * 10) / 10;
        else if (type === 0x58 && timeSig === null && l >= 2) timeSig = { num: r.u8(), den: 2 ** r.u8() };
        r.pos = at + l;
        continue;
      }
      if (b === 0xf0 || b === 0xf7) {
        r.pos += r.vlq();
        continue;
      }
      if (b & 0x80) status = b;
      else {
        if (!status) throw new ScoreError('Arquivo MIDI inválido (evento sem status).');
        r.pos--; // running status: este byte já é dado
        b = status;
      }
      const kind = status >> 4;
      const ch = status & 0x0f;
      if (kind === 0x9 || kind === 0x8) {
        const pitch = r.u8();
        const vel = r.u8();
        const key = `${ch}:${pitch}`;
        if (kind === 0x9 && vel > 0) {
          const list = open.get(key) ?? [];
          list.push(tick);
          open.set(key, list);
        } else {
          const start = open.get(key)?.shift();
          if (start !== undefined && tick > start) partOf(ch).notes.push({ tick: start, dur: tick - start, pitch });
        }
      } else if (kind === 0xc) {
        program[ch] = r.u8();
      } else if (kind === 0xd) {
        r.u8();
      } else {
        r.u8();
        r.u8();
      }
    }
    r.pos = end;
  }

  const out: MidiPart[] = [];
  let i = 0;
  for (const p of parts.values()) {
    if (!p.notes.length) continue;
    const raw = (p.name ?? '').toLowerCase().replace(/_/g, ' ');
    const name = p.drums ? 'Bateria' : NAME_PT[raw] ?? (p.name ? p.name : gmName(p.program));
    out.push({ id: `p${i++}`, name, program: p.program, drums: p.drums, notes: p.notes.sort((a, b) => a.tick - b.tick || b.pitch - a.pitch) });
  }
  return { ppq, parts: out, timeSig, bpm };
}

// ---------- tonalidade (Krumhansl–Schmuckler) ----------
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function correlation(a: readonly number[], b: readonly number[]): number {
  const ma = a.reduce((s, x) => s + x, 0) / a.length;
  const mb = b.reduce((s, x) => s + x, 0) / b.length;
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i]! - ma) * (b[i]! - mb);
    da += (a[i]! - ma) ** 2;
    db += (b[i]! - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : 0;
}

/** Armadura mais provável (−6…6) pela distribuição das notas (pesadas pela duração). */
export function estimateFifths(notes: readonly MidiNote[]): number {
  const hist = new Array<number>(12).fill(0);
  for (const n of notes) hist[n.pitch % 12]! += Math.min(n.dur, 4 * 480);
  let best = { r: -Infinity, majorTonic: 0 };
  for (let t = 0; t < 12; t++) {
    const rot = (p: readonly number[]) => p.map((_, i) => p[(i - t + 12) % 12]!);
    const rMaj = correlation(hist, rot(MAJOR));
    const rMin = correlation(hist, rot(MINOR));
    if (rMaj > best.r) best = { r: rMaj, majorTonic: t };
    if (rMin > best.r) best = { r: rMin, majorTonic: (t + 3) % 12 };
  }
  // tônica maior → armadura: Dó 0, Sol 1, Ré 2 … Fá −1, Si♭ −2 …
  const f = (best.majorTonic * 7) % 12;
  return f > 6 ? f - 12 : f;
}

function meterOf(ts: MidiFile['timeSig'], warnings: string[]): Meter {
  if (ts) {
    if (ts.den === 4 && [2, 3, 4].includes(ts.num)) return { num: ts.num, den: 4 };
    if (ts.den === 8 && [3, 6, 9, 12].includes(ts.num)) return { num: ts.num, den: 8 };
    if (ts.den === 2 && ts.num <= 2) return { num: ts.num * 2, den: 4 };
    warnings.push(`Compasso ${ts.num}/${ts.den} ainda não é suportado; usei 4/4.`);
  }
  return { num: 4, den: 4 };
}

/**
 * Converte uma parte do MIDI numa partitura do Claves: semicolcheia como menor figura;
 * a nota mais aguda de cada ataque é a melodia (a que os exercícios leem) e as outras
 * ficam guardadas como acorde (a aba Meu repertório mostra o acorde inteiro);
 * notas fora da extensão do violão vão para a oitava mais próxima.
 */
export function midiPartToScore(file: MidiFile, part: MidiPart, inst: Instrument, title: string): ImportedScore {
  if (part.drums) throw new ScoreError('A bateria não tem notas para ler no violão.');
  const warnings: string[] = [];
  const meter = meterOf(file.timeSig, warnings);
  const unit = file.ppq / 4; // ticks por semicolcheia
  const barUnits = meter.den === 4 ? meter.num * 4 : meter.num * 2;

  // quantiza; notas que começam juntas formam um acorde (a mais aguda é a melodia)
  type Q = MidiNote & { u: number; du: number; rest: MidiNote[] };
  const byOnset = new Map<number, Q>();
  let chords = 0;
  for (const n of part.notes) {
    const u = Math.round(n.tick / unit);
    const du = Math.max(1, Math.round(n.dur / unit));
    const prev = byOnset.get(u);
    if (!prev) byOnset.set(u, { ...n, u, du, rest: [] });
    else if (n.pitch === prev.pitch || prev.rest.some((r) => r.pitch === n.pitch)) continue;
    else if (n.pitch > prev.pitch) {
      const { u: _u, du: _du, rest, ...old } = prev;
      byOnset.set(u, { ...n, u, du, rest: [old, ...rest] });
    } else prev.rest.push(n);
  }
  const seq = [...byOnset.values()].sort((a, b) => a.u - b.u);
  chords = seq.filter((n) => n.rest.length).length;
  if (!seq.length) throw new ScoreError('Essa parte não tem notas.');

  // começa no compasso da primeira nota
  const origin = Math.floor(seq[0]!.u / barUnits) * barUnits;
  const lo = 52; // Mi3 escrito (6ª corda solta)
  const hi = 76 + inst.frets;
  let moved = 0;
  const notes: ScoreNote[] = [];
  let cursor = 0;
  seq.forEach((n, i) => {
    const start = n.u - origin;
    if (start > cursor) notes.push({ units: start - cursor, rest: true, written: null });
    const nextStart = i + 1 < seq.length ? seq[i + 1]!.u - origin : Infinity;
    const units = Math.max(1, Math.min(n.du, nextStart - start));
    const fold = (p: number) => {
      let w = p + 12; // violão: escreve-se uma oitava acima do som
      if (w >= lo && w <= hi) return { w, kept: true };
      while (w < lo) w += 12;
      while (w > hi) w -= 12;
      return { w, kept: false };
    };
    const main = fold(n.pitch);
    if (!main.kept) moved++;
    const chord: ChordTone[] = [];
    for (const r of [...n.rest].sort((a, b) => b.pitch - a.pitch)) {
      const t = fold(r.pitch);
      if (t.w === main.w || chord.some((c) => c.written === t.w)) continue;
      chord.push(t.kept && r.loc ? { written: t.w, loc: r.loc } : { written: t.w });
    }
    notes.push({ units, rest: false, written: main.w, ...(main.kept && n.loc ? { loc: n.loc } : {}), ...(chord.length ? { chord } : {}) });
    cursor = start + units;
  });
  const tail = cursor % barUnits;
  if (tail) notes.push({ units: barUnits - tail, rest: true, written: null });

  if (chords) warnings.push(`${chords} acorde(s): nos exercícios vale a nota mais aguda (a melodia); em Meu repertório a tablatura mostra o acorde inteiro.`);
  if (moved) warnings.push(`${moved} nota(s) fora da extensão do violão foram mudadas de oitava.`);
  const fifths = estimateFifths(part.notes);
  return { title, fifths, meter, measures: splitIntoMeasures(notes, meter), warnings };
}
