import { describe, expect, it } from 'vitest';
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
