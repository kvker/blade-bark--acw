import type { GameConfig } from '../config';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'hell';

/** 难度顺序：简单 → 普通 → 困难 → 地狱。 */
export const DIFFICULTY_ORDER: readonly DifficultyId[] = ['easy', 'normal', 'hard', 'hell'] as const;

export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

/**
 * 难度按倍率缩放敌我动作时长：
 * - 敌人：前摇 + 收招
 * - 玩家：举盾动作三段（前摇 + 判定窗 + 收招）
 * - 简单 ×2：看招更从容、举盾判定窗更宽
 * - 普通 ×1：基准
 * - 困难 ×0.75
 * - 地狱 ×0.5：举盾动作更短、反应要求更高
 *
 * 随机间隔区间（最短冷却 / 最长空闲）、开局等待、玩家刺击动作与判定规则保持不变。
 */
export const DIFFICULTY_SCALE: Record<DifficultyId, number> = {
  easy: 2,
  normal: 1,
  hard: 0.75,
  hell: 0.5,
};

export function isDifficultyId(value: unknown): value is DifficultyId {
  return typeof value === 'string' && (DIFFICULTY_ORDER as readonly string[]).includes(value);
}

/** 基于基准配置生成指定难度的配置副本（不修改传入对象）。 */
export function applyDifficulty(base: GameConfig, difficulty: DifficultyId): GameConfig {
  const scale = DIFFICULTY_SCALE[difficulty];
  return {
    ...base,
    enemy: {
      ...base.enemy,
      thrustWindupMs: Math.round(base.enemy.thrustWindupMs * scale),
      chopWindupMs: Math.round(base.enemy.chopWindupMs * scale),
      thrustRecoveryMs: Math.round(base.enemy.thrustRecoveryMs * scale),
      chopRecoveryMs: Math.round(base.enemy.chopRecoveryMs * scale),
    },
    player: {
      ...base.player,
      shieldStartupMs: Math.round(base.player.shieldStartupMs * scale),
      shieldActiveMs: Math.round(base.player.shieldActiveMs * scale),
      shieldRecoveryMs: Math.round(base.player.shieldRecoveryMs * scale),
    },
  };
}

/** 可选对局时长（秒）：30 / 60 / 120 / 300，默认 30。 */
export const DURATION_OPTIONS = [30, 60, 120, 300] as const;
export type DurationSec = (typeof DURATION_OPTIONS)[number];
export const DEFAULT_DURATION_SEC: DurationSec = 30;

export function isDurationOption(value: unknown): value is DurationSec {
  return typeof value === 'number' && (DURATION_OPTIONS as readonly number[]).includes(value);
}

/**
 * 组合应用难度与对局时长：难度只缩放敌人前摇/收招，时长只改 roundDurationMs。
 * 返回新配置对象，不修改传入对象。
 */
export function applyRoundOptions(base: GameConfig, difficulty: DifficultyId, durationSec: DurationSec): GameConfig {
  const next = applyDifficulty(base, difficulty);
  return {
    ...next,
    roundDurationMs: durationSec * 1000,
  };
}
