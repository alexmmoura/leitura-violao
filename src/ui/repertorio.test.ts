import { describe, expect, it } from 'vitest';
import { pageScale } from './MelodyStaff';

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
