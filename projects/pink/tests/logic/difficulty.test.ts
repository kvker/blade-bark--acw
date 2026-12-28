import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../../assets/scripts/config';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DEFAULT_MODE,
  DIFFICULTY_ORDER,
  DIFFICULTY_SCALE,
  DURATION_OPTIONS,
  GAME_MODES,
  SWORDPLAY_HP_TIERS,
  SWORDPLAY_TIMING_SCALE,
  SWORDPLAY_WINDOW_SCALE,
  applyDifficulty,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
  swordplayEnemyHpFor,
} from '../../assets/scripts/game/difficulty';
import { GameEngine } from '../../assets/scripts/game/engine';
import { createRng } from '../../assets/scripts/game/rng';
import { generateTimeline } from '../../assets/scripts/game/timeline';

describe('难度配置', () => {
  it('默认顺序与倍率为 简单 2 / 普通 1 / 困难 0.75 / 地狱 0.5', () => {
    expect(DIFFICULTY_ORDER).toEqual(['easy', 'normal', 'hard', 'hell']);
    expect(DIFFICULTY_SCALE).toEqual({ easy: 2, normal: 1, hard: 0.75, hell: 0.5 });
    expect(DEFAULT_DIFFICULTY).toBe('normal');
  });

  it('普通与基准配置完全一致', () => {
    expect(applyDifficulty(DEFAULT_CONFIG, 'normal')).toEqual(DEFAULT_CONFIG);
  });

  it('难度按倍率缩放敌人前摇/收招与玩家举盾三段（前摇/判定窗/收招），不修改基准配置', () => {
    const baseSnapshot = JSON.parse(JSON.stringify(DEFAULT_CONFIG));

    const easy = applyDifficulty(DEFAULT_CONFIG, 'easy');
    expect(easy.enemy.thrustWindupMs).toBe(1120);
    expect(easy.enemy.chopWindupMs).toBe(1120);
    expect(easy.enemy.thrustRecoveryMs).toBe(840);
    expect(easy.enemy.chopRecoveryMs).toBe(840);
    expect(easy.player.shieldStartupMs).toBe(200);
    expect(easy.player.shieldActiveMs).toBe(800);
    expect(easy.player.shieldRecoveryMs).toBe(320);

    const hard = applyDifficulty(DEFAULT_CONFIG, 'hard');
    expect(hard.enemy.thrustWindupMs).toBe(420);
    expect(hard.enemy.chopWindupMs).toBe(420);
    expect(hard.enemy.thrustRecoveryMs).toBe(315);
    expect(hard.enemy.chopRecoveryMs).toBe(315);
    expect(hard.player.shieldStartupMs).toBe(75);
    expect(hard.player.shieldActiveMs).toBe(300);
    expect(hard.player.shieldRecoveryMs).toBe(120);

    const hell = applyDifficulty(DEFAULT_CONFIG, 'hell');
    expect(hell.enemy.thrustWindupMs).toBe(280);
    expect(hell.enemy.chopWindupMs).toBe(280);
    expect(hell.enemy.thrustRecoveryMs).toBe(210);
    expect(hell.enemy.chopRecoveryMs).toBe(210);
    expect(hell.player.shieldStartupMs).toBe(50);
    expect(hell.player.shieldActiveMs).toBe(200);
    expect(hell.player.shieldRecoveryMs).toBe(80);

    for (const diff of [easy, hard, hell]) {
      expect(diff.roundDurationMs).toBe(DEFAULT_CONFIG.roundDurationMs);
      expect(diff.countdownMs).toBe(DEFAULT_CONFIG.countdownMs);
      expect(diff.enemy.minCooldownMs).toBe(DEFAULT_CONFIG.enemy.minCooldownMs);
      expect(diff.enemy.maxIdleMs).toBe(DEFAULT_CONFIG.enemy.maxIdleMs);
      expect(diff.enemy.firstAttackMinMs).toBe(DEFAULT_CONFIG.enemy.firstAttackMinMs);
      expect(diff.enemy.firstAttackMaxMs).toBe(DEFAULT_CONFIG.enemy.firstAttackMaxMs);
      // 玩家刺击动作不随难度变化
      expect(diff.player.thrustStartupMs).toBe(DEFAULT_CONFIG.player.thrustStartupMs);
      expect(diff.player.thrustActiveMs).toBe(DEFAULT_CONFIG.player.thrustActiveMs);
      expect(diff.player.thrustRecoveryMs).toBe(DEFAULT_CONFIG.player.thrustRecoveryMs);
    }

    expect(DEFAULT_CONFIG).toEqual(baseSnapshot);
  });

  it('难度越高，同一随机种子下 30 秒内出招次数越多（节奏更快）', () => {
    const counts = DIFFICULTY_ORDER.map((id) => {
      const config = applyDifficulty(DEFAULT_CONFIG, id);
      let total = 0;
      for (let seed = 1; seed <= 40; seed++) total += generateTimeline(config, createRng(seed)).length;
      return total;
    });
    // easy < normal < hard < hell
    expect(counts[0]).toBeLessThan(counts[1]);
    expect(counts[1]).toBeLessThan(counts[2]);
    expect(counts[2]).toBeLessThan(counts[3]);
  });

  it('生成的时间线严格使用缩放后的前摇与收招', () => {
    const hell = applyDifficulty(DEFAULT_CONFIG, 'hell');
    for (let seed = 1; seed <= 10; seed++) {
      const events = generateTimeline(hell, createRng(seed));
      expect(events.length).toBeGreaterThan(15);
      for (const ev of events) {
        const expectedWindup = (ev.type === 'thrust' ? 280 : 280) / 1000;
        expect(ev.windup).toBeCloseTo(expectedWindup, 10);
        expect(ev.hitAt - ev.startAt).toBeCloseTo(expectedWindup, 10);
      }
    }
  });

  it('各难度下举盾动作时长缩放实际生效：动作期间（含按下瞬间/收招）整段格挡，动作结束早于命中则挡不住', () => {
    const step = (engine: GameEngine, seconds: number) => {
      let remaining = seconds;
      while (remaining > 1e-9) {
        const dt = Math.min(1 / 120, remaining);
        engine.step(dt);
        engine.drainEvents();
        remaining -= dt;
      }
    };
    const attempt = (id: (typeof DIFFICULTY_ORDER)[number], offsetBeforeHit: number) => {
      const config = applyDifficulty(DEFAULT_CONFIG, id);
      const windup = config.enemy.thrustWindupMs / 1000;
      const recovery = config.enemy.thrustRecoveryMs / 1000;
      const startAt = 0.5;
      const hitAt = startAt + windup;
      const engine = new GameEngine(config);
      engine.startRound([{ index: 0, type: 'thrust', startAt, hitAt, endAt: hitAt + recovery, windup, recovery }]);
      step(engine, config.countdownMs / 1000);
      step(engine, hitAt - offsetBeforeHit);
      engine.pressShield();
      step(engine, 2.0);
      return engine.getSnapshot();
    };

    for (const id of DIFFICULTY_ORDER) {
      const config = applyDifficulty(DEFAULT_CONFIG, id);
      const startup = config.player.shieldStartupMs / 1000;
      const activeEnd = (config.player.shieldStartupMs + config.player.shieldActiveMs) / 1000;
      const total = (config.player.shieldStartupMs + config.player.shieldActiveMs + config.player.shieldRecoveryMs) / 1000;
      // 判定全量：按下瞬间就格挡、收招期间也格挡
      const instant = attempt(id, 0.02);
      expect(instant.score.blocks, `${id} 命中前一刻按下应格挡`).toBe(1);
      expect(instant.phase, `${id} 格挡后应继续对局`).toBe('playing');

      const mid = attempt(id, (startup + activeEnd) / 2);
      expect(mid.score.blocks, `${id} 动作中段应格挡`).toBe(1);

      const inRecovery = attempt(id, total - 0.02);
      expect(inRecovery.score.blocks, `${id} 收招末段仍应格挡`).toBe(1);

      const early = attempt(id, total + 0.03);
      expect(early.phase, `${id} 举盾动作早于命中结束应落败`).toBe('result');
      expect(early.lossReason, `${id} 举盾动作已结束应被刺中`).toBe('impaled');
    }
  });

  it('isDifficultyId 只接受四个合法值', () => {
    expect(isDifficultyId('easy')).toBe(true);
    expect(isDifficultyId('normal')).toBe(true);
    expect(isDifficultyId('hard')).toBe(true);
    expect(isDifficultyId('hell')).toBe(true);
    expect(isDifficultyId('nightmare')).toBe(false);
    expect(isDifficultyId(null)).toBe(false);
    expect(isDifficultyId(1)).toBe(false);
  });

  it('对局时长选项为 30 / 60 / 120 / 300 秒，默认 30 秒', () => {
    expect(DURATION_OPTIONS).toEqual([30, 60, 120, 300]);
    expect(DEFAULT_DURATION_SEC).toBe(30);
    expect(isDurationOption(30)).toBe(true);
    expect(isDurationOption(60)).toBe(true);
    expect(isDurationOption(120)).toBe(true);
    expect(isDurationOption(300)).toBe(true);
    expect(isDurationOption(45)).toBe(false);
    expect(isDurationOption('30')).toBe(false);
    expect(isDurationOption(undefined)).toBe(false);
  });

  it('applyRoundOptions 组合难度与时长：写 roundDurationMs 并缩放经典/狂暴动作与剑斗节奏/窗口', () => {
    const baseSnapshot = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
    const cases: Array<[30 | 60 | 120 | 300, number]> = [
      [30, 30_000],
      [60, 60_000],
      [120, 120_000],
      [300, 300_000],
    ];
    for (const [sec, ms] of cases) {
      const normal = applyRoundOptions(DEFAULT_CONFIG, 'normal', sec);
      expect(normal.roundDurationMs).toBe(ms);
      expect(normal.enemy).toEqual(DEFAULT_CONFIG.enemy);
      expect(normal.player).toEqual(DEFAULT_CONFIG.player);

      const hell = applyRoundOptions(DEFAULT_CONFIG, 'hell', sec);
      expect(hell.roundDurationMs).toBe(ms);
      expect(hell.enemy.thrustWindupMs).toBe(280);
      expect(hell.enemy.chopWindupMs).toBe(280);
      expect(hell.enemy.thrustRecoveryMs).toBe(210);
      expect(hell.enemy.chopRecoveryMs).toBe(210);
      expect(hell.enemy.minCooldownMs).toBe(DEFAULT_CONFIG.enemy.minCooldownMs);
      expect(hell.enemy.maxIdleMs).toBe(DEFAULT_CONFIG.enemy.maxIdleMs);
      expect(hell.countdownMs).toBe(DEFAULT_CONFIG.countdownMs);
    }
    expect(DEFAULT_CONFIG).toEqual(baseSnapshot);
  });

  it('时长越长，同一随机种子下可生成的出招时间线越长且仍满足约束', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const counts = DURATION_OPTIONS.map((sec) => {
        const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', sec);
        const events = generateTimeline(config, createRng(seed));
        for (const ev of events) {
          expect(ev.hitAt).toBeLessThanOrEqual(sec - DEFAULT_CONFIG.enemy.endMarginMs / 1000 + 1e-9);
        }
        return events.length;
      });
      expect(counts[0]).toBeGreaterThanOrEqual(10);
      expect(counts[1]).toBeGreaterThan(counts[0]);
      expect(counts[2]).toBeGreaterThan(counts[1]);
      expect(counts[3]).toBeGreaterThan(counts[2]);
      expect(counts[3]).toBeGreaterThan(counts[0] * 8);
      expect(counts[3]).toBeLessThan(counts[0] * 12);
    }
  });

  it('默认难度与默认时长 / 模式：普通 + 30s，经典为默认模式', () => {
    expect(DEFAULT_DIFFICULTY).toBe('normal');
    expect(DEFAULT_DURATION_SEC).toBe(30);
    expect(DEFAULT_MODE).toBe('classic');
  });

  it('剑斗难度缩放：节奏（前摇/收招/收招间隔/硬直）与判定窗口（精准/普通/grace）按难度生效，普通与基准一致', () => {
    expect(SWORDPLAY_TIMING_SCALE).toEqual({ easy: 1.25, normal: 1, hard: 0.75, hell: 0.5 });
    expect(SWORDPLAY_WINDOW_SCALE).toEqual({ easy: 2, normal: 1, hard: 0.75, hell: 0.5 });

    expect(applyDifficulty(DEFAULT_CONFIG, 'normal').swordplay).toEqual(DEFAULT_CONFIG.swordplay);

    const easy = applyDifficulty(DEFAULT_CONFIG, 'easy').swordplay;
    expect(easy).toMatchObject({
      windupMs: 700,
      recoveryMs: 525,
      postBlockRecoveryMs: 475,
      postHitRecoveryMs: 525,
      staggerMs: 563,
      gapMinMs: 650,
      gapMaxMs: 1250,
      perfectWindowMs: 360,
      blockWindowMs: 840,
      graceMs: 120,
    });
    const hard = applyDifficulty(DEFAULT_CONFIG, 'hard').swordplay;
    expect(hard).toMatchObject({
      windupMs: 420,
      recoveryMs: 315,
      postBlockRecoveryMs: 285,
      postHitRecoveryMs: 315,
      staggerMs: 338,
      gapMinMs: 488,
      gapMaxMs: 938,
      perfectWindowMs: 135,
      blockWindowMs: 315,
      graceMs: 45,
    });
    const hell = applyDifficulty(DEFAULT_CONFIG, 'hell').swordplay;
    expect(hell).toMatchObject({
      windupMs: 280,
      recoveryMs: 210,
      postBlockRecoveryMs: 190,
      postHitRecoveryMs: 210,
      staggerMs: 225,
      gapMinMs: 325,
      gapMaxMs: 625,
      perfectWindowMs: 90,
      blockWindowMs: 210,
      graceMs: 30,
    });

    // 硬直基准 450ms（原 1800ms 的 25%）× 节奏倍率 = 563 / 450 / 338 / 225ms
    expect(DEFAULT_CONFIG.swordplay.staggerMs).toBe(450);
    expect(applyDifficulty(DEFAULT_CONFIG, 'normal').swordplay.staggerMs).toBe(450);
    // 核心规则数值不随难度变化：10 血 / 3 心 / 每次硬直 1 击掉 1 格 / 剑盾五五开 / 首招等待 / 滑动冷却
    for (const id of DIFFICULTY_ORDER) {
      const sp = applyDifficulty(DEFAULT_CONFIG, id).swordplay;
      expect(sp.enemyHp, id).toBe(10);
      expect(sp.maxHearts, id).toBe(3);
      expect(sp.strikeDamage, id).toBe(1);
      expect(sp.bladeChance, id).toBe(0.5);
      expect(sp.swipeCooldownMs, id).toBe(120);
      expect(sp.firstAttackMinMs, id).toBe(900);
      expect(sp.firstAttackMaxMs, id).toBe(1400);
      expect(sp.invulnMs, id).toBe(500);
      expect(sp.attackCount, id).toBe(200);
    }
    // 难度越高：出招更快、窗口更窄；简单更慢、窗口更宽
    expect(easy.windupMs).toBeGreaterThan(DEFAULT_CONFIG.swordplay.windupMs);
    expect(hard.windupMs).toBeLessThan(DEFAULT_CONFIG.swordplay.windupMs);
    expect(hell.windupMs).toBeLessThan(hard.windupMs);
    expect(easy.perfectWindowMs).toBeGreaterThan(DEFAULT_CONFIG.swordplay.perfectWindowMs);
    expect(hard.perfectWindowMs).toBeLessThan(DEFAULT_CONFIG.swordplay.perfectWindowMs);
    expect(hell.blockWindowMs).toBeLessThan(hard.blockWindowMs);
    expect(hell.blockWindowMs).toBeGreaterThan(hell.perfectWindowMs);
  });

  it('三种模式（经典 / 狂暴 / 剑斗）都使用所选时长档位，不再写死 2 分钟或忽略时长', () => {
    for (const sec of DURATION_OPTIONS) {
      for (const mode of GAME_MODES) {
        const config = applyRoundOptions(DEFAULT_CONFIG, 'normal', sec, mode);
        expect(config.roundDurationMs, `${mode}/${sec}`).toBe(sec * 1000);
      }
      expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', sec).roundDurationMs).toBe(sec * 1000);
    }
    const hellSword30 = applyRoundOptions(DEFAULT_CONFIG, 'hell', 30, 'swordplay');
    expect(hellSword30.roundDurationMs).toBe(30_000);
    expect(hellSword30.swordplay.windupMs).toBe(280);
    expect(hellSword30.swordplay.perfectWindowMs).toBe(90);
    const easySword300 = applyRoundOptions(DEFAULT_CONFIG, 'easy', 300, 'swordplay');
    expect(easySword300.roundDurationMs).toBe(300_000);
    expect(easySword300.swordplay.windupMs).toBe(700);
    expect(easySword300.swordplay.blockWindowMs).toBe(840);
  });

  it('剑斗「时长」= BOSS 血量档位：30s→10 / 60s→20 / 120s→40 / 300s→100，仅剑斗生效，玩家 3 心不变', () => {
    expect(SWORDPLAY_HP_TIERS).toEqual({ 30: 10, 60: 20, 120: 40, 300: 100 });
    expect(swordplayEnemyHpFor(30)).toBe(10);
    expect(swordplayEnemyHpFor(60)).toBe(20);
    expect(swordplayEnemyHpFor(120)).toBe(40);
    expect(swordplayEnemyHpFor(300)).toBe(100);
    for (const sec of DURATION_OPTIONS) {
      const hp = SWORDPLAY_HP_TIERS[sec];
      for (const diff of DIFFICULTY_ORDER) {
        const sword = applyRoundOptions(DEFAULT_CONFIG, diff, sec, 'swordplay');
        expect(sword.swordplay.enemyHp, `swordplay ${diff}/${sec}`).toBe(hp);
        expect(sword.swordplay.maxHearts, `swordplay ${diff}/${sec}`).toBe(3);
        expect(sword.swordplay.strikeDamage, `swordplay ${diff}/${sec}`).toBe(1);
        expect(sword.swordplay.bladeChance, `swordplay ${diff}/${sec}`).toBe(0.5);
        // 经典 / 狂暴不受剑斗血量档位影响，仍是 30s 档之外的默认值 10
        const classic = applyRoundOptions(DEFAULT_CONFIG, diff, sec, 'classic');
        expect(classic.swordplay.enemyHp, `classic ${diff}/${sec}`).toBe(10);
        const frenzy = applyRoundOptions(DEFAULT_CONFIG, diff, sec, 'frenzy');
        expect(frenzy.swordplay.enemyHp, `frenzy ${diff}/${sec}`).toBe(10);
      }
    }
    // 默认（30s 档）= 10 血，与 DEFAULT_CONFIG.swordplay.enemyHp 一致
    expect(applyRoundOptions(DEFAULT_CONFIG, 'normal', 30, 'swordplay').swordplay.enemyHp).toBe(DEFAULT_CONFIG.swordplay.enemyHp);
    expect(DEFAULT_CONFIG.swordplay.enemyHp).toBe(10);
    // 难度缩放与血量档位互相独立：地狱 300s = 100 血 + 地狱节奏/窗口
    const hell300 = applyRoundOptions(DEFAULT_CONFIG, 'hell', 300, 'swordplay');
    expect(hell300.swordplay).toMatchObject({ enemyHp: 100, windupMs: 280, perfectWindowMs: 90 });
    const easy60 = applyRoundOptions(DEFAULT_CONFIG, 'easy', 60, 'swordplay');
    expect(easy60.swordplay).toMatchObject({ enemyHp: 20, windupMs: 700, blockWindowMs: 840 });
    // 不修改传入的基础配置
    expect(DEFAULT_CONFIG.swordplay.enemyHp).toBe(10);
  });
});
