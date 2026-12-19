import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../config';
import { GameEngine } from './engine';
import {
  DIFFICULTY_ORDER,
  FRENZY_DURATION_SEC,
  GAME_MODES,
  applyRoundOptions,
  isGameMode,
  type DifficultyId,
  type GameMode,
} from './difficulty';
import { createRng } from './rng';
import { generateFrenzyTimeline } from './timeline';
import type { AttackEvent, AttackType, EngineEvent } from './types';

function cfg(difficulty: DifficultyId = 'normal', mode: GameMode = 'frenzy'): GameConfig {
  return applyRoundOptions(DEFAULT_CONFIG, difficulty, 30, mode);
}

const VARIANTS = new Set(['fast', 'normal', 'slow']);

function collect(difficulty: DifficultyId, seeds = 30): AttackEvent[] {
  const config = cfg(difficulty);
  const all: AttackEvent[] = [];
  for (let seed = 1; seed <= seeds; seed++) all.push(...generateFrenzyTimeline(config, createRng(seed)));
  return all;
}

describe('玩法模式配置', () => {
  it('GameMode 合法值与默认回退：classic / frenzy', () => {
    expect(GAME_MODES).toEqual(['classic', 'frenzy']);
    expect(isGameMode('classic')).toBe(true);
    expect(isGameMode('frenzy')).toBe(true);
    expect(isGameMode('frenzied')).toBe(false);
    expect(isGameMode(null)).toBe(false);
  });

  it('狂暴模式固定 120 秒、忽略时长选择；经典模式沿用所选时长', () => {
    expect(FRENZY_DURATION_SEC).toBe(120);
    for (const sec of [30, 60, 120, 300] as const) {
      expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec, 'frenzy').roundDurationMs).toBe(120_000);
      expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec, 'classic').roundDurationMs).toBe(sec * 1000);
      // 不传 mode 时与旧行为一致（经典）
      expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec).roundDurationMs).toBe(sec * 1000);
    }
    // 狂暴模式下难度仍照常生效（敌人前摇与玩家举盾三段都按难度缩放）
    const hell = applyRoundOptions(DEFAULT_CONFIG, 'hell', 300, 'frenzy');
    expect(hell.enemy.thrustWindupMs).toBe(280);
    expect(hell.player.shieldActiveMs).toBe(200);
    expect(hell.roundDurationMs).toBe(120_000);
  });
});

