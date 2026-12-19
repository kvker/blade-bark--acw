import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../config';
import { GameEngine } from './engine';
import type { AttackEvent, AttackType, EngineEvent } from './types';

function makeTimeline(
  rounds: Array<{ type: AttackType; startAt: number }>,
  config: GameConfig = DEFAULT_CONFIG,
): AttackEvent[] {
  return rounds.map((r, index) => {
    const windup = (r.type === 'thrust' ? config.enemy.thrustWindupMs : config.enemy.chopWindupMs) / 1000;
    const recovery = (r.type === 'thrust' ? config.enemy.thrustRecoveryMs : config.enemy.chopRecoveryMs) / 1000;
    const startAt = r.startAt;
    const hitAt = startAt + windup;
    return { index, type: r.type, startAt, hitAt, endAt: hitAt + recovery, windup, recovery };
  });
}

/** 默认配置下：刺击命中 0.56s，竖劈命中 0.66s */
const THRUST_START = 0.5;
const THRUST_HIT = 1.06;
const CHOP_START = 0.5;
const CHOP_HIT = 1.16;

function newEngine(config: GameConfig = DEFAULT_CONFIG): GameEngine {
  return new GameEngine(config);
}

/** 以 120Hz 推进时间，返回期间产生的所有事件。 */
function advance(engine: GameEngine, seconds: number): EngineEvent[] {
  const events: EngineEvent[] = [];
  const step = 1 / 120;
  let remaining = seconds;
  while (remaining > 1e-9) {
    const dt = Math.min(step, remaining);
    engine.step(dt);
    events.push(...engine.drainEvents());
    remaining -= dt;
  }
  return events;
}

function startPlaying(engine: GameEngine, timeline: AttackEvent[]): EngineEvent[] {
  engine.startRound(timeline);
  return advance(engine, DEFAULT_CONFIG.countdownMs / 1000);
}

describe('GameEngine 回合流程', () => {
  it('倒计时结束后进入 playing 并发出 round_start', () => {
    const engine = newEngine();
    engine.startRound(makeTimeline([]));
    expect(engine.getSnapshot().phase).toBe('countdown');

    const before = advance(engine, 1.4);
    expect(before.some((e) => e.type === 'round_start')).toBe(false);
    expect(engine.getSnapshot().phase).toBe('countdown');

    const after = advance(engine, 0.2);
    expect(after.some((e) => e.type === 'round_start')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.remaining).toBeGreaterThan(29.8);
    expect(snap.remaining).toBeLessThanOrEqual(30);
  });

  it('没有任何攻击时，撑满 30 秒获胜', () => {
    const engine = newEngine();
    startPlaying(engine, []);
    const events = advance(engine, 29.9);
    expect(engine.getSnapshot().phase).toBe('playing');
    expect(events.some((e) => e.type === 'victory')).toBe(false);

    const end = advance(engine, 0.2);
    expect(end.some((e) => e.type === 'victory')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('result');
    expect(snap.outcome).toBe('victory');
    expect(snap.survivedMs).toBeCloseTo(30_000, 0);
    expect(engine.getResult()).toMatchObject({ outcome: 'victory', lossReason: null });
  });

  it('开局前和结算后的输入不会被带入对局', () => {
    const engine = newEngine();
    engine.startRound(makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    engine.pressThrust();
    engine.setShieldHeld(true);
    advance(engine, DEFAULT_CONFIG.countdownMs / 1000);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.player.mode).toBe('idle');

    engine.setShieldHeld(false);
    engine.pressThrust();
    advance(engine, 0.01);
    expect(engine.getSnapshot().player.mode).toBe('thrust');
  });
});

describe('GameEngine 敌刺 → 举盾', () => {
  it('命中帧举盾：格挡成功、记 1 分并继续对局', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.2);
    engine.setShieldHeld(true);

    const events = advance(engine, THRUST_HIT - 0.2 + 0.05);
    expect(events.some((e) => e.type === 'enemy_strike' && e.blocked)).toBe(true);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.score).toEqual({ blocks: 1, counters: 0 });
    expect(snap.enemy.state).toBe('recover');
    expect(snap.enemy.result).toBe('blocked');

    engine.setShieldHeld(false);
    advance(engine, 29);
    expect(engine.getSnapshot().phase).toBe('result');
    expect(engine.getSnapshot().outcome).toBe('victory');
  });

  it('没举盾被刺中：一刀即败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));

    const events = advance(engine, THRUST_HIT - 0.05);
    expect(events.some((e) => e.type === 'player_hit')).toBe(false);

    const after = advance(engine, 0.1);
    const hit = after.find((e) => e.type === 'player_hit');
    expect(hit).toEqual({ type: 'player_hit', reason: 'impaled' });
    expect(after.some((e) => e.type === 'defeat')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('result');
    expect(snap.outcome).toBe('defeat');
    expect(snap.lossReason).toBe('impaled');
    expect(snap.survivedMs).toBeGreaterThan(THRUST_HIT * 1000 - 20);
    expect(snap.survivedMs).toBeLessThan(THRUST_HIT * 1000 + 20);
    expect(snap.score.blocks).toBe(0);
  });

  it('举盾过早松开仍会被刺中', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.2);
    engine.setShieldHeld(true);
    advance(engine, 0.4);
    engine.setShieldHeld(false);
    const events = advance(engine, 1.0);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });

  it('敌刺时出刀抢攻不成立，会被刺中', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.6);
    engine.pressThrust();
    const events = advance(engine, 0.8);
    expect(events.some((e) => e.type === 'counter_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });

  it('刺击后摇中即使按住盾，也要等收招结束才恢复格挡', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      enemy: { ...DEFAULT_CONFIG.enemy, thrustWindupMs: 900 },
    };
    const engine = newEngine(config);
    // 命中时刻 = 0.5 + 0.9 = 1.4
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: 0.5 }], config));
    advance(engine, 0.3);
    engine.setShieldHeld(true);
    engine.pressThrust(); // 刺空：0.3 按下，0.3 + 0.56 = 0.86 收招结束，仍在命中前
    advance(engine, 0.4); // t = 0.7，还在后摇里
    expect(engine.getSnapshot().player.mode).toBe('thrust');
    expect(engine.getSnapshot().player.blocking).toBe(false);

    const events = advance(engine, 0.9); // 命中时刻 1.4 时已经在举盾
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    expect(engine.getSnapshot().phase).toBe('playing');
    expect(engine.getSnapshot().score.blocks).toBe(1);
  });

  it('后摇还没结束时命中帧到来 → 来不及举盾', () => {
    const engine = newEngine();
    // 刺击命中 1.06
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.9);
    engine.setShieldHeld(true);
    engine.pressThrust(); // 0.9 按下，0.96 进入判定窗；收招到 1.46 才结束
    const events = advance(engine, 0.3);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });
});

