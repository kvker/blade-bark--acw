import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../config';
import { createRng } from './rng';
import { generateTimeline } from './timeline';

function cfg(overrides: Partial<GameConfig['enemy']> = {}): GameConfig {
  return {
    ...DEFAULT_CONFIG,
    enemy: { ...DEFAULT_CONFIG.enemy, ...overrides },
  };
}

describe('generateTimeline', () => {
  it('默认配置下生成的节奏满足所有约束', () => {
    const config = cfg();
    const duration = config.roundDurationMs / 1000;
    const endLimit = duration - config.enemy.endMarginMs / 1000;
    const minGap = config.enemy.minCooldownMs / 1000;
    const maxGap = config.enemy.maxIdleMs / 1000;

    for (let seed = 1; seed <= 60; seed++) {
      const events = generateTimeline(config, createRng(seed));
      expect(events.length).toBeGreaterThanOrEqual(10);

      const first = events[0];
      expect(first.startAt).toBeGreaterThanOrEqual(config.enemy.firstAttackMinMs / 1000 - 1e-9);
      expect(first.startAt).toBeLessThanOrEqual(config.enemy.firstAttackMaxMs / 1000 + 1e-9);

      let streak = 0;
      let lastType = '';
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        expect(ev.index).toBe(i);
        expect(ev.hitAt).toBeLessThanOrEqual(endLimit + 1e-9);
        expect(ev.hitAt).toBeCloseTo(ev.startAt + ev.windup, 10);
        expect(ev.endAt).toBeCloseTo(ev.hitAt + ev.recovery, 10);

        const expectedWindup =
          (ev.type === 'thrust' ? config.enemy.thrustWindupMs : config.enemy.chopWindupMs) / 1000;
        expect(ev.windup).toBeCloseTo(expectedWindup, 10);

        if (i > 0) {
          const gap = ev.startAt - events[i - 1].endAt;
          expect(gap).toBeGreaterThanOrEqual(minGap - 1e-9);
          expect(gap).toBeLessThanOrEqual(maxGap + 1e-9);
        }

        if (ev.type === lastType) streak += 1;
        else {
          lastType = ev.type;
          streak = 1;
        }
        expect(streak).toBeLessThanOrEqual(config.enemy.maxSameInARow);
      }
    }
  });

  it('同一种花色的连续上限会被严格执行', () => {
    const config = cfg({ maxSameInARow: 2 });
    let sawBoth = false;
    for (let seed = 1; seed <= 20; seed++) {
      const types = generateTimeline(config, createRng(seed)).map((ev) => ev.type);
      expect(types.some((t, i) => i >= 2 && t === types[i - 1] && t === types[i - 2])).toBe(false);
      if (types.includes('thrust') && types.includes('chop')) sawBoth = true;
    }
    expect(sawBoth).toBe(true);
  });

  it('同一随机种子生成同一节奏，不同种子通常不同', () => {
    const config = cfg();
    const a = generateTimeline(config, createRng(42));
    const b = generateTimeline(config, createRng(42));
    const c = generateTimeline(config, createRng(43));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('刺击与竖劈都会出现，概率大致均衡', () => {
    const config = cfg();
    let thrust = 0;
    let chop = 0;
    for (let seed = 1; seed <= 200; seed++) {
      for (const ev of generateTimeline(config, createRng(seed))) {
        if (ev.type === 'thrust') thrust += 1;
        else chop += 1;
      }
    }
    const ratio = thrust / (thrust + chop);
    expect(ratio).toBeGreaterThan(0.42);
    expect(ratio).toBeLessThan(0.58);
  });

  it('回合太短时不会生成压线攻击', () => {
    const config: GameConfig = { ...cfg(), roundDurationMs: 1_500 };
    expect(generateTimeline(config, createRng(1))).toEqual([]);
  });

  it('调整单局时长和节奏参数会立即生效', () => {
    const config: GameConfig = {
      ...cfg({ minCooldownMs: 200, maxIdleMs: 400, firstAttackMinMs: 400, firstAttackMaxMs: 500 }),
      roundDurationMs: 12_000,
    };
    const events = generateTimeline(config, createRng(7));
    expect(events.length).toBeGreaterThan(6);
    for (let i = 1; i < events.length; i++) {
      const gap = events[i].startAt - events[i - 1].endAt;
      expect(gap).toBeGreaterThanOrEqual(0.2 - 1e-9);
      expect(gap).toBeLessThanOrEqual(0.4 + 1e-9);
    }
    expect(events.at(-1)!.hitAt).toBeLessThanOrEqual(12 - 0.2 + 1e-9);
  });
});