describe('generateFrenzyTimeline', () => {
  it('默认配置下生成的狂暴时间线满足全部约束', () => {
    const config = cfg();
    const f = config.frenzy;
    const endLimit = FRENZY_DURATION_SEC - config.enemy.endMarginMs / 1000;

    for (let seed = 1; seed <= 25; seed++) {
      const events = generateFrenzyTimeline(config, createRng(seed));
      expect(events.length).toBeGreaterThan(40);

      const first = events[0];
      expect(first.startAt).toBeGreaterThanOrEqual(f.firstAttackMinMs / 1000 - 1e-9);
      expect(first.startAt).toBeLessThanOrEqual(f.firstAttackMaxMs / 1000 + 1e-9);

      let lastType = '';
      let streak = 0;
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        expect(ev.index).toBe(i);
        expect(ev.hitAt).toBeCloseTo(ev.startAt + ev.windup, 10);
        expect(ev.endAt).toBeCloseTo(ev.hitAt + ev.recovery, 10);
        expect(ev.hitAt).toBeLessThanOrEqual(endLimit + 1e-9);
        expect(ev.windup).toBeGreaterThanOrEqual(f.minWindupMs / 1000 - 1e-9);
        expect(ev.recovery).toBeGreaterThan(0);
        expect(VARIANTS.has(ev.variant ?? 'normal')).toBe(true);
        expect(ev.burstIndex).toBeTypeOf('number');
        expect(ev.burstPos).toBeTypeOf('number');
        expect(ev.burstPos!).toBeLessThan(15);

        if (i > 0) {
          const prev = events[i - 1];
          // 相邻命中帧至少间隔 minHitGapMs
          expect(ev.hitAt - prev.hitAt).toBeGreaterThanOrEqual(f.minHitGapMs / 1000 - 1e-9);
          // 上一刀收招结束后才起手，不重叠
          expect(ev.startAt).toBeGreaterThanOrEqual(prev.endAt - 1e-9);
          // 连段序号递增规则
          if (ev.burstIndex === prev.burstIndex) {
            expect(ev.burstPos).toBe((prev.burstPos ?? 0) + 1);
          } else {
            expect(ev.burstIndex).toBe((prev.burstIndex ?? 0) + 1);
            expect(ev.burstPos).toBe(0);
          }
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

  it('连段（波）刀数符合配置分布，可连续到 15 刀且不超过 15', () => {
    const config = cfg();
    const allowed = new Set(config.frenzy.burstWeights.map((w) => w.count));
    const lengths: number[] = [];
    let longEarly = 0;
    let longLate = 0;
    let burstsEarly = 0;
    let burstsLate = 0;
    let thrust = 0;
    let chop = 0;

    for (let seed = 1; seed <= 60; seed++) {
      const events = generateFrenzyTimeline(config, createRng(seed));
      const byBurst = new Map<number, AttackEvent[]>();
      for (const ev of events) {
        const k = ev.burstIndex ?? 0;
        if (!byBurst.has(k)) byBurst.set(k, []);
        byBurst.get(k)!.push(ev);
        if (ev.type === 'thrust') thrust += 1;
        else chop += 1;
      }
      const indices = [...byBurst.keys()].sort((a, b) => a - b);
      for (let i = 0; i < indices.length; i++) {
        const list = byBurst.get(indices[i])!;
        // 最后一波可能被回合结束截断，不计入完整连段统计
        if (i === indices.length - 1) continue;
        lengths.push(list.length);
        if (!allowed.has(list.length)) {
          throw new Error(`unexpected burst length ${list.length}`);
        }
        // 取前 40s 与 80–100s 对比（避开回合末被截断的长连段）
        const startAt = list[0].startAt;
        if (startAt < 40) {
          burstsEarly += 1;
          if (list.length >= 10) longEarly += 1;
        } else if (startAt >= 80 && startAt < 100) {
          burstsLate += 1;
          if (list.length >= 10) longLate += 1;
        }
      }
    }

    expect(lengths.length).toBeGreaterThan(200);
    expect(Math.max(...lengths)).toBe(15);
    expect(lengths.every((n) => n >= 1 && n <= 15)).toBe(true);
    // 常见 2–5 刀占多数
    const common = lengths.filter((n) => n >= 2 && n <= 5).length / lengths.length;
    expect(common).toBeGreaterThan(0.6);
    // 长连段（>=10 刀）在后段（80–100s）的出现比例高于前段（<40s）
    expect(burstsEarly).toBeGreaterThan(50);
    expect(burstsLate).toBeGreaterThan(30);
    expect(longEarly).toBeGreaterThan(0);
    expect(longLate).toBeGreaterThan(0);
    expect(longLate / burstsLate).toBeGreaterThan((longEarly / burstsEarly) * 1.2);
    // 出招类型仍大致均衡
    const ratio = thrust / (thrust + chop);
    expect(ratio).toBeGreaterThan(0.42);
    expect(ratio).toBeLessThan(0.58);
  });

  it('全程线性提速：后段前摇与收招比前段短，且贴近 ×0.75 终点', () => {
    const config = cfg();
    const f = config.frenzy;
    let earlyWindup = 0;
    let earlyCount = 0;
    let lateWindup = 0;
    let lateCount = 0;
    let lateRecovery = 0;
    let earlyRecovery = 0;

    for (let seed = 1; seed <= 20; seed++) {
      for (const ev of generateFrenzyTimeline(config, createRng(seed))) {
        if (ev.variant !== 'normal') continue;
        const baseWindup = (ev.type === 'thrust' ? config.enemy.thrustWindupMs : config.enemy.chopWindupMs) / 1000;
        const baseRecovery = (ev.type === 'thrust' ? config.enemy.thrustRecoveryMs : config.enemy.chopRecoveryMs) / 1000;
        if (ev.startAt < 15) {
          earlyWindup += ev.windup / baseWindup;
          earlyRecovery += ev.recovery / baseRecovery;
          earlyCount += 1;
        } else if (ev.startAt > FRENZY_DURATION_SEC - 15) {
          lateWindup += ev.windup / baseWindup;
          lateRecovery += ev.recovery / baseRecovery;
          lateCount += 1;
        }
      }
    }

    expect(earlyCount).toBeGreaterThan(20);
    expect(lateCount).toBeGreaterThan(20);
    const earlyRatio = earlyWindup / earlyCount;
    const lateRatio = lateWindup / lateCount;
    expect(earlyRatio).toBeGreaterThan(0.95);
    expect(earlyRatio).toBeLessThanOrEqual(1.0001);
    expect(lateRatio).toBeGreaterThanOrEqual(f.rampEndScale - 1e-6);
    expect(lateRatio).toBeLessThan(0.82);
    expect(lateRatio).toBeLessThan(earlyRatio - 0.1);
    expect(lateRecovery / lateCount).toBeLessThan(earlyRecovery / earlyCount - 0.1);
  });

  it('快慢刀变体：权重约 24/52/24，快刀前摇短、慢刀前摇长，并受前摇下限约束', () => {
    const config = cfg();
    const all = collect('normal', 20);
    const counts = { fast: 0, normal: 0, slow: 0 };
    const windups: Record<'fast' | 'normal' | 'slow', number[]> = { fast: [], normal: [], slow: [] };
    for (const ev of all) {
      const v = ev.variant ?? 'normal';
      counts[v] += 1;
      windups[v].push(ev.windup);
    }
    const total = all.length;
    expect(counts.fast / total).toBeGreaterThan(0.18);
    expect(counts.fast / total).toBeLessThan(0.30);
    expect(counts.slow / total).toBeGreaterThan(0.18);
    expect(counts.slow / total).toBeLessThan(0.30);
    const avg = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    expect(avg(windups.fast)).toBeLessThan(avg(windups.normal) * 0.92);
    expect(avg(windups.slow)).toBeGreaterThan(avg(windups.normal) * 1.15);

    // 地狱难度：前摇受 240ms 下限保护，不会出现不可读的极短前摇
    const hell = cfg('hell');
    const hellEvents = collect('hell', 15);
    expect(hellEvents.every((ev) => ev.windup >= 0.24 - 1e-9)).toBe(true);
    expect(hellEvents.some((ev) => Math.abs(ev.windup - 0.24) < 1e-9)).toBe(true);
    expect(hellEvents.length).toBeGreaterThan(0);
    void hell;
  });

  it('难度越高狂暴节奏越快（同 seed 平均前摇更短、出刀更多）', () => {
    const avgWindup = (difficulty: DifficultyId) => {
      const list = collect(difficulty, 10);
      return list.reduce((sum, ev) => sum + ev.windup, 0) / list.length;
    };
    const counts = (difficulty: DifficultyId) => {
      const c = cfg(difficulty);
      let n = 0;
      for (let seed = 1; seed <= 10; seed++) n += generateFrenzyTimeline(c, createRng(seed)).length;
      return n;
    };
    expect(avgWindup('hell')).toBeLessThan(avgWindup('normal'));
    expect(avgWindup('normal')).toBeLessThan(avgWindup('easy'));
    expect(counts('hell')).toBeGreaterThan(counts('easy'));
  });

  it('同一随机种子生成同一时间线，不同种子不同；过短回合不生成压线攻击', () => {
    const config = cfg();
    const a = generateFrenzyTimeline(config, createRng(42));
    const b = generateFrenzyTimeline(config, createRng(42));
    const c = generateFrenzyTimeline(config, createRng(43));
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);

    const tiny: GameConfig = { ...config, roundDurationMs: 900 };
    expect(generateFrenzyTimeline(tiny, createRng(1))).toEqual([]);
  });
});

describe('狂暴模式自动玩家整合（四档难度均可撑满 120s 获胜）', () => {
  function autoplay(config: GameConfig, events: AttackEvent[]): { snap: ReturnType<GameEngine['getSnapshot']>; blocks: number; counters: number } {
    const engine = new GameEngine(config);
    engine.startRound(events);
    const step = (dt: number): EngineEvent[] => {
      engine.step(dt);
      return engine.drainEvents();
    };
    // 倒计时
    let rest = config.countdownMs / 1000;
    while (rest > 1e-9) {
      const dt = Math.min(1 / 240, rest);
      step(dt);
      rest -= dt;
    }

    const p = config.player;
    const shieldOff = (p.shieldStartupMs + p.shieldActiveMs / 2) / 1000;
    const shieldTotal = (p.shieldStartupMs + p.shieldActiveMs + p.shieldRecoveryMs) / 1000;
    const thrustTotal = (p.thrustStartupMs + p.thrustActiveMs + p.thrustRecoveryMs) / 1000;
    const actions: Array<{ t: number; fn: () => void }> = [];
    let freeAt = 0;
    let expectedBlocks = 0;
    let expectedCounters = 0;

    for (const ev of events) {
      if (ev.type === 'thrust') {
        const t = Math.max(ev.hitAt - shieldOff, freeAt + 0.005);
        // 自动玩家必须在举盾判定窗内按下
        expect(t).toBeLessThanOrEqual(ev.hitAt - p.shieldStartupMs / 1000 + 1e-9);
        expect(t).toBeGreaterThanOrEqual(ev.hitAt - (p.shieldStartupMs + p.shieldActiveMs) / 1000 - 1e-9);
        actions.push({ t, fn: () => engine.pressShield() });
        freeAt = t + shieldTotal;
        expectedBlocks += 1;
      } else {
        const t = Math.max(ev.hitAt - 0.13, freeAt + 0.005);
        // 必须在竖劈命中前完成刺击前摇
        expect(t).toBeLessThanOrEqual(ev.hitAt - p.thrustStartupMs / 1000 - 0.02 + 1e-9);
        actions.push({ t, fn: () => engine.pressThrust() });
        freeAt = t + thrustTotal;
        expectedCounters += 1;
      }
    }
    actions.sort((a, b) => a.t - b.t);

    let ai = 0;
    const dt = 1 / 240;
    for (let guard = 0; guard < Math.ceil(FRENZY_DURATION_SEC / dt) + 2000; guard++) {
      const snap = engine.getSnapshot();
      if (snap.phase !== 'playing') break;
      while (ai < actions.length && actions[ai].t <= snap.elapsed + 1e-9) {
        actions[ai].fn();
        ai += 1;
      }
      step(dt);
    }
    const snap = engine.getSnapshot();
    return { snap, blocks: expectedBlocks, counters: expectedCounters };
  }

  it.each(DIFFICULTY_ORDER)('难度 %s：多个 seed 的狂暴时间线全部可解并获胜', (difficulty) => {
    const config = cfg(difficulty);
    for (const seed of [1, 2, 3]) {
      const events = generateFrenzyTimeline(config, createRng(seed));
      expect(events.length).toBeGreaterThan(40);
      const { snap, blocks, counters } = autoplay(config, events);
      expect(snap.phase, `seed ${seed} 未结束`).toBe('result');
      expect(snap.outcome, `seed ${seed} loss=${snap.lossReason} elapsed=${snap.elapsed}`).toBe('victory');
      expect(snap.score.blocks).toBe(blocks);
      expect(snap.score.counters).toBe(counters);
      expect(snap.survivedMs).toBeCloseTo(FRENZY_DURATION_SEC * 1000, 0);
    }
  });
});
