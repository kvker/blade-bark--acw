import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../../assets/scripts/config';
import { GameEngine } from '../../assets/scripts/game/engine';
import {
  DIFFICULTY_ORDER,
  DURATION_OPTIONS,
  GAME_MODES,
  applyRoundOptions,
  isGameMode,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from '../../assets/scripts/game/difficulty';
import { createRng } from '../../assets/scripts/game/rng';
import { generateFrenzyTimeline } from '../../assets/scripts/game/timeline';
import type { AttackEvent, AttackType, EngineEvent } from '../../assets/scripts/game/types';

/** 测试默认使用 120s 长局，便于统计连段分布 / 后段长连段比例；时长相关断言单独覆盖 30/60/120/300。 */
const LONG_SEC: DurationSec = 120;
const LONG_DURATION = 120;

function cfg(difficulty: DifficultyId = 'normal', mode: GameMode = 'frenzy', durationSec: DurationSec = LONG_SEC): GameConfig {
  return applyRoundOptions(DEFAULT_CONFIG, difficulty, durationSec, mode);
}

const VARIANTS = new Set(['fast', 'normal', 'slow']);
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

function collect(difficulty: DifficultyId, seeds = 30): AttackEvent[] {
  const config = cfg(difficulty);
  const all: AttackEvent[] = [];
  for (let seed = 1; seed <= seeds; seed++) all.push(...generateFrenzyTimeline(config, createRng(seed)));
  return all;
}

describe('玩法模式配置', () => {
  it('GameMode 合法值与默认回退：classic / frenzy / swordplay', () => {
    expect(GAME_MODES).toEqual(['classic', 'frenzy', 'swordplay']);
    expect(isGameMode('classic')).toBe(true);
    expect(isGameMode('frenzy')).toBe(true);
    expect(isGameMode('swordplay')).toBe(true);
    expect(isGameMode('frenzied')).toBe(false);
    expect(isGameMode(null)).toBe(false);
  });

  it('狂暴模式不再固定 2 分钟：三种模式（含狂暴 / 剑斗）都沿用所选时长，默认 30s；难度照常生效', () => {
    for (const sec of DURATION_OPTIONS) {
      for (const mode of GAME_MODES) {
        expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec, mode).roundDurationMs, `${mode}/${sec}`).toBe(sec * 1000);
      }
      // 不传 mode 时默认为经典
      expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec).roundDurationMs).toBe(sec * 1000);
    }
    // 狂暴默认 30s：难度仍照常生效（敌人前摇与玩家举盾三段都按难度缩放）
    const hell30 = applyRoundOptions(DEFAULT_CONFIG, 'hell', 30, 'frenzy');
    expect(hell30.enemy.thrustWindupMs).toBe(280);
    expect(hell30.player.shieldActiveMs).toBe(200);
    expect(hell30.roundDurationMs).toBe(30_000);
    // 旧的 120s 长度仍可选
    expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', 120, 'frenzy').roundDurationMs).toBe(120_000);
  });
});

