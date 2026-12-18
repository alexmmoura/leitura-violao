import { beforeAll, describe, expect, it } from 'vitest';
import { STANDARD_GUITAR } from '../instrument/instrument';
import { buildCurriculum } from './curriculum';
import { createScheduler, LearningModel, type Scheduler } from './model';
import { SessionPlanner } from './planner';
import { probeCandidates, probePolicy, type ProbeOutcome } from './probes';

const g = STANDARD_GUITAR;
const { items, stages } = buildCurriculum(g);
let scheduler: Scheduler;
beforeAll(async () => {
  scheduler = await createScheduler();
});

const run = (level: 1 | 2 | 3, results: boolean[], t0 = 0): ProbeOutcome[] => results.map((correct, i) => ({ ts: t0 + i, correct, level }));

describe('desafios de posição', () => {
  it('começa no médio, 1 a cada 8; sobe com 5 de 6 certas; desce com 3 erradas', () => {
    expect(probePolicy([])).toEqual({ level: 1, every: 8 });
    const up = run(1, [true, true, false, true, true, true]);
    expect(probePolicy(up)).toEqual({ level: 2, every: 6 });
    const up2 = [...up, ...run(2, [true, true, true, true, true, true], 100)];
    expect(probePolicy(up2)).toEqual({ level: 3, every: 4 });
    const down = [...up2, ...run(3, [false, true, false, false], 200)];
    expect(probePolicy(down).level).toBe(2);
    expect(probePolicy(run(1, [false, false, false])).every).toBe(12);
  });

  it('candidatos vêm de posições depois da atual, nunca da atual', () => {
    const none = () => false;
    const near = probeCandidates(items, stages, none, 1);
    expect(near.length).toBeGreaterThan(0);
    expect(near.every((id) => id.startsWith('pb:') && id.endsWith('@p2'))).toBe(true); // II posição
    const far = probeCandidates(items, stages, none, 3);
    expect(far.some((id) => id.endsWith('@p12'))).toBe(true);
    expect(far.some((id) => id.endsWith('@open') || id.endsWith('@p2'))).toBe(false);
  });

  it('o planejador põe um desafio a cada N perguntas e ele sai da fila de novidades', () => {
    const model = new LearningModel(scheduler);
    const now = Date.parse('2026-03-02T12:00:00Z');
    const p = new SessionPlanner(model, items, g, { newPerDay: 15, newIntroducedToday: 0, durationMs: 3_600_000, seed: 3, probe: { level: 1, every: 4, stages } }, () => now);
    const slots: string[] = [];
    let last: { kcId: string; correct: boolean } | undefined;
    for (let i = 0; i < 12; i++) {
      const q = p.next(last)!;
      slots.push(q.slot);
      if (q.slot === 'probe') {
        expect(q.probeLevel).toBe(1);
        expect(q.question.kcId.endsWith('@p2')).toBe(true);
      }
      model.apply({ ts: now, day: '2026-03-02', kcId: q.question.kcId, correct: true, rtMs: 900 });
      last = { kcId: q.question.kcId, correct: true };
    }
    expect(slots.filter((s) => s === 'probe').length).toBe(3);
    expect(slots[3]).toBe('probe');
  });
});
