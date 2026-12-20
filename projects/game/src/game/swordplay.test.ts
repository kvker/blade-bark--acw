import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../config';
import { createRng } from './rng';
import { SwordplayEngine } from './swordplay';
import { generateSwordplayTimeline } from './timeline';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_TYPES, isShieldDefense } from './types';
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

describe('剑斗模式：方向与时间线', () => {
  it('5 种招式与化解方向（朝攻击来向滑）：刺击→ 竖劈↑ 左斜劈↖ 右斜劈↗ 横扫↓', () => {
    expect(SWORD_ATTACK_TYPES).toEqual(['thrust', 'chop', 'diagLeft', 'diagRight', 'sweep']);
    expect(SWORD_ATTACK_DIRECTION).toEqual({
      thrust: 'right',
      chop: 'up',
      diagLeft: 'upLeft',
      diagRight: 'upRight',
      sweep: 'down',
    });
    expect(isShieldDefense('thrust')).toBe(true);
    expect(isShieldDefense('sweep')).toBe(true);
    expect(isShieldDefense('chop')).toBe(false);
    expect(isShieldDefense('diagLeft')).toBe(false);
    expect(isShieldDefense('diagRight')).toBe(false);
  });

  it('generateSwordplayTimeline 生成招式池：5 招均出现、前摇 560 / 收招 420、间隔 650–1250ms', () => {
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
    engine.swipe('right');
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
    startPlaying(engine, [makeEvent('sweep', FIRST_START)]);
    advance(engine, FIRST_HIT + 0.03);
    engine.swipe('down');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    expect(engine.getSnapshot().swordplay?.hearts).toBe(3);
  });

  it('普通窗口（偏早）滑对方向 → 普通化解，不硬直、不掉心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagLeft', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.3);
    engine.swipe('upLeft');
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
    engine.swipe('up');
    const early = advance(engine, 1 / 120);
    expect(early.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === false)).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    advance(engine, 0.4);
    engine.swipe('up');
    const events = advance(engine, 1 / 120);
    expect(events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
  });

  it('方向错 → 空挥（wrong=true），到命中帧掉 1 心', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('diagRight', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upLeft');
    const wrong = advance(engine, 1 / 120);
    expect(wrong.some((e) => e.type === 'sword_swipe_whiff' && e.wrong === true)).toBe(true);
    expect(engine.getSnapshot().enemy.state).toBe('windup');
    const hit = advance(engine, 0.2);
    expect(hit.some((e) => e.type === 'sword_damage' && e.hearts === 2 && e.attack === 'diagRight')).toBe(true);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.swordplay?.hearts).toBe(2);
    expect(snap.enemy.state).toBe('recover');
  });

  it('完全不操作到命中帧 → 掉 1 心，连续 3 次掉光失败', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      swordplay: { ...DEFAULT_CONFIG.swordplay, gapMinMs: 100, gapMaxMs: 100 },
    };
    const engine = new SwordplayEngine(config);
    startPlaying(engine, [makeEvent('thrust', 0.1, config), makeEvent('chop', 1.2, config), makeEvent('sweep', 2.3, config)]);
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

  it('硬直期间连斩：每次 1 伤害、间隔 240ms、最多 3 刀，盾击同样生效', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('thrust', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('right');
    advance(engine, 0.05);
    // 4 次点击，间隔 260ms：前 3 次命中，第 4 次超过上限被忽略
    const hits: EngineEvent[] = [];
    for (let i = 0; i < 4; i++) {
      if (i % 2 === 0) engine.pressThrust();
      else engine.pressShield();
      const evs = advance(engine, 0.26);
      hits.push(...evs.filter((e) => e.type === 'sword_combo_hit'));
    }
    expect(hits).toHaveLength(3);
    const snap = engine.getSnapshot();
    expect(snap.swordplay?.enemyHp).toBe(7);
    expect(snap.swordplay?.strikes).toBe(3);
    expect(snap.swordplay?.comboHits).toBe(3);
  });

  it('硬直内点击过快（< 间隔）会被忽略', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    startPlaying(engine, [makeEvent('chop', FIRST_START)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('up');
    advance(engine, 0.01);
    engine.pressThrust();
    advance(engine, 0.02);
    engine.pressThrust();
    advance(engine, 0.02);
    expect(engine.getSnapshot().swordplay?.strikes).toBe(1);
  });

  it('打空敌人血量 → 立即获胜，结算含剑斗数据', () => {
    const config: GameConfig = {
      ...DEFAULT_CONFIG,
      swordplay: { ...DEFAULT_CONFIG.swordplay, enemyHp: 3 },
    };
    const engine = new SwordplayEngine(config);
    startPlaying(engine, [makeEvent('diagRight', FIRST_START), makeEvent('thrust', 3.0, config)]);
    advance(engine, FIRST_HIT - 0.1);
    engine.swipe('upRight');
    advance(engine, 0.02);
    let events: EngineEvent[] = [];
    for (let i = 0; i < 3 && engine.getSnapshot().phase === 'playing'; i++) {
      engine.pressThrust();
      events = events.concat(advance(engine, 0.26));
    }
    expect(events.some((e) => e.type === 'victory')).toBe(true);
    const result = engine.getResult();
    expect(result?.outcome).toBe('victory');
    expect(result?.swordplay).toMatchObject({ enemyHp: 0, enemyMaxHp: 3, hearts: 3, parries: 1, strikes: 3, damageDealt: 3 });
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
    engine.swipe(required);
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