describe('GameEngine 竖劈 → 刺击抢攻', () => {
  it('竖劈前摇中按刺击：抢攻成功、打断敌人并记 1 分', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.55); // 前摇已经开始（0.5 起手）
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    engine.pressThrust();

    const events = advance(engine, 0.15);
    expect(events.some((e) => e.type === 'counter_success' && e.attack === 'chop')).toBe(true);
    expect(events.some((e) => e.type === 'player_thrust_swing' && e.counter)).toBe(true);
    let snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.score).toEqual({ blocks: 0, counters: 1 });
    expect(snap.enemy.state).toBe('staggered');
    expect(snap.enemy.result).toBe('countered');

    // 原本的命中时刻过去后也不会受伤
    const after = advance(engine, 1.0);
    expect(after.some((e) => e.type === 'player_hit')).toBe(false);
    snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.enemy.state).toBe('idle');
  });

  it('前摇很早时就按刺击（猜早了）会刺空，竖劈落下时落败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.2);
    engine.pressThrust(); // 0.26 出刀，前摇 0.5 才开始，早了一截
    const events = advance(engine, 1.2);
    expect(events.some((e) => e.type === 'player_thrust_swing' && !e.counter)).toBe(true);
    expect(events.some((e) => e.type === 'counter_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'sliced')).toBe(true);
  });

  it('压线太晚按刺击：前摇还没结束就中刀', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, CHOP_HIT - 0.03);
    engine.pressThrust();
    const events = advance(engine, 0.2);
    expect(events.some((e) => e.type === 'counter_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'sliced')).toBe(true);
  });

  it('举盾吃竖劈：破防落败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.2);
    engine.setShieldHeld(true);
    const events = advance(engine, 1.2);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'shield_broken')).toBe(true);
    expect(engine.getSnapshot().lossReason).toBe('shield_broken');
    expect(engine.getSnapshot().score).toEqual({ blocks: 0, counters: 0 });
  });

  it('站着发呆吃竖劈：被劈中落败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    const events = advance(engine, 1.4);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'sliced')).toBe(true);
    expect(engine.getSnapshot().outcome).toBe('defeat');
  });

  it('举盾时点刺击可以无缝切到抢攻（盾仍按住也会自动收盾）', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.4);
    engine.setShieldHeld(true);
    advance(engine, 0.2); // 已经举盾
    engine.pressThrust(); // 按住盾的同时按刺击
    const events = advance(engine, 0.15);
    expect(events.some((e) => e.type === 'counter_success')).toBe(true);
    expect(engine.getSnapshot().score.counters).toBe(1);
  });

  it('刺击后摇期间连点被忽略，收招后才能再次出刀', () => {
    const engine = newEngine();
    startPlaying(engine, []);
    engine.pressThrust();
    const first = advance(engine, 0.1);
    expect(first.filter((e) => e.type === 'player_thrust_start')).toHaveLength(1);

    advance(engine, 0.2); // t = 0.3，还在后摇中（总时长 0.56）
    engine.pressThrust();
    const during = advance(engine, 0.1);
    expect(during.some((e) => e.type === 'player_thrust_start')).toBe(false);

    advance(engine, 0.2); // t = 0.6，收招已结束
    engine.pressThrust();
    const after = advance(engine, 0.05);
    expect(after.filter((e) => e.type === 'player_thrust_start')).toHaveLength(1);
  });
});