describe('generateFrenzyTimeline', () => {
  it('默认配置下生成的狂暴时间线满足全部约束', () => {
    const config = cfg();
    const f = config.frenzy;
    const endLimit = LONG_DURATION - config.enemy.endMarginMs / 1000;

    for (let seed = 1; seed <= 25; seed++) {
      const events = generateFrenzyTimeline(config, createRng(seed));
      expect(events.length).toBeGreaterThan(40);

      const first = events[0];
      expect(first.startAt).toBeGreaterThanOrEqual(f.firstAttackMinMs / 1000 - 1e-9);
      expect(first.startAt).toBeLessThanOrEqual(f.firstAttackMaxMs / 1000 + 1e-9);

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
          // 不重叠：上一刀收招结束后才起手
          expect(ev.startAt).toBeGreaterThanOrEqual(prev.endAt - 1e-9);
          // 连段序号递增规则
          if (ev.burstIndex === prev.burstIndex) {
            // 连段内连续出刀：上一刀收招结束立即接下一刀起手（无间隙）
            expect(ev.startAt).toBeCloseTo(prev.endAt, 9);
            expect(ev.burstPos).toBe((prev.burstPos ?? 0) + 1);
            expect(ev.hitAt - prev.hitAt).toBeGreaterThan(0);
          } else {
            expect(ev.burstIndex).toBe((prev.burstIndex ?? 0) + 1);
            expect(ev.burstPos).toBe(0);
            // 波间休息保留（乘提速倍率）
            const rampPrev = 1 - (1 - f.rampEndScale) * clamp01(prev.endAt / LONG_DURATION);
            expect(ev.startAt - prev.endAt).toBeGreaterThanOrEqual((f.restMinMs / 1000) * rampPrev - 1e-6);
            expect(ev.startAt - prev.endAt).toBeLessThanOrEqual((f.restMaxMs / 1000) * rampPrev + 1e-6);
          }
        }
      }
    }
  });

  it.each(DURATION_OPTIONS)('时长 %ss：狂暴时间线按整局时长铺排（不压线、连段/快慢刀约束保持、越多时长刀数越多）', (sec) => {
    const config = cfg('normal', 'frenzy', sec);
    const f = config.frenzy;
    const endLimit = sec - config.enemy.endMarginMs / 1000;
    const counts: number[] = [];
    for (let seed = 1; seed <= 15; seed++) {
      const events = generateFrenzyTimeline(config, createRng(seed));
      counts.push(events.length);
      expect(events.length).toBeGreaterThanOrEqual(sec === 30 ? 12 : 25);
      for (let i = 0; i < events.length; i++) {
        const ev = events[i];
        expect(ev.hitAt).toBeLessThanOrEqual(endLimit + 1e-9);
        expect(ev.windup).toBeGreaterThanOrEqual(f.minWindupMs / 1000 - 1e-9);
        if (i > 0) {
          const prev = events[i - 1];
          if (ev.burstIndex === prev.burstIndex) expect(ev.startAt).toBeCloseTo(prev.endAt, 9);
          else expect(ev.startAt).toBeGreaterThan(prev.endAt);
        }
      }
      // 整局线性提速：后段最后一招的倍率贴近 rampEndScale
      const last = events[events.length - 1];
      expect(last.startAt / sec).toBeGreaterThan(0.7);
      // 快慢刀三种变体在整局内都出现
      const variants = new Set(events.map((e) => e.variant ?? 'normal'));
      if (events.length >= 20) {
        expect(variants.has('fast')).toBe(true);
        expect(variants.has('slow')).toBe(true);
      }
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    // 刀数随所选时长近似线性增长（30s ≈ 120s 的 1/4）
    if (sec === 30) expect(avg).toBeGreaterThan(15);
    if (sec === 300) expect(avg).toBeGreaterThan(120);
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
    let earlyWindupCount = 0;
    let earlyCount = 0;
    let lateWindup = 0;
    let lateWindupCount = 0;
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
          earlyWindupCount += 1;
          earlyRecovery += ev.recovery / baseRecovery;
          earlyCount += 1;
        } else if (ev.startAt > LONG_DURATION - 15) {
          lateWindup += ev.windup / baseWindup;
          lateWindupCount += 1;
          lateRecovery += ev.recovery / baseRecovery;
          lateCount += 1;
        }
      }
    }

    expect(earlyCount).toBeGreaterThan(20);
    expect(lateCount).toBeGreaterThan(20);
    expect(earlyWindupCount).toBeGreaterThan(5);
    expect(lateWindupCount).toBeGreaterThan(5);
    const earlyRatio = earlyWindup / earlyWindupCount;
    const lateRatio = lateWindup / lateWindupCount;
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
    expect(avgWindup('hell')).toBeLessThan(avgWindup('hard'));
    expect(avgWindup('hard')).toBeLessThan(avgWindup('normal'));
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

