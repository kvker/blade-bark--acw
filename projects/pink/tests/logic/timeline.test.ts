import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../../assets/scripts/config';
import { createRng } from '../../assets/scripts/game/rng';
import { generateTimeline } from '../../assets/scripts/game/timeline';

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

      }
    }
  });

  it('不限制连续相同招式：允许出现三连及以上，理论上可整局全是同一种', () => {
    let maxRun = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const types = generateTimeline(cfg(), createRng(seed)).map((ev) => ev.type);
      let run = 1;
      for (let i = 1; i < types.length; i++) {
        run = types[i] === types[i - 1] ? run + 1 : 1;
        if (run > maxRun) maxRun = run;
      }
    }
    expect(maxRun).toBeGreaterThanOrEqual(3);

    // 固定随机数让每次 chance(0.5) 都返回 true：整局全部是刺击，不会被强制切换
    const base = createRng(1);
    const alwaysThrust = { ...base, chance: () => true };
    const allThrust = generateTimeline(cfg(), alwaysThrust);
    expect(allThrust.length).toBeGreaterThanOrEqual(10);
    expect(allThrust.every((ev) => ev.type === 'thrust')).toBe(true);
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