describe('GameEngine 整局与确定性', () => {
  it('连续应对刺击与竖劈，最终存活获胜', () => {
    const engine = newEngine();
    const timeline = makeTimeline([
      { type: 'thrust', startAt: 0.5 }, // hit 1.06
      { type: 'chop', startAt: 2.5 }, // hit 3.16
      { type: 'thrust', startAt: 4.5 }, // hit 5.06
    ]);
    startPlaying(engine, timeline);

    // 第一招：举盾
    advance(engine, 0.7);
    engine.setShieldHeld(true);
    advance(engine, 0.5);
    engine.setShieldHeld(false);

    // 第二招：竖劈抢攻
    advance(engine, 2.55 - 1.2);
    engine.pressThrust();
    advance(engine, 0.5);

    // 第三招：举盾
    advance(engine, 4.3 - 3.05);
    engine.setShieldHeld(true);
    advance(engine, 0.9);
    engine.setShieldHeld(false);

    advance(engine, 30);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('result');
    expect(snap.outcome).toBe('victory');
    expect(snap.score).toEqual({ blocks: 2, counters: 1 });
    expect(snap.lossReason).toBeNull();
  });

  it('同一时间线、同一输入序列得到一致的结果', () => {
    const run = () => {
      const engine = newEngine();
      startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
      advance(engine, 0.2);
      engine.setShieldHeld(true);
      advance(engine, 29);
      return { snap: engine.getSnapshot(), result: engine.getResult() };
    };
    expect(run()).toEqual(run());
  });

  it('结算后冻结时间，输入不再改变结果', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 2);
    expect(engine.getSnapshot().phase).toBe('result');
    const frozen = engine.getSnapshot();
    engine.pressThrust();
    engine.setShieldHeld(true);
    advance(engine, 3);
    const later = engine.getSnapshot();
    expect(later.elapsed).toBe(frozen.elapsed);
    expect(later.outcome).toBe('defeat');
    expect(later.score).toEqual(frozen.score);
  });
});

describe('GameEngine 失败后复活（激励视频）', () => {
  it('复活保留已坚持时间与得分，并从当前时间继续剩余对局', () => {
    const engine = newEngine();
    startPlaying(
      engine,
      makeTimeline([
        { type: 'thrust', startAt: 0.5 }, // 命中 1.06 → 首次落败
        { type: 'thrust', startAt: 2.5 }, // 命中 3.06 → 复活后举盾格挡
      ]),
    );
    advance(engine, 1.2);
    const defeated = engine.getSnapshot();
    expect(defeated.phase).toBe('result');
    expect(defeated.outcome).toBe('defeat');
    expect(defeated.elapsed).toBeCloseTo(THRUST_HIT, 1);

    expect(engine.reviveFromDefeat()).toBe(true);
    const revived = engine.getSnapshot();
    expect(revived.phase).toBe('playing');
    expect(revived.outcome).toBeNull();
    expect(revived.lossReason).toBeNull();
    expect(revived.elapsed).toBeCloseTo(defeated.elapsed, 5);
    expect(revived.score).toEqual(defeated.score);

    // 继续到第二招：举盾格挡成功
    advance(engine, 1.1);
    engine.setShieldHeld(true);
    const events = advance(engine, 1.0);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    expect(engine.getSnapshot().score.blocks).toBe(1);
    expect(engine.getSnapshot().phase).toBe('playing');

    // 撑满剩余的 30 秒总时长即可获胜
    engine.setShieldHeld(false);
    advance(engine, 30);
    const final = engine.getSnapshot();
    expect(final.phase).toBe('result');
    expect(final.outcome).toBe('victory');
    expect(final.survivedMs).toBeCloseTo(30_000, 0);
  });

  it('只有失败结算状态才能复活，且复活后再次落败不会重复复活', () => {
    const engine = newEngine();
    expect(engine.reviveFromDefeat()).toBe(false);

    startPlaying(
      engine,
      makeTimeline([
        { type: 'thrust', startAt: THRUST_START },
        { type: 'thrust', startAt: 2.5 },
      ]),
    );
    expect(engine.reviveFromDefeat()).toBe(false);

    advance(engine, 1.2);
    expect(engine.reviveFromDefeat()).toBe(true);
    // 复活后不举盾，下一招再次落败
    advance(engine, 2.2);
    const second = engine.getSnapshot();
    expect(second.phase).toBe('result');
    expect(second.outcome).toBe('defeat');
    expect(engine.reviveFromDefeat()).toBe(true);

    // 胜利结算不允许复活
    const winner = newEngine();
    startPlaying(winner, makeTimeline([]));
    advance(winner, 30);
    expect(winner.getSnapshot().outcome).toBe('victory');
    expect(winner.reviveFromDefeat()).toBe(false);
  });
});
