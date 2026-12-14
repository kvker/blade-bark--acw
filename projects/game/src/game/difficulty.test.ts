import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '../config';
import {
  DEFAULT_DURATION_SEC,
  DIFFICULTY_ORDER,
  DIFFICULTY_SCALE,
  DURATION_OPTIONS,
  applyDifficulty,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
} from './difficulty';
import { createRng } from './rng';
import { generateTimeline } from './timeline';

describe('难度配置', () => {
  it('默认顺序与倍率为 简单 2 / 普通 1 / 困难 0.75 / 地狱 0.5', () => {
    expect(DIFFICULTY_ORDER).toEqual(['easy', 'normal', 'hard', 'hell']);
    expect(DIFFICULTY_SCALE).toEqual({ easy: 2, normal: 1, hard: 0.75, hell: 0.5 });
  });

  it('普通与基准配置完全一致', () => {
    expect(applyDifficulty(DEFAULT_CONFIG, 'normal')).toEqual(DEFAULT_CONFIG);
  });

  it('难度只缩放敌人前摇与收招，不修改基准配置', () => {
    const baseSnapshot = JSON.parse(JSON.stringify(DEFAULT_CONFIG));

    const easy = applyDifficulty(DEFAULT_CONFIG, 'easy');
    expect(easy.enemy.thrustWindupMs).toBe(1120);
    expect(easy.enemy.chopWindupMs).toBe(1320);
    expect(easy.enemy.thrustRecoveryMs).toBe(840);
    expect(easy.enemy.chopRecoveryMs).toBe(1040);

    const hard = applyDifficulty(DEFAULT_CONFIG, 'hard');
    expect(hard.enemy.thrustWindupMs).toBe(420);
    expect(hard.enemy.chopWindupMs).toBe(495);
    expect(hard.enemy.thrustRecoveryMs).toBe(315);
    expect(hard.enemy.chopRecoveryMs).toBe(390);

    const hell = applyDifficulty(DEFAULT_CONFIG, 'hell');
    expect(hell.enemy.thrustWindupMs).toBe(280);
    expect(hell.enemy.chopWindupMs).toBe(330);
    expect(hell.enemy.thrustRecoveryMs).toBe(210);
    expect(hell.enemy.chopRecoveryMs).toBe(260);

    for (const diff of [easy, hard, hell]) {
      expect(diff.roundDurationMs).toBe(DEFAULT_CONFIG.roundDurationMs);
      expect(diff.countdownMs).toBe(DEFAULT_CONFIG.countdownMs);
      expect(diff.enemy.minCooldownMs).toBe(DEFAULT_CONFIG.enemy.minCooldownMs);
      expect(diff.enemy.maxIdleMs).toBe(DEFAULT_CONFIG.enemy.maxIdleMs);
      expect(diff.enemy.firstAttackMinMs).toBe(DEFAULT_CONFIG.enemy.firstAttackMinMs);
      expect(diff.enemy.firstAttackMaxMs).toBe(DEFAULT_CONFIG.enemy.firstAttackMaxMs);
      expect(diff.enemy.maxSameInARow).toBe(DEFAULT_CONFIG.enemy.maxSameInARow);
      expect(diff.player).toEqual(DEFAULT_CONFIG.player);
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
        const expectedWindup = (ev.type === 'thrust' ? 280 : 330) / 1000;
        expect(ev.windup).toBeCloseTo(expectedWindup, 10);
        expect(ev.hitAt - ev.startAt).toBeCloseTo(expectedWindup, 10);
      }
    }
  });

  it('isDifficultyId 只接受四个合法值', () => {
    expect(isDifficultyId('easy')).toBe(true);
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

  it('applyRoundOptions 组合难度与时长：只改 roundDurationMs 与敌人动画时长', () => {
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
      expect(hell.enemy.chopWindupMs).toBe(330);
      expect(hell.enemy.thrustRecoveryMs).toBe(210);
      expect(hell.enemy.chopRecoveryMs).toBe(260);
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
});
