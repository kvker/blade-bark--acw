import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, type GameConfig } from '../../assets/scripts/config';
import { DIFFICULTY_ORDER, SWORDPLAY_HP_TIERS, SWORDPLAY_TIMING_SCALE, applyDifficulty, applyRoundOptions, type DifficultyId } from '../../assets/scripts/game/difficulty';
import { createRng } from '../../assets/scripts/game/rng';
import { SwordplayEngine } from '../../assets/scripts/game/swordplay';
import { extendSwordplayTimeline, generateSwordplayTimeline } from '../../assets/scripts/game/timeline';
import {
  SWORD_ATTACK_DIRECTION,
  SWORD_ATTACK_TYPES,
  SWORD_ATTACK_WEAPON,
  SWORDPLAY_BLADE_ATTACKS,
  SWORDPLAY_SHIELD_ATTACKS,
  isShieldDefense,
} from '../../assets/scripts/game/types';
import type { AttackEvent, AttackType, EngineEvent } from '../../assets/scripts/game/types';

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
    // 300s 档（100 血）的招式池（attackCount = 200）生成足够大的样本
    const longConfig = applyRoundOptions(DEFAULT_CONFIG, 'normal', 300, 'swordplay');
    let blade = 0;
    let shield = 0;
    const perType: Record<string, number> = {};
    for (let seed = 1; seed <= 40; seed++) {
      const timeline = generateSwordplayTimeline(longConfig, createRng(seed * 7919));
      for (const ev of timeline) {
        perType[ev.type] = (perType[ev.type] ?? 0) + 1;
        if (SWORD_ATTACK_WEAPON[ev.type] === 'blade') blade += 1;
        else shield += 1;
      }
    }
    const total = blade + shield;
    expect(total).toBeGreaterThan(40 * 100);
    expect(blade / total).toBeGreaterThan(0.45);
    expect(blade / total).toBeLessThan(0.55);
    // 类内等概率：每种招式约占总量的 1/6
    for (const type of SWORD_ATTACK_TYPES) {
      expect(perType[type] / total).toBeGreaterThan(0.13);
      expect(perType[type] / total).toBeLessThan(0.2);
    }
  });

  it('generateSwordplayTimeline 不计时、不按 roundDurationMs 截断：生成完整招式池（attackCount 招），6 招均出现、前摇 560 / 收招 420、间隔 650–1250ms', () => {
    const longConfig = applyRoundOptions(DEFAULT_CONFIG, 'normal', 300, 'swordplay');
    const timeline = generateSwordplayTimeline(longConfig, createRng(12345));
    expect(timeline.length).toBe(DEFAULT_CONFIG.swordplay.attackCount);
    const types = new Set(timeline.map((e) => e.type));
    expect([...types].sort()).toEqual([...SWORD_ATTACK_TYPES].sort());
    expect(timeline[0].startAt).toBeGreaterThanOrEqual(0.9 - 1e-9);
    expect(timeline[0].startAt).toBeLessThanOrEqual(1.4 + 1e-9);
    for (let i = 0; i < timeline.length; i++) {
      const ev = timeline[i];
      expect(ev.index).toBe(i);
      expect(ev.hitAt - ev.startAt).toBeCloseTo(0.56, 9);
      expect(ev.endAt - ev.hitAt).toBeCloseTo(0.42, 9);
      if (i > 0) {
        const gap = ev.startAt - timeline[i - 1].endAt;
        expect(gap).toBeGreaterThanOrEqual(0.65 - 1e-9);
        expect(gap).toBeLessThanOrEqual(1.25 + 1e-9);
      }
    }
    // 最后一招远远晚于 300s（不再按回合时长截断）——至死方休
    expect(timeline[timeline.length - 1].hitAt).toBeGreaterThan(300);
  });

  it('默认剑斗（普通 + 30s 档 = 10 血）时间线：招式数量够打满 10 格血，招式全部合法', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const timeline = generateSwordplayTimeline(DEFAULT_CONFIG, createRng(seed));
      // 10 次「精准化解 → 攻击」至少需要 10 招起手；招式池远比 10 多，且超时不限
      expect(timeline.length).toBe(DEFAULT_CONFIG.swordplay.attackCount);
      expect(timeline.length).toBeGreaterThanOrEqual(10);
      for (const ev of timeline) {
        expect(SWORD_ATTACK_TYPES).toContain(ev.type);
      }
      for (let i = 1; i < timeline.length; i++) {
        expect(timeline[i].startAt).toBeGreaterThan(timeline[i - 1].startAt);
        expect(timeline[i].hitAt).toBeGreaterThan(timeline[i - 1].hitAt);
      }
    }
  });

  it('extendSwordplayTimeline 从上一招之后续接补招：index 顺延、前摇/收招/间隔保持约束', () => {
    const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', 30, 'swordplay');
    const rng = createRng(2026);
    const first = generateSwordplayTimeline(config, rng);
    const more = extendSwordplayTimeline(config, rng, first, 50);
    expect(more).toHaveLength(50);
    expect(more[0].index).toBe(first.length);
    const lastOfFirst = first[first.length - 1];
    const gap0 = more[0].startAt - lastOfFirst.endAt;
    expect(gap0).toBeGreaterThanOrEqual(0.65 - 1e-9);
    expect(gap0).toBeLessThanOrEqual(1.25 + 1e-9);
    const all = [...first, ...more];
    for (let i = first.length; i < all.length; i++) {
      const ev = all[i];
      expect(ev.index).toBe(i);
      expect(ev.hitAt - ev.startAt).toBeCloseTo(0.56, 9);
      expect(ev.endAt - ev.hitAt).toBeCloseTo(0.42, 9);
      const gap = ev.startAt - all[i - 1].endAt;
      expect(gap).toBeGreaterThanOrEqual(0.65 - 1e-9);
      expect(gap).toBeLessThanOrEqual(1.25 + 1e-9);
    }
    // 空 prev 时等价于从首招起手等待开始
    const fresh = extendSwordplayTimeline(config, createRng(99), [], 3);
    expect(fresh).toHaveLength(3);
    expect(fresh[0].index).toBe(0);
    expect(fresh[0].startAt).toBeGreaterThanOrEqual(0.9 - 1e-9);
    expect(fresh[0].startAt).toBeLessThanOrEqual(1.4 + 1e-9);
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
    // 硬直窗口基准 450ms（原 1800ms 的 25%）
    expect(snap.swordplay?.staggerRemaining).toBeGreaterThan(0.4);
    expect(snap.swordplay?.staggerRemaining).toBeLessThanOrEqual(0.45);
    expect(snap.swordplay?.staggerTotal).toBeCloseTo(0.45, 6);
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
    // 比「等硬直自然结束再顺延」的下一起手（swipeAt + staggerMs + gap）更早：提前量 = staggerMs − postBlockRecoveryMs（450−380=70ms）
    const naturalNextStart = swipeAt + DEFAULT_CONFIG.swordplay.staggerMs / 1000 + nextGap;
    expect(naturalNextStart - second.startAt).toBeGreaterThan(0.06);
    expect(naturalNextStart - second.startAt).toBeCloseTo(
      (DEFAULT_CONFIG.swordplay.staggerMs - DEFAULT_CONFIG.swordplay.postBlockRecoveryMs) / 1000,
      2,
    );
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
describe('剑斗模式：难度缩放与不计时（至死方休）', () => {
  it('难度实际改变出招节奏与判定窗口：简单更慢窗口更宽 / 困难更快窗口更窄 / 地狱最窄', () => {
    const easy = applyDifficulty(DEFAULT_CONFIG, 'easy');
    const normal = applyDifficulty(DEFAULT_CONFIG, 'normal');
    const hard = applyDifficulty(DEFAULT_CONFIG, 'hard');
    const hell = applyDifficulty(DEFAULT_CONFIG, 'hell');

    // 生成的时间线使用缩放后的前摇/收招/间隔
    for (const [config, windup, recovery, gapMin, gapMax] of [
      [easy, 0.7, 0.525, 0.65, 1.25],
      [normal, 0.56, 0.42, 0.65, 1.25],
      [hard, 0.42, 0.315, 0.488, 0.938],
      [hell, 0.28, 0.21, 0.325, 0.625],
    ] as const) {
      const tl = generateSwordplayTimeline(config, createRng(11));
      expect(tl.length).toBeGreaterThan(5);
      for (let i = 0; i < tl.length; i++) {
        const ev = tl[i];
        expect(ev.hitAt - ev.startAt).toBeCloseTo(windup, 9);
        expect(ev.endAt - ev.hitAt).toBeCloseTo(recovery, 9);
        if (i > 0) {
          const gap = ev.startAt - tl[i - 1].endAt;
          expect(gap).toBeGreaterThanOrEqual(gapMin - 1e-9);
          expect(gap).toBeLessThanOrEqual(gapMax + 1e-9);
        }
      }
    }

    const swipeAt = (config: GameConfig, offsetBeforeHit: number, type: AttackType = 'thrust', dir: 'right' | 'upLeft' = 'right', weapon: 'shield' | 'blade' = 'shield') => {
      const engine = new SwordplayEngine(config);
      const ev = makeEvent(type, FIRST_START, config);
      startPlaying(engine, [ev]);
      advance(engine, ev.hitAt - offsetBeforeHit);
      engine.swipe(dir, weapon);
      const events = advance(engine, 1 / 120);
      return { engine, events };
    };

    // 命中前 0.25s：普通属普通化解窗（>0.18s 精准窗），简单精准窗 0.36s 内 → 精准化解，地狱普通窗仅 0.21s → 太早空挥
    expect(swipeAt(normal, 0.25).events.some((e) => e.type === 'sword_parry' && e.grade === 'normal')).toBe(true);
    expect(swipeAt(easy, 0.25).events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    expect(swipeAt(hell, 0.25).events.some((e) => e.type === 'sword_swipe_whiff' && e.reason === 'early')).toBe(true);

    // 命中前 0.5s：简单普通窗 0.84s 内仍可普通化解；普通 0.42s 外 → 太早
    expect(swipeAt(easy, 0.5).events.some((e) => e.type === 'sword_parry' && e.grade === 'normal')).toBe(true);
    expect(swipeAt(normal, 0.5).events.some((e) => e.type === 'sword_swipe_whiff' && e.reason === 'early')).toBe(true);

    // 命中前 0.10s：普通在 0.18s 精准窗内 → 精准；地狱精准窗 0.09s 外（普通窗 0.21s 内）→ 只算普通化解
    expect(swipeAt(normal, 0.1).events.some((e) => e.type === 'sword_parry' && e.grade === 'perfect')).toBe(true);
    expect(swipeAt(hell, 0.1).events.some((e) => e.type === 'sword_parry' && e.grade === 'normal')).toBe(true);
  });

  it('不计时：跑满甚至远超所选档位（30s 档跑 45s）也不判负、无 timeout，快照 duration/remaining 恒为 0', () => {
    const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', 30, 'swordplay');
    // 故意把 roundDurationMs 改小（2s），验证剑斗引擎完全不看它
    const tinyRound: GameConfig = { ...config, roundDurationMs: 2000 };
    const engine = new SwordplayEngine(tinyRound);
    const events = startPlaying(engine, [makeEvent('thrust', 0.3, config)]);
    // 被刺中 1 次掉 1 心（真正的受击），远不到失败；此后长时间无操作也不会超时
    const later = advance(engine, 45);
    events.push(...later);
    expect(events.filter((e) => e.type === 'sword_damage')).toHaveLength(1);
    expect(events.some((e) => e.type === 'defeat' || e.type === 'victory')).toBe(false);
    expect(events.some((e) => e.type === 'player_hit')).toBe(false);
    const snap = engine.getSnapshot();
    expect(snap.phase).toBe('playing');
    expect(snap.outcome).toBeNull();
    expect(snap.lossReason).toBeNull();
    expect(snap.duration).toBe(0);
    expect(snap.remaining).toBe(0);
    expect(snap.swordplay?.hearts).toBe(2);
    expect(snap.swordplay?.enemyHp).toBe(10);
    expect(snap.elapsed).toBeGreaterThan(45);
  });

  it('至死方休：3 心耗尽即判负（reason=受击原因，不是 timeout），保留已打掉血量数据', () => {
    const config: GameConfig = {
      ...applyRoundOptions(DEFAULT_CONFIG, 'normal', 120, 'swordplay'),
      swordplay: { ...applyRoundOptions(DEFAULT_CONFIG, 'normal', 120, 'swordplay').swordplay, gapMinMs: 100, gapMaxMs: 100 },
    };
    const engine = new SwordplayEngine(config);
    const events = startPlaying(engine, [makeEvent('thrust', 0.1, config), makeEvent('chop', 1.2, config), makeEvent('sweepLeft', 2.3, config)]);
    const more = advance(engine, 3.5);
    events.push(...more);
    const defeats = events.filter((e) => e.type === 'defeat');
    expect(defeats).toHaveLength(1);
    expect(defeats[0].type === 'defeat' && defeats[0].reason !== 'timeout').toBe(true);
    expect(events.some((e) => e.type === 'player_hit')).toBe(true);
    const result = engine.getResult();
    expect(result?.outcome).toBe('defeat');
    expect(result?.lossReason).not.toBe('timeout');
    expect(result?.swordplay).toMatchObject({ enemyHp: 40, enemyMaxHp: 40, hearts: 0, maxHearts: 3, damageDealt: 0 });
    expect(engine.reviveFromDefeat()).toBe(false);
    // 结算后不再推进/产生新事件
    expect(advance(engine, 0.5)).toEqual([]);
  });

  it.each([
    [30, 10],
    [60, 20],
    [120, 40],
    [300, 100],
  ] as const)('时长档位 %i 秒 → BOSS 血量 %i 滴（引擎按配置生效，玩家 3 心不变）', (sec, hp) => {
    const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', sec, 'swordplay');
    expect(SWORDPLAY_HP_TIERS[sec]).toBe(hp);
    const engine = new SwordplayEngine(config);
    const countdown = engine.getSnapshot();
    expect(countdown.swordplay?.enemyMaxHp).toBe(hp);
    expect(countdown.swordplay?.enemyHp).toBe(hp);
    expect(countdown.swordplay?.maxHearts).toBe(3);
    expect(countdown.swordplay?.hearts).toBe(3);
    expect(countdown.duration).toBe(0);
    expect(countdown.remaining).toBe(0);
    startPlaying(engine, generateSwordplayTimeline(config, createRng(11)));
    const playing = engine.getSnapshot();
    expect(playing.phase).toBe('playing');
    expect(playing.swordplay?.enemyMaxHp).toBe(hp);
    expect(playing.swordplay?.enemyHp).toBe(hp);
    expect(playing.duration).toBe(0);
    expect(playing.remaining).toBe(0);
    // 打掉 1 滴后剩余 hp-1
    const first = engine.getTimeline()[0];
    advance(engine, Math.max(0, first.hitAt - 0.08 - engine.getSnapshot().elapsed));
    engine.swipe(SWORD_ATTACK_DIRECTION[first.type], SWORD_ATTACK_WEAPON[first.type]);
    advance(engine, 1 / 120);
    engine.pressThrust();
    advance(engine, 1 / 120);
    expect(engine.getSnapshot().swordplay?.enemyHp).toBe(hp - 1);
  });

  it.each(DIFFICULTY_ORDER)('硬直窗口 25%%（难度 %s）：精准化解后硬直 = 563/450/338/225ms 之一，窗口过期后敌人恢复、再点击攻击无效', (difficulty: DifficultyId) => {
    const config = applyRoundOptions(DEFAULT_CONFIG, difficulty, 30, 'swordplay');
    const expectedMs = Math.round(450 * SWORDPLAY_TIMING_SCALE[difficulty]);
    expect(config.swordplay.staggerMs).toBe(expectedMs);
    const ev = makeEvent('thrust', FIRST_START, config);
    const engine = new SwordplayEngine(config);
    startPlaying(engine, [ev]);
    advance(engine, Math.max(0, ev.hitAt - 0.05 - engine.getSnapshot().elapsed));
    engine.swipe('right', 'shield');
    advance(engine, 1 / 120);
    let snap = engine.getSnapshot();
    expect(snap.enemy.state).toBe('staggered');
    expect(snap.swordplay?.staggerTotal).toBeCloseTo(expectedMs / 1000, 6);
    expect(snap.swordplay!.staggerRemaining).toBeGreaterThan(expectedMs / 1000 - 0.03);
    expect(snap.swordplay!.staggerRemaining).toBeLessThanOrEqual(expectedMs / 1000);
    // 硬直内（窗口结束前 30ms）仍可攻击 → 这里先不点，验证窗口过期后点击无效
    const staggerSec = expectedMs / 1000;
    advance(engine, staggerSec - 0.03);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    advance(engine, 0.06); // 越过窗口结束
    snap = engine.getSnapshot();
    expect(snap.enemy.state).not.toBe('staggered');
    expect(snap.swordplay?.staggerRemaining).toBe(0);
    engine.pressThrust();
    engine.pressShield();
    const after = advance(engine, 0.1);
    expect(after.some((e) => e.type === 'sword_combo_hit')).toBe(false);
    snap = engine.getSnapshot();
    expect(snap.swordplay?.enemyHp).toBe(10); // 未掉血
    expect(snap.swordplay?.strikes).toBe(0);
    expect(snap.swordplay?.parries).toBe(1);
  });

  it('硬直窗口内攻击立即生效（450ms 基准：化解后 0.4s 内点击仍掉 1 格血）', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    const ev = makeEvent('thrust', FIRST_START);
    startPlaying(engine, [ev]);
    advance(engine, ev.hitAt - 0.05 - engine.getSnapshot().elapsed);
    engine.swipe('right', 'shield');
    advance(engine, 1 / 120);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    advance(engine, 0.4);
    expect(engine.getSnapshot().enemy.state).toBe('staggered');
    engine.pressThrust();
    const evs = advance(engine, 1 / 60);
    expect(evs.some((e) => e.type === 'sword_combo_hit' && e.enemyHp === 9)).toBe(true);
    expect(engine.getSnapshot().swordplay?.enemyHp).toBe(9);
    expect(engine.getSnapshot().swordplay?.strikes).toBe(1);
  });

  it('快照在倒计时/对局阶段都表明剑斗不计时：duration / remaining 恒为 0，elapsed 继续累计', () => {
    const engine = new SwordplayEngine(DEFAULT_CONFIG);
    engine.startRound([makeEvent('thrust', FIRST_START)]);
    const countdown = engine.getSnapshot();
    expect(countdown.phase).toBe('countdown');
    expect(countdown.duration).toBe(0);
    expect(countdown.remaining).toBe(0);
    advance(engine, DEFAULT_CONFIG.countdownMs / 1000 + 2);
    const playing = engine.getSnapshot();
    expect(playing.phase).toBe('playing');
    expect(playing.duration).toBe(0);
    expect(playing.remaining).toBe(0);
    expect(playing.elapsed).toBeCloseTo(2, 1);
  });

  it('招式池用尽时通过 extend 回调续接补招：小池子（8 招）+ 100 血仍能打空获胜（不会打一半没招）', () => {
    const base = applyRoundOptions(DEFAULT_CONFIG, 'normal', 300, 'swordplay');
    const config: GameConfig = { ...base, swordplay: { ...base.swordplay, attackCount: 8 } };
    expect(config.swordplay.enemyHp).toBe(100);
    const rng = createRng(4242);
    const timeline = generateSwordplayTimeline(config, rng);
    expect(timeline).toHaveLength(8);
    let extendCalls = 0;
    const engine = autoplaySwordplay(config, timeline, (prev) => {
      extendCalls += 1;
      return extendSwordplayTimeline(config, rng, prev, 10);
    });
    const result = engine.getResult();
    expect(result?.outcome).toBe('victory');
    expect(result?.swordplay).toMatchObject({ enemyHp: 0, enemyMaxHp: 100, hearts: 3, strikes: 100, damageDealt: 100, blocks: 0 });
    // 招式池用尽后多次续接（初始 8 招远不够 100 次攻击），index 连续
    expect(extendCalls).toBeGreaterThanOrEqual(9);
    const tl = engine.getTimeline();
    expect(tl.length).toBeGreaterThan(100);
    for (let i = 0; i < tl.length; i++) expect(tl[i].index).toBe(i);
    // 无时限：100 血用时会超过 60s/300s 档位也不判负（只按血量结算）
    expect(result!.survivedMs).toBeGreaterThan(60_000);
    expect(result?.lossReason).toBeNull();
  });

  /** 自动玩家：在每招命中前的精准窗口内从正确一侧按正确方向滑动，硬直内立刻点左键攻击 1 次。 */
  function autoplaySwordplay(
    config: GameConfig,
    events: AttackEvent[],
    extend?: (prev: readonly AttackEvent[]) => AttackEvent[],
  ): SwordplayEngine {
    const engine = new SwordplayEngine(config);
    engine.startRound(
      events.map((ev) => ({ ...ev })),
      extend,
    );
    const dt = 1 / 240;
    let rest = config.countdownMs / 1000;
    while (rest > 1e-9) {
      const d = Math.min(dt, rest);
      engine.step(d);
      engine.drainEvents();
      rest -= d;
    }
    const sp = config.swordplay;
    const lead = Math.min(0.05, sp.perfectWindowMs / 1000 / 2);
    let swipedHitAt: number | null = null;
    let struck = false;
    // 剑斗不计时：按血量给足模拟步数（每滴血约 4s 足够最慢的简单难度）
    const maxSteps = Math.ceil((config.swordplay.enemyHp * 4 + 10) / dt);
    for (let i = 0; i < maxSteps; i++) {
      const snap = engine.getSnapshot();
      if (snap.phase !== 'playing') break;
      const enemy = snap.enemy;
      if (enemy.state === 'windup' && enemy.attack && swipedHitAt !== enemy.hitAt && snap.elapsed >= enemy.hitAt - lead) {
        engine.swipe(SWORD_ATTACK_DIRECTION[enemy.attack], SWORD_ATTACK_WEAPON[enemy.attack]);
        swipedHitAt = enemy.hitAt;
      }
      if (enemy.state === 'staggered' && !struck) {
        engine.pressThrust();
        struck = true;
      } else if (enemy.state !== 'staggered') {
        struck = false;
      }
      engine.step(dt);
      engine.drainEvents();
    }
    return engine;
  }

  it.each(DIFFICULTY_ORDER)('难度 %s：默认 30s 内合理操作可打空 10 格血获胜（多种子自动对局验证）', (difficulty: DifficultyId) => {
    const config = applyRoundOptions(DEFAULT_CONFIG, difficulty, 30, 'swordplay');
    let worstSurvived = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const timeline = generateSwordplayTimeline(config, createRng(seed));
      const engine = autoplaySwordplay(config, timeline);
      const result = engine.getResult();
      expect(result, `seed ${seed} 未结算`).not.toBeNull();
      expect(result?.outcome, `seed ${seed} loss=${result?.lossReason} elapsed=${result?.survivedMs}`).toBe('victory');
      expect(result?.lossReason).toBeNull();
      expect(result?.swordplay).toMatchObject({ enemyHp: 0, enemyMaxHp: 10, hearts: 3, strikes: 10, damageDealt: 10, blocks: 0 });
      worstSurvived = Math.max(worstSurvived, result!.survivedMs);
    }
    // 硬直窗口 450ms（难度缩放 563/450/338/225ms）下自动玩家在窗口内立即攻击：30s 档 10 血仍能在 30s 内打空
    expect(worstSurvived).toBeGreaterThan(0);
    expect(worstSurvived).toBeLessThan(30_000);
  });

  it.each(DIFFICULTY_ORDER)('难度 %s：300s 档（100 血）自动对局可打空获胜（超过 300s 也不判负，20 个种子全胜）', (difficulty: DifficultyId) => {
    const config = applyRoundOptions(DEFAULT_CONFIG, difficulty, 300, 'swordplay');
    expect(config.swordplay.enemyHp).toBe(100);
    let worstSurvived = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const timeline = generateSwordplayTimeline(config, createRng(seed));
      expect(timeline).toHaveLength(DEFAULT_CONFIG.swordplay.attackCount);
      const engine = autoplaySwordplay(config, timeline);
      const result = engine.getResult();
      expect(result, `seed ${seed} 未结算`).not.toBeNull();
      expect(result?.outcome, `seed ${seed} loss=${result?.lossReason} elapsed=${result?.survivedMs}`).toBe('victory');
      expect(result?.lossReason).toBeNull();
      expect(result?.swordplay).toMatchObject({ enemyHp: 0, enemyMaxHp: 100, hearts: 3, strikes: 100, damageDealt: 100, blocks: 0 });
      worstSurvived = Math.max(worstSurvived, result!.survivedMs);
    }
    // 100 血用时会超过真正的 300s（证明无超时判负），但仍远小于招式池（200 招）覆盖的时长
    expect(worstSurvived).toBeGreaterThan(0);
  });
});
