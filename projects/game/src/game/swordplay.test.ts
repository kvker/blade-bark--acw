import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../config';
import { createRng } from './rng';
import { SwordplayEngine } from './swordplay';
import { generateSwordplayTimeline } from './timeline';
import {
  SWORD_ATTACK_DIRECTION,
  SWORD_ATTACK_TYPES,
  SWORD_ATTACK_WEAPON,
  SWORDPLAY_BLADE_ATTACKS,
  SWORDPLAY_SHIELD_ATTACKS,
  isShieldDefense,
} from './types';
import type { AttackEvent, AttackType, EngineEvent } from './types';

function makeEvent(type: AttackType, startAt: number, config: GameConfig = DEFAULT_CONFIG): AttackEvent {
  const windup = config.swordplay.windupMs / 1000;
  const recovery = config.swordplay.recoveryMs / 1000;
  const hitAt = startAt + windup;
  return { index: 0, type, startAt, hitAt, endAt: hitAt + recovery, windup, recovery };
}

function advance(engine: SwordplayEngine, seconds: number): EngineEvent[] {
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

function startPlaying(engine: SwordplayEngine, timeline: AttackEvent[]): EngineEvent[] {
  engine.startRound(timeline);
  return advance(engine, DEFAULT_CONFIG.countdownMs / 1000);
}

/** 默认剑斗时间线：第一招 0.5s 起手、1.06s 命中（前摇 560ms）。 */
const FIRST_START = 0.5;
const FIRST_HIT = 1.06;

describe('剑斗模式：方向、武器分类与时间线', () => {
  it('6 种招式与化解方向/武器：剑招（短刀）竖劈↑ 左斜劈↖ 右斜劈↗；盾招（盾牌）刺击→ 左下斜扫↙ 右下斜扫↘', () => {
    expect(SWORD_ATTACK_TYPES).toEqual(['thrust', 'chop', 'diagLeft', 'diagRight', 'sweepLeft', 'sweepRight']);
    expect(SWORD_ATTACK_DIRECTION).toEqual({
      thrust: 'right',
      chop: 'up',
      diagLeft: 'upLeft',
      diagRight: 'upRight',
      sweepLeft: 'downLeft',
      sweepRight: 'downRight',
    });
    expect(SWORD_ATTACK_WEAPON).toEqual({
      chop: 'blade',
      diagLeft: 'blade',
      diagRight: 'blade',
      thrust: 'shield',
      sweepLeft: 'shield',
      sweepRight: 'shield',
    });
    expect([...SWORDPLAY_BLADE_ATTACKS]).toEqual(['chop', 'diagLeft', 'diagRight']);
    expect([...SWORDPLAY_SHIELD_ATTACKS]).toEqual(['thrust', 'sweepLeft', 'sweepRight']);
    expect(isShieldDefense('thrust')).toBe(true);
    expect(isShieldDefense('sweepLeft')).toBe(true);
    expect(isShieldDefense('sweepRight')).toBe(true);
    expect(isShieldDefense('chop')).toBe(false);
    expect(isShieldDefense('diagLeft')).toBe(false);
    expect(isShieldDefense('diagRight')).toBe(false);
  });

  it('出招先 50/50 抽剑/盾：多种子大样本下剑招/盾招各约一半，类内 3 招均匀', () => {
    let blade = 0;
    let shield = 0;
    const perType: Record<string, number> = {};
    for (let seed = 1; seed <= 40; seed++) {
      const timeline = generateSwordplayTimeline(DEFAULT_CONFIG, createRng(seed * 7919));
      for (const ev of timeline) {
        perType[ev.type] = (perType[ev.type] ?? 0) + 1;
        if (SWORD_ATTACK_WEAPON[ev.type] === 'blade') blade += 1;
        else shield += 1;
      }
    }
    const total = blade + shield;
    expect(total).toBe(40 * DEFAULT_CONFIG.swordplay.attackCount);
    expect(blade / total).toBeGreaterThan(0.45);
    expect(blade / total).toBeLessThan(0.55);
    // 类内等概率：每种招式约占总量的 1/6
    for (const type of SWORD_ATTACK_TYPES) {
      expect(perType[type] / total).toBeGreaterThan(0.13);
      expect(perType[type] / total).toBeLessThan(0.2);
    }
  });

  it('generateSwordplayTimeline 生成招式池：6 招均出现、前摇 560 / 收招 420、间隔 650–1250ms', () => {
    const timeline = generateSwordplayTimeline(DEFAULT_CONFIG, createRng(12345));
    expect(timeline).toHaveLength(DEFAULT_CONFIG.swordplay.attackCount);
    const types = new Set(timeline.map((e) => e.type));
    expect([...types].sort()).toEqual([...SWORD_ATTACK_TYPES].sort());
    expect(timeline[0].startAt).toBeGreaterThanOrEqual(0.9 - 1e-9);
    expect(timeline[0].startAt).toBeLessThanOrEqual(1.4 + 1e-9);
    for (let i = 0; i < timeline.length; i++) {
      const ev = timeline[i];
      expect(ev.hitAt - ev.startAt).toBeCloseTo(0.56, 9);
      expect(ev.endAt - ev.hitAt).toBeCloseTo(0.42, 9);
      if (i > 0) {
        const gap = ev.startAt - timeline[i - 1].endAt;
        expect(gap).toBeGreaterThanOrEqual(0.65 - 1e-9);
        expect(gap).toBeLessThanOrEqual(1.25 + 1e-9);
      }
    }
  });
});

describe('剑斗模式：化解判定三档', () => {
  it('精准窗口内滑对方向 → 精准化解 + 敌人硬直', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('thrust', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('right', 'shield');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect' && e.attack === 'thrust')).toBe(true);
    expect(events.some((e) => e.type === 'enemy_staggered')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.enemy.state).toBe('staggered');
    expect(snap.swordplay?.parries).toBe(1);
    expect(snap.swordplay?.hearts).toBe(3);
    expect(snap.swordplay?.staggerRemaining).toBeCloseTo(1.8, 1);
  });

  it('命中后 graceMs 内滑对仍算精准化解', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('sweepLeft', FIRST_START)]);
    advance(engine, FIRST_HIT + 0.03);
    engine.swipe('downLeft', 'shield');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    expect(engine.getSnapshot().swordplay?.hearts).toBe(3);
  });

  it('普通窗口（偏早）滑对方向 → 普通化解，不硬直、不掉心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagLeft', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.3);
    engine.swipe('upLeft', 'blade');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'normal' && e.attack === 'diagLeft')).toBe(true);
    expect(events.some((e) => e.type === 'enemy_staggered')).toBe(false);
    const snap = engine.getSnapshot();
    expect(snap.enemy.state).toBe('recover');
    expect(snap.swordplay?.hearts).toBe(3);
    expect(snap.swordplay?.blocks).toBe(1);
    // 普通化解后继续推进也不会被这一刀打中
    const later = advance(engine, 0.6);
    expect(later.some((e) => e.type === 'sword_damage')).toBe(false);
  });

  it('太早滑对方向 → 空挥不化解，冷却后可再滑并精准化解', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('chop', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.5);
    engine.swipe('up', 'blade');
    const early = advance(engine, 1 / 120);
    expect(early.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === false)).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    advance(engine, 0.4);
    engine.swipe('up', 'blade');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
  });

  it('方向错 → 空挥（wrong=true），到命中帧掉 1 心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagRight', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upLeft', 'blade');
    const wrong = advance(engine, 1 / 120);
    expect(wrong.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === true && e.reason === 'direction')).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    const hit = advance(engine, 0.2);
    expect(hit.some((e) => e.type === 'sword_damage' && e.hearts === 2 && e.attack === 'diagRight')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.swordplay?.hearts).toBe(2);
    expect(snap.enemy.state).toBe('recover');
  });

  it('方向对但用错手（盾招从左起手）→ 拦截失败（reason=weapon），到命中帧掉 1 心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('thrust', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('right', 'blade'); // 方向对（→），但起手用的是短刀（应右手盾）
    const wrong = advance(engine, 1 / 120);
    expect(wrong.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === true && e.reason === 'weapon')).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    expect(engine.getSnapshot().swordplay?.hearts).toBe(3);
    const hit = advance(engine, 0.2);
    expect(hit.some((e) => e.type === 'sword_damage' && e.hearts === 2 && e.attack === 'thrust')).toBe(true);
    expect(engine.getSnapshot().swordplay?.parries).toBe(0);
    expect(engine.getSnapshot().swordplay?.blocks).toBe(0);
  });

  it('剑招必须左起手（blade）才化解：用盾（shield）+ 方向对 → 失败掉心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagRight', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upRight', 'shield'); // 方向对（↗），但起手用的是盾（应左手短刀）
    const wrong = advance(engine, 1 / 120);
    expect(wrong.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === true && e.reason === 'weapon')).toBe(true);
    const hit = advance(engine, 0.2);
    expect(hit.some((e) => e.type === 'sword_damage' && e.hearts === 2)).toBe(true);
  });

  it('剑招从左起手 + 方向对 = 精准化解（竖劈↖/↗/↑ 三种剑招）', () => {
    for (const [type, dir] of [
      ['chop', 'up'],
      ['diagLeft', 'upLeft'],
      ['diagRight', 'upRight'],
    ] as const) {
      const engine = new SwordplayEngine(DEFAULT_CONFIG);
      startPlaying(engine, [makeEvent(type, FIRST_START)]);
      advance(engine, FIRST_HIT - 0.1);
      engine.swipe(dir, 'blade');
      const evs = advance(engine, 1 / 120);
      expect(evs.some((e) => e.type === 'sword_parry' && e.grade === 'perfect' && e.attack === type && e.weapon === 'blade')).toBe(true);
      expect(engine.getSnapshot().enemy.state).toBe('staggered');
    }
  });

  it('盾招从右起手 + 方向对 = 精准化解（刺击→/左下↙/右下↘ 三种盾招）', () => {
    for (const [type, dir] of [
      ['thrust', 'right'],
      ['sweepLeft', 'downLeft'],
      ['sweepRight', 'downRight'],
    ] as const) {
      const engine = new SwordplayEngine(DEFAULT_CONFIG);
      startPlaying(engine, [makeEvent(type, FIRST_START)]);
      advance(engine, FIRST_HIT - 0.1);
      engine.swipe(dir, 'shield');
      const evs = advance(engine, 1 / 120);
      expect(evs.some((e) => e.type === 'sword_parry' && e.grade === 'perfect' && e.attack === type && e.weapon === 'shield')).toBe(true);
      expect(engine.getSnapshot().enemy.state).toBe('staggered');
      const def = engine.getSnapshot().swordplay?.defense;
      expect(def?.weapon).toBe('shield');
      expect(def?.kind).toBe('block');
    }
  });

  it('完全不操作到命中帧 → 掉 1 心，连续 3 次掉光失败', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      swordplay: { ...DEFAULT_CONFIG.swordplay, gapMinMs: 100, gapMaxMs: 100 },
    };
    const engine = new SwordplayEngine(config);
    startPlaying(engine, [makeEvent('thrust', 0.1, config), makeEvent('chop', 1.2, config), makeEvent('sweepLeft', 2.3, config)]);
    const events = advance(engine, 3.2);
    const damages = events.filter((e) => e.type === 'sword_damage');
    expect(damages).toHaveLength(3);
    expect(events.some((e) => e.type === 'defeat')).toBe(true);
    expect(engine.getSnapshot().phase).toBe('result');
    expect(engine.getResult()?.outcome).toBe('defeat');
    expect(engine.reviveFromDefeat()).toBe(false);
  });
});

