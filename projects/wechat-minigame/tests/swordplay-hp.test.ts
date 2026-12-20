import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../game/src/config';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DURATION_OPTIONS,
  SWORDPLAY_HP_TIERS,
  applyRoundOptions,
  swordplayEnemyHpFor,
  type DurationSec,
} from '../../game/src/game/difficulty';
import { SwordplayEngine } from '../../game/src/game/swordplay';
import { extendSwordplayTimeline, generateSwordplayTimeline } from '../../game/src/game/timeline';
import { createRng } from '../../game/src/game/rng';

describe('剑斗模式：时长 = BOSS 血量档 + 不计时至死方休（与主项目 467401a→ebcddd4 同步）', () => {
  it('四档时长映射 BOSS 血量 30→10 / 60→20 / 120→40 / 300→100，默认普通+30s=10 血', () => {
    expect(SWORDPLAY_HP_TIERS).toEqual({ 30: 10, 60: 20, 120: 40, 300: 100 });
    for (const sec of DURATION_OPTIONS) {
      expect(swordplayEnemyHpFor(sec as DurationSec)).toBe(SWORDPLAY_HP_TIERS[sec as DurationSec]);
    }
    const cfg = applyRoundOptions(DEFAULT_CONFIG, DEFAULT_DIFFICULTY, DEFAULT_DURATION_SEC, 'swordplay');
    expect(cfg.swordplay.enemyHp).toBe(10);
    expect(cfg.swordplay.maxHearts).toBe(3);
  });

  it('经典 / 狂暴仍按时长限时、BOSS 血量恒为基准 10', () => {
    const classic = applyRoundOptions(DEFAULT_CONFIG, 'normal', 60, 'classic');
    expect(classic.roundDurationMs).toBe(60_000);
    expect(classic.swordplay.enemyHp).toBe(DEFAULT_CONFIG.swordplay.enemyHp);
    const frenzy = applyRoundOptions(DEFAULT_CONFIG, 'hell', 300, 'frenzy');
    expect(frenzy.roundDurationMs).toBe(300_000);
    expect(frenzy.swordplay.enemyHp).toBe(DEFAULT_CONFIG.swordplay.enemyHp);
  });

  it('剑斗不计时：快照 duration / remaining 恒 0，超过所选时长档仍不判负', () => {
    // 60s 档（20 血），把 roundDurationMs 人为改小证明引擎不再按时间判负
    const cfg = applyRoundOptions(DEFAULT_CONFIG, 'normal', 60, 'swordplay');
    cfg.roundDurationMs = 2000;
    const engine = new SwordplayEngine(cfg);
    const rng = createRng(12345);
    engine.startRound(generateSwordplayTimeline(cfg, rng), (prev) => extendSwordplayTimeline(cfg, rng, prev, 50));
    engine.step(0.1);
    let guard = 0;
    while (engine.getSnapshot().phase !== 'playing' && guard++ < 1000) engine.step(1 / 60);
    for (let t = 0; t < 8; t += 1 / 60) engine.step(1 / 60);
    const snap = engine.getSnapshot();
    // 8s 内可能被击中 3 次（3 心耗尽）——只断言「绝非因时间耗尽判负」
    expect(snap.duration).toBe(0);
    expect(snap.remaining).toBe(0);
    if (snap.phase === 'result') {
      expect(snap.lossReason).not.toBe('timeout');
      expect(['impaled', 'sliced']).toContain(snap.lossReason);
    }
  });

  it('100 血档时间线不按时长截断，池子用尽后可续接补招；总招数足够打空 100 血', () => {
    const cfg = applyRoundOptions(DEFAULT_CONFIG, 'normal', 300, 'swordplay');
    expect(cfg.swordplay.enemyHp).toBe(100);
    const rng = createRng(20261220);
    let timeline = generateSwordplayTimeline(cfg, rng);
    expect(timeline).toHaveLength(cfg.swordplay.attackCount);
    expect(timeline[timeline.length - 1].hitAt).toBeGreaterThan(300);
    const extended = extendSwordplayTimeline(cfg, rng, timeline, 50);
    expect(extended).toHaveLength(50);
    expect(extended[0].index).toBe(timeline.length);
    expect(extended[0].startAt).toBeGreaterThanOrEqual(timeline[timeline.length - 1].endAt);
    timeline = timeline.concat(extended);
    expect(timeline.length).toBeGreaterThanOrEqual(100);
  });

  it('剑斗难度缩放不变（普通 560/180/420/450；地狱 280/90/210/225），血量不随难度变', () => {
    const easy = applyRoundOptions(DEFAULT_CONFIG, 'easy', 300, 'swordplay');
    expect(easy.swordplay.enemyHp).toBe(100);
    expect(easy.swordplay.windupMs).toBe(700);
    expect(easy.swordplay.perfectWindowMs).toBe(360);
    const normal = applyRoundOptions(DEFAULT_CONFIG, 'normal', 300, 'swordplay');
    expect([normal.swordplay.windupMs, normal.swordplay.perfectWindowMs, normal.swordplay.blockWindowMs, normal.swordplay.staggerMs]).toEqual([560, 180, 420, 450]);
    const hell = applyRoundOptions(DEFAULT_CONFIG, 'hell', 300, 'swordplay');
    expect([hell.swordplay.windupMs, hell.swordplay.perfectWindowMs, hell.swordplay.blockWindowMs, hell.swordplay.staggerMs]).toEqual([280, 90, 210, 225]);
    expect(easy.swordplay.staggerMs).toBe(563);
    const hard = applyRoundOptions(DEFAULT_CONFIG, 'hard', 300, 'swordplay');
    expect(hard.swordplay.staggerMs).toBe(338);
  });
});
