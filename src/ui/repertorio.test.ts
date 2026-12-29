import { describe, expect, it } from 'vitest';
import { TEACHER_PDFS, teacherLevel } from '../data/teacherPdfs';
import { pageScale } from './MelodyStaff';
import { PDF_SPEED, secondsPerPage } from './ScrollBar';

describe('tamanho da partitura na tela de tocar', () => {
  it('música curta cabe inteira na tela, em pé', () => {
    const s = pageScale(8, 250, 360, 720);
    expect(s).toBeGreaterThanOrEqual(0.69);
    expect((Math.ceil(8 / 2) * 250 + 10) * s).toBeLessThanOrEqual(720);
  });
  it('tela grande usa pauta maior; música longa não encolhe além do mínimo', () => {
    expect(pageScale(8, 250, 1100, 900)).toBeGreaterThan(1);
    expect(pageScale(64, 250, 360, 720)).toBe(0.7);
    expect(pageScale(64, 250, 1100, 900)).toBe(1);
  });
});

describe('velocidade da rolagem do PDF', () => {
  it('vai de 5 minutos a 20 segundos por página, sempre mais rápido', () => {
    expect(secondsPerPage(PDF_SPEED.min)).toBe(300);
    expect(secondsPerPage(PDF_SPEED.max)).toBeCloseTo(20);
    for (let v = PDF_SPEED.min; v < PDF_SPEED.max; v++) expect(secondsPerPage(v + 1)).toBeLessThan(secondsPerPage(v));
  });
});

describe('PDFs do Violão para Todos', () => {
  it('65 PDFs sem repetição, todos no nível 1 ou 2 e só com o endereço do site do professor', () => {
    expect(TEACHER_PDFS).toHaveLength(65);
    expect(new Set(TEACHER_PDFS.map((p) => p.url)).size).toBe(65);
    expect(new Set(TEACHER_PDFS.map((p) => p.title)).size).toBe(65);
    for (const p of TEACHER_PDFS) {
      expect(p.url).toMatch(/^https:\/\/www\.violaoparatodos\.com\.br\/_files\/ugd\/2fb967_[a-f0-9]{32}\.pdf$/);
      expect([1, 2]).toContain(p.level);
    }
    expect(teacherLevel('Romance de Amor')).toBe(2);
  });
});