describe('剑斗模式：硬直连斩与胜负', () => {
  it('非硬直期间点击按键不造成伤害', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('thrust', FIRST_START)]);
    advance(engine, 0.4);
    engine.pressThrust();
    engine.pressShield();
    advance(engine, 0.1);
    expect(engine.getSnapshot().swordplay?.enemyHp).toBe(10);
  });

  it('每次硬直只能攻击 1 次：首次点击掉 1 格血后硬直立即结束，后续点击无效，敌人短收招后恢复并进入下一招', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('thrust', FIRST_START), makeEvent('chop', 3.2)]);
    const originalSecondStart = engine.getTimeline()[1].startAt;
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('right', 'shield');
    let evs = advance(engine, 1 / 120);
    expect(evs.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    const swipeAt = engine.getSnapshot().elapsed;

    engine.pressThrust(); // 左键 = 短刀连斩，1 次攻击
    const attackAt = swipeAt;
    evs = advance(engine, 1 / 120);
    expect(evs.some((e) => e.type === 'sword_combo_hit' && e.hits === 1 && e.damage === 1 && e.enemyHp === 9)).toBe(true);
    expect(evs.some((e) => e.type === 'enemy_stagger_end')).toBe(true);
    let snap = engine.getSnapshot();
    expect(snap.swordplay?.enemyHp).toBe(9);
    expect(snap.swordplay?.strikes).toBe(1);
    expect(snap.enemy.state).toBe('recover'); // 硬直已立即结束
    // 被打断的招式清零：表现层据此播「敌人受击后仰」，而不是沿用被化解招式的出招姿态（否则看起来像敌人打中玩家）
    expect(snap.enemy.attack).toBeNull();
    expect(snap.enemy.variant).toBe('normal');
    expect(snap.enemy.result).toBe('countered');
    expect(snap.swordplay?.strike).toMatchObject({ kind: 'slash' });
    expect(snap.swordplay?.strike!.elapsed).toBeGreaterThanOrEqual(0);
    expect(snap.swordplay?.strike!.elapsed).toBeLessThan(snap.swordplay!.strike!.total);
    // 玩家侧不进入受击：仍处于 playing、无 flinch（心数不变）且不再处于 defense 化解动作
    expect(snap.phase).toBe('playing');
    expect(snap.swordplay?.hearts).toBe(3);
    expect(snap.swordplay?.defense).toBeNull();

    // 同一次硬直里再点左右键均无效（不再掉血）
    engine.pressShield();
    evs = advance(engine, 0.1);
    engine.pressThrust();
    evs = evs.concat(advance(engine, 0.1));
    expect(evs.some((e) => e.type === 'sword_combo_hit')).toBe(false);
    snap = engine.getSnapshot();
    expect(snap.swordplay?.enemyHp).toBe(9);
    expect(snap.swordplay?.strikes).toBe(1);
    expect(snap.swordplay?.comboHits).toBe(0);

    // 下一招被提前：从攻击时刻 + postBlockRecoveryMs + 原始间隔 起手（早于等硬直自然结束）
    const nextGap = originalSecondStart - (FIRST_START + 0.56 + 0.42); // 原时间线第一刀 endAt → 第二招 startAt 的间隔
    const expectedSecondStart = attackAt + DEFAULT_CONFIG.swordplay.postBlockRecoveryMs / 1000 + nextGap;
    const second = engine.getTimeline()[1];
    expect(Math.abs(second.startAt - expectedSecondStart)).toBeLessThan(0.02);
    // 比「等硬直自然结束再顺延」的下一起手（swipeAt + staggerMs + gap）明显更早
    expect(second.startAt).toBeLessThan(swipeAt + DEFAULT_CONFIG.swordplay.staggerMs / 1000 + nextGap - 0.5);
    // 后续招式彼此间隔保持
    expect(second.type).toBe('chop');

    // 推进到下一招起手：敌人恢复并进入下一招前摇
    advance(engine, Math.max(0, second.startAt - snap.elapsed) + 0.02);
    snap = engine.getSnapshot();
    expect(snap.enemy.state).toBe('windup');
    expect(snap.enemy.attack).toBe('chop');
  });

  it('硬直内点击右键（盾击）同样只算 1 次攻击：掉 1 格血、硬直立即结束', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagLeft', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upLeft', 'blade');
    advance(engine, 1 / 120);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    engine.pressShield();
    const evs = advance(engine, 1 / 120);
    expect(evs.some((e) => e.type === 'sword_combo_hit' && e.kind === 'bash' && e.enemyHp === 9)).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.swordplay?.enemyHp).toBe(9);
    expect(snap.swordplay?.strikes).toBe(1);
    expect(snap.enemy.state).toBe('recover');
    expect(snap.enemy.attack).toBeNull(); // 被打断的招式清零（受击后仰）
    expect(snap.enemy.result).toBe('countered');
    expect(snap.swordplay?.strike).toMatchObject({ kind: 'bash' });
    // 再点无效
    engine.pressShield();
    advance(engine, 0.2);
    expect(engine.getSnapshot().swordplay?.enemyHp).toBe(9);
    expect(engine.getSnapshot().swordplay?.strikes).toBe(1);
  });

  it('打空敌人血量 → 立即获胜，结算含剑斗数据', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      swordplay: { ...DEFAULT_CONFIG.swordplay, enemyHp: 1 },
    };
    const engine = new SwordplayEngine(config);
    startPlaying(engine, [makeEvent('diagRight', FIRST_START), makeEvent('thrust', 3.0, config)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upRight', 'blade');
    let events: EngineEvent[] = advance(engine, 0.02);
    engine.pressThrust(); // 硬直内 1 次攻击 → 打空 1 格血获胜
    events = events.concat(advance(engine, 0.05));
    expect(events.some((e) => e.type === 'victory')).toBe(true);
    const result = engine.getResult();
    expect(result?.outcome).toBe('victory');
    expect(result?.swordplay).toMatchObject({ enemyHp: 0, enemyMaxHp: 1, hearts: 3, parries: 1, strikes: 1, damageDealt: 1 });
    expect(engine.getSnapshot().phase).toBe('result');
  });

  it('精准化解/硬直结束后，后续时间线顺延且保持原始间隔与招式顺序', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    const timeline = generateSwordplayTimeline(DEFAULT_CONFIG, createRng(7));
    startPlaying(engine, timeline);
    const first = timeline[0];
    const second = timeline[1];
    // 等第一招起手，再推进到精准窗口内
    advance(engine, first.startAt + 0.01);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    advance(engine, Math.max(0, first.hitAt - 0.1 - (first.startAt + 0.01)));
    const swipeAt = engine.getSnapshot().elapsed;
    const required = SWORD_ATTACK_DIRECTION[first.type];
    engine.swipe(required, SWORD_ATTACK_WEAPON[first.type]);
    const evs = advance(engine, 1 / 120);
    expect(evs.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    const shifted = engine.getTimeline();
    const staggerEnd = swipeAt + DEFAULT_CONFIG.swordplay.staggerMs / 1000;
    const origGap = second.startAt - first.endAt;
    expect(shifted[1].startAt).toBeGreaterThanOrEqual(staggerEnd + origGap - 0.02);
    expect(shifted[1].type).toBe(second.type);
    expect(shifted[2].startAt - shifted[1].endAt).toBeCloseTo(timeline[2].startAt - timeline[1].endAt, 6);
  });
});
