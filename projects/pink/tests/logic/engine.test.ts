import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../../assets/scripts/config';
import { applyRoundOptions } from '../../assets/scripts/game/difficulty';
import { GameEngine } from '../../assets/scripts/game/engine';
import { createRng } from '../../assets/scripts/game/rng';
import { generateTimeline } from '../../assets/scripts/game/timeline';
import type { AttackEvent, AttackType, EngineEvent } from '../../assets/scripts/game/types';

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

/** 默认配置：刺击与竖劈前摇均为 0.56s，命中 1.06s */
const THRUST_START = 0.5;
const THRUST_HIT = 1.06;
const CHOP_START = 0.5;
const CHOP_HIT = 1.06;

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
    engine.pressShield();
    advance(engine, DEFAULT_CONFIG.countdownMs / 1000);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.player.mode).toBe('idle');

    engine.pressThrust();
    advance(engine, 0.01);
    expect(engine.getSnapshot().player.mode).toBe('thrust');
  });
});

describe('GameEngine 敌刺 → 举盾动作', () => {
  it('判定窗内命中：格挡成功、记 1 分并继续对局', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.75); // 命中 1.06：距命中 0.31s，落在举盾判定窗 [0.10, 0.50] 内
    engine.pressShield();

    const events = advance(engine, THRUST_HIT - 0.75 + 0.05);
    expect(events.some((e) => e.type === 'enemy_strike' && e.blocked)).toBe(true);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.score).toEqual({ blocks: 1, counters: 0 });
    expect(snap.enemy.state).toBe('recover');
    expect(snap.enemy.result).toBe('blocked');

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

  it('举盾判定全量：按下即格挡并持续整段动作（前摇/收招只是动作表现），结束后回到 idle', () => {
    const engine = newEngine();
    startPlaying(engine, []);
    engine.pressShield();

    advance(engine, 0.05); // 抬盾前摇中（< 0.10）也算格挡
    let snap = engine.getSnapshot();
    expect(snap.player.mode).toBe('shield');
    expect(snap.player.blocking).toBe(true);
    expect(snap.player.shield).not.toBeNull();
    expect(snap.player.shield!.active).toBe(true);
    expect(snap.player.shield!.startup).toBeCloseTo(0.1, 10);
    expect(snap.player.shield!.activeEnd).toBeCloseTo(0.5, 10);
    expect(snap.player.shield!.total).toBeCloseTo(0.66, 10);

    advance(engine, 0.1); // t=0.15：动作进行中
    snap = engine.getSnapshot();
    expect(snap.player.mode).toBe('shield');
    expect(snap.player.blocking).toBe(true);
    expect(snap.player.shield!.active).toBe(true);

    advance(engine, 0.4); // t=0.55：落盾收招中仍算格挡
    snap = engine.getSnapshot();
    expect(snap.player.mode).toBe('shield');
    expect(snap.player.blocking).toBe(true);

    advance(engine, 0.15); // t=0.70：总时长 0.66 已结束
    snap = engine.getSnapshot();
    expect(snap.player.mode).toBe('idle');
    expect(snap.player.blocking).toBe(false);
    expect(snap.player.shield).toBeNull();
  });

  it('按得太早（举盾动作在命中帧前已结束）挡不住', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, 0.3); // 距命中 0.76s > 举盾动作总时长 0.66s
    engine.pressShield();
    const events = advance(engine, 1.2);
    expect(events.some((e) => e.type === 'block_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });

  it('命中前一刻点按也能格挡（手跟脑：按下即判定，不被前摇拖慢）', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(engine, THRUST_HIT - 0.02);
    engine.pressShield();
    const events = advance(engine, 0.3);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    expect(engine.getSnapshot().phase).toBe('playing');
  });

  it('动作结束边界：距命中 0.64s 按下仍可格挡（<= 总时长 0.66s），按 0.70s 前按下则挡不住', () => {
    const ok = newEngine();
    startPlaying(ok, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(ok, THRUST_HIT - 0.64);
    ok.pressShield();
    expect(advance(ok, 0.8).some((e) => e.type === 'block_success')).toBe(true);

    const miss = newEngine();
    startPlaying(miss, makeTimeline([{ type: 'thrust', startAt: THRUST_START }]));
    advance(miss, THRUST_HIT - 0.7);
    miss.pressShield();
    expect(advance(miss, 0.9).some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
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

  it('一直按着不再格挡：只触发一次举盾动作，判定窗过后下一记刺击挡不住', () => {
    const engine = newEngine();
    startPlaying(
      engine,
      makeTimeline([
        { type: 'thrust', startAt: 0.5 }, // 命中 1.06
        { type: 'thrust', startAt: 2.5 }, // 命中 3.06
      ]),
    );
    advance(engine, 0.75);
    engine.pressShield(); // 挡住第一刀
    const first = advance(engine, 1.0); // t=1.75：动作 1.41 已结束，不再举盾
    expect(first.some((e) => e.type === 'block_success')).toBe(true);
    expect(engine.getSnapshot().score.blocks).toBe(1);
    expect(engine.getSnapshot().player.mode).toBe('idle');

    const later = advance(engine, 2.0); // 第二刀命中 3.06 时没有举盾
    expect(later.some((e) => e.type === 'block_success')).toBe(false);
    expect(later.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });

  it('收招结束前连点盾不会开启第二次动作，也不会缓存到动作结束后', () => {
    const engine = newEngine();
    startPlaying(
      engine,
      makeTimeline([
        { type: 'thrust', startAt: 0.5 },
        { type: 'thrust', startAt: 2.5 },
      ]),
    );
    advance(engine, 0.75);
    engine.pressShield(); // 0.75 开始，1.41 结束
    advance(engine, 0.4); // t=1.15，动作中
    engine.pressShield(); // 忽略
    advance(engine, 0.2); // t=1.35，收招中
    engine.pressShield(); // 忽略
    advance(engine, 0.3); // t=1.65，动作已结束
    const snap = engine.getSnapshot();
    expect(snap.score.blocks).toBe(1);
    expect(snap.player.mode).toBe('idle');
    expect(snap.player.blocking).toBe(false);

    const later = advance(engine, 2.0); // 第二刀命中 3.06：没有新点按就不格挡
    expect(later.some((e) => e.type === 'block_success')).toBe(false);
    expect(later.some((e) => e.type === 'player_hit' && e.reason === 'impaled')).toBe(true);
  });

  it('刺击动作期间按盾被忽略且不缓存，刺击结束也不会自动举盾', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      enemy: { ...DEFAULT_CONFIG.enemy, thrustWindupMs: 900 },
    };
    const engine = newEngine(config);
    // 命中时刻 = 0.5 + 0.9 = 1.4
    startPlaying(engine, makeTimeline([{ type: 'thrust', startAt: 0.5 }], config));
    advance(engine, 0.5);
    engine.pressThrust(); // 0.5 按下：0.56 出刀，1.06 动作结束
    advance(engine, 0.1); // t=0.6，刺击动作中
    engine.pressShield(); // 被忽略
    advance(engine, 0.6); // t=1.2，刺击已结束；不缓存所以没在举盾
    const snap = engine.getSnapshot();
    expect(snap.player.mode).toBe('idle');
    expect(snap.player.blocking).toBe(false);

    const events = advance(engine, 0.4); // 命中 1.4 时没有格挡
    expect(events.some((e) => e.type === 'block_success')).toBe(false);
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

  it('抢攻成功后踉跄缩短（200ms），下劈被取消且下一招按原休息间隔提前到来', () => {
    const engine = newEngine();
    startPlaying(
      engine,
      makeTimeline([
        { type: 'chop', startAt: 0.5 }, // 前摇 0.56：命中 1.06，收招结束 1.48
        { type: 'thrust', startAt: 2.5 }, // 原间隔 2.5 - 1.48 = 1.02
      ]),
    );
    advance(engine, 0.55);
    engine.pressThrust();
    let events = advance(engine, 0.05);
    expect(events.some((e) => e.type === 'counter_success')).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');

    // 踉跄从抢攻成功时刻起算：200ms 后结束（而不是等到原命中+320ms）
    advance(engine, 0.1);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    advance(engine, 0.1);
    expect(engine.getSnapshot().enemy.state).toBe('idle');

    // 下一招提前：新起手 = 抢攻时刻 + 0.2s 踉跄 + 原间隔 1.02s（原为 2.5s）
    const shifted = engine.getTimeline()[1];
    // 抢攻约在 0.558s 生效 → 新起手 ≈ 0.558 + 0.2 + 1.02 = 1.778s
    expect(shifted.startAt).toBeCloseTo(0.5583 + 0.2 + 1.02, 2);
    expect(shifted.hitAt - shifted.startAt).toBeCloseTo(0.56, 10);
    expect(engine.getTimeline()[1].startAt).toBeLessThan(2.5);
    // 前摇保持 0.56s 不被压缩
    expect(shifted.hitAt).toBeCloseTo(shifted.startAt + 0.56, 10);

    // 提前后的下一招仍可正常举盾格挡
    advance(engine, shifted.hitAt - 0.3 - engine.getSnapshot().elapsed);
    engine.pressShield();
    events = advance(engine, 0.8);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
  });

  it('多次抢攻只提前各自下一招，不累计前移后续时间线（回合末尾不会空窗）', () => {
    const engine = newEngine();
    startPlaying(
      engine,
      makeTimeline([
        { type: 'chop', startAt: 0.5 }, // 抢攻 → 第 2 招提前到 0.5583 + 0.2 + 0.52
        { type: 'chop', startAt: 2.0 }, // 收招 1.48，原间隔 0.52
        { type: 'thrust', startAt: 4.5 },
        { type: 'thrust', startAt: 6.5 },
      ]),
    );
    advance(engine, 0.55);
    engine.pressThrust();
    advance(engine, 0.05);
    let tl = engine.getTimeline();
    expect(tl[1].startAt).toBeCloseTo(0.5583 + 0.2 + 0.52, 2);
    // 第 3、4 招保持原定时间（旧实现会把后面整条时间线一起前移）
    expect(tl[2].startAt).toBeCloseTo(4.5, 10);
    expect(tl[3].startAt).toBeCloseTo(6.5, 10);

    // 第 2 招（已被提前的竖劈）起手后再次抢攻：只把第 3 招提前一次，第 4 招仍保持原定时间
    advance(engine, 1.29 - engine.getSnapshot().elapsed);
    engine.pressThrust();
    advance(engine, 0.05);
    tl = engine.getTimeline();
    expect(tl[1].startAt).toBeCloseTo(1.2783, 2);
    expect(tl[2].startAt).toBeLessThan(4.0);
    expect(tl[2].startAt).toBeGreaterThan(3.6);
    expect(tl[3].startAt).toBeCloseTo(6.5, 10);
  });

  it('刺击按早了但动作结束前竖劈起手：仍抢攻成功（判定全量：前摇/收招期间都算）', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.2);
    engine.pressThrust(); // 动作约 0.2–0.76，竖劈 0.5 起手仍在动作内
    const events = advance(engine, 1.2);
    expect(events.some((e) => e.type === 'counter_success')).toBe(true);
    expect(events.some((e) => e.type === 'player_hit')).toBe(false);
    expect(engine.getSnapshot().score.counters).toBe(1);
  });

  it('刺击动作完全结束后竖劈才起手：刺空落败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: 1.5 }]));
    advance(engine, 0.2);
    engine.pressThrust(); // 动作约 0.2–0.76，竖劈 1.5 起手
    const events = advance(engine, 2.2);
    expect(events.some((e) => e.type === 'player_thrust_swing' && !e.counter)).toBe(true);
    expect(events.some((e) => e.type === 'counter_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'sliced')).toBe(true);
  });

  it('压线点刺击：命中帧前按下即抢攻成功（不被刺击前摇拖慢）', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, CHOP_HIT - 0.01);
    engine.pressThrust();
    const events = advance(engine, 0.2);
    expect(events.some((e) => e.type === 'counter_success')).toBe(true);
    expect(events.some((e) => e.type === 'player_hit')).toBe(false);
    expect(engine.getSnapshot().phase).toBe('playing');
  });

  it('举盾吃竖劈：判定窗内也算破防落败', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.7); // 竖劈命中 1.06：距命中 0.36s，举盾动作 0.66s 覆盖命中帧（整段格挡）
    engine.pressShield();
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

  it('举盾动作期间点刺击被忽略，不能盾切刺（对竖劈只能破防）', () => {
    const engine = newEngine();
    startPlaying(engine, makeTimeline([{ type: 'chop', startAt: CHOP_START }]));
    advance(engine, 0.7); // 距竖劈命中 0.36s，举盾动作 0.66s 覆盖命中帧（整段格挡）
    engine.pressShield();
    advance(engine, 0.05); // 举盾动作中
    engine.pressThrust(); // 被忽略，不取消举盾、不缓存
    const events = advance(engine, 0.6);
    expect(events.some((e) => e.type === 'player_thrust_start')).toBe(false);
    expect(events.some((e) => e.type === 'counter_success')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit' && e.reason === 'shield_broken')).toBe(true);
    expect(engine.getSnapshot().lossReason).toBe('shield_broken');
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

describe('GameEngine 经典模式整局时间线不被抢攻拉空', () => {
  it('普通 30s 多次抢攻后，最后一招仍接近原定时间（不会最后几秒不出招）', () => {
    const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', 30, 'classic');
    for (let seed = 1; seed <= 6; seed++) {
      const events = generateTimeline(config, createRng(seed));
      const origLast = events[events.length - 1];
      const engine = newEngine(config);
      engine.startRound(events.map((e) => ({ ...e })));
      const dt = 1 / 240;
      let counters = 0;
      for (let i = 0; i < 240 * 40 && engine.getSnapshot().phase !== 'result'; i++) {
        const snap = engine.getSnapshot();
        if (snap.phase === 'playing') {
          if (snap.enemy.state === 'windup' && snap.enemy.attack === 'chop' && snap.player.thrust === null) {
            engine.pressThrust();
          }
          if (
            snap.enemy.state === 'windup' &&
            snap.enemy.attack === 'thrust' &&
            snap.enemy.hitAt - snap.elapsed <= 0.3 &&
            snap.player.shield === null
          ) {
            engine.pressShield();
          }
        }
        engine.step(dt);
        for (const ev of engine.drainEvents()) if (ev.type === 'counter_success') counters += 1;
      }
      const snap = engine.getSnapshot();
      const tl = engine.getTimeline();
      const last = tl[tl.length - 1];
      expect(snap.outcome, `seed ${seed}`).toBe('victory');
      expect(counters, `seed ${seed}`).toBeGreaterThan(0);
      // 末招最多只被前一次抢攻提前一次（不到 1s），旧实现会累计前移数秒
      expect(last.hitAt, `seed ${seed}`).toBeGreaterThanOrEqual(origLast.hitAt - 0.85);
      expect(config.roundDurationMs / 1000 - last.endAt, `seed ${seed}`).toBeLessThanOrEqual(3.0);
    }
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

    // 第一招（刺击命中 1.06）：0.75 点按举盾，距命中 0.31s 落在判定窗内
    advance(engine, 0.75);
    engine.pressShield();
    advance(engine, 2.55 - 0.75);

    // 第二招（竖劈 2.5 起手、3.06 命中）：2.55 点刺击抢攻
    engine.pressThrust();
    advance(engine, 2.8 - 2.55);

    // 抢攻后下劈被取消、下一招（第三招刺击）按原休息间隔提前到约 3.78 起手 / 4.34 命中
    advance(engine, 4.2 - 2.8);
    engine.pressShield();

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
      advance(engine, 0.75);
      engine.pressShield();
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
    engine.pressShield();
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

    // 继续到第二招（命中 3.06）：在 elapsed=2.75 时点按举盾（距命中 0.31s）
    advance(engine, 2.75 - engine.getSnapshot().elapsed);
    engine.pressShield();
    const events = advance(engine, 1.0);
    expect(events.some((e) => e.type === 'block_success')).toBe(true);
    expect(engine.getSnapshot().score.blocks).toBe(1);
    expect(engine.getSnapshot().phase).toBe('playing');

    // 撑满剩余的 30 秒总时长即可获胜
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