describe('狂暴连段紧接出刀：无间隙衔接与抢攻后解锁', () => {
  it('连段内上一刀收招结束即接下一刀；抢攻成功后立即解锁输入；踉跄不会压缩下一刀前摇，可连续抢攻', () => {
    const config = cfg('hell');
    const windup = Math.max(config.frenzy.minWindupMs / 1000, config.enemy.chopWindupMs / 1000); // 0.28（地狱竖劈前摇）
    const recovery = config.enemy.chopRecoveryMs / 1000; // 0.21
    const make = (index: number, startAt: number): AttackEvent => ({
      index,
      type: 'chop',
      startAt,
      hitAt: startAt + windup,
      endAt: startAt + windup + recovery,
      windup,
      recovery,
      variant: 'normal',
      burstIndex: 0,
      burstPos: index,
    });
    const first = make(0, 0.5);
    const second = make(1, first.endAt); // 紧接：无间隙
    expect(second.startAt).toBeCloseTo(first.endAt, 10);

    const engine = new GameEngine(config);
    engine.startRound([first, second]);
    const dt = 1 / 240;
    const step = (): void => {
      engine.step(dt);
      engine.drainEvents();
    };
    // 倒计时
    let rest = config.countdownMs / 1000;
    while (rest > 1e-9) {
      step();
      rest -= dt;
    }
    // 推进到第一刀前摇起手
    for (let i = 0; i < 400 && engine.getSnapshot().enemy.state !== 'windup'; i++) step();
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    engine.pressThrust();
    for (let i = 0; i < 4; i++) step();
    let snap = engine.getSnapshot();
    expect(snap.score.counters).toBe(1);
    expect(snap.enemy.state).toBe('staggered');
    // 抢攻成功：第一次刺击动作仍未结束（~0.5 + 0.56s），但输入已解锁——此刻再按刺击应被接受并覆盖为新动作
    while (engine.getSnapshot().elapsed < second.startAt - 0.06) step();
    engine.pressThrust();

    // 第二刀紧接上一刀收招结束起手：踉跄最多持续到第二刀 startAt（不被拉长到 hit1+320ms），
    // 所以第二次抢攻应在 second.startAt 附近立刻生效，而不是被拖到 hit1+320ms（那样前摇会被压缩）
    let counterAt: number | null = null;
    for (let i = 0; i < 400 && counterAt === null; i++) {
      step();
      const s = engine.getSnapshot();
      if (s.score.counters === 2) counterAt = s.elapsed;
    }
    snap = engine.getSnapshot();
    expect(snap.score.counters).toBe(2);
    expect(counterAt).not.toBeNull();
    expect(counterAt!).toBeGreaterThanOrEqual(second.startAt - 1e-9);
    expect(counterAt!).toBeLessThanOrEqual(second.startAt + dt * 2);
  });
});

describe('狂暴模式自动玩家整合（四档难度均可撑满所选时长获胜）', () => {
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
        // 判定全量：命中前按下即可，举盾动作整段覆盖到命中帧（动作结束不早于命中）
        expect(t).toBeLessThanOrEqual(ev.hitAt - 0.01 + 1e-9);
        expect(t).toBeGreaterThanOrEqual(ev.hitAt - shieldTotal - 1e-9);
        actions.push({ t, fn: () => engine.pressShield() });
        freeAt = t + shieldTotal;
        expectedBlocks += 1;
      } else {
        // 判定全量：竖劈前摇一起手就抢攻；抢攻成功立即解除刺击动作的输入锁定，可马上接下一次操作
        const t = Math.max(ev.startAt, freeAt + 0.005);
        expect(t).toBeLessThanOrEqual(ev.hitAt - 0.02 + 1e-9);
        actions.push({ t, fn: () => engine.pressThrust() });
        freeAt = t + 0.005;
        expectedCounters += 1;
      }
    }
    actions.sort((a, b) => a.t - b.t);

    const totalSec = config.roundDurationMs / 1000;
    let ai = 0;
    const dt = 1 / 240;
    for (let guard = 0; guard < Math.ceil(totalSec / dt) + 2000; guard++) {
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

  it.each(DIFFICULTY_ORDER)('难度 %s：多个 seed 的狂暴时间线全部可解并获胜（120s 长局与默认 30s 局）', (difficulty) => {
    for (const [sec, minCount, seeds] of [[LONG_SEC, 40, [1, 2, 3]], [30, 12, [1, 2, 3, 4, 5]]] as const) {
      const config = cfg(difficulty, 'frenzy', sec);
      for (const seed of seeds) {
        const events = generateFrenzyTimeline(config, createRng(seed));
        expect(events.length).toBeGreaterThan(minCount);
        const { snap, blocks, counters } = autoplay(config, events);
        expect(snap.phase, `seed ${seed} 未结束`).toBe('result');
        expect(snap.outcome, `seed ${seed} loss=${snap.lossReason} elapsed=${snap.elapsed}`).toBe('victory');
        expect(snap.score.blocks).toBe(blocks);
        expect(snap.score.counters).toBe(counters);
        expect(snap.duration).toBe(sec);
        expect(snap.survivedMs).toBeCloseTo(sec * 1000, 0);
      }
    }
  });
});
