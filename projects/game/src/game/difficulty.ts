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
 * - 普通 ×1：基准（默认）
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

/** 游戏模式：classic = 传统玩法（原规则）；frenzy = 狂暴 2 分钟（连段 + 提速 + 快慢刀）；swordplay = 剑斗（方向化解 + 硬直连斩，单难度）。 */
export type GameMode = 'classic' | 'frenzy' | 'swordplay';

export const GAME_MODES: readonly GameMode[] = ['classic', 'frenzy', 'swordplay'] as const;
export const DEFAULT_MODE: GameMode = 'classic';

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && (GAME_MODES as readonly string[]).includes(value);
}

/** 狂暴模式固定时长（秒）：不提供时长选择。 */
export const FRENZY_DURATION_SEC = 120;

/**
 * 组合应用难度、对局时长与玩法模式：难度缩放敌人前摇/收招与玩家举盾三段；
 * 时长只改 roundDurationMs（狂暴模式固定为 FRENZY_DURATION_SEC，不受所选时长影响）。
 * 返回新配置对象，不修改传入对象。
 */
export function applyRoundOptions(
  base: GameConfig,
  difficulty: DifficultyId,
  durationSec: DurationSec,
  mode: GameMode = DEFAULT_MODE,
): GameConfig {
  const next = applyDifficulty(base, difficulty);
  return {
    ...next,
    roundDurationMs: (mode === 'frenzy' ? FRENZY_DURATION_SEC : durationSec) * 1000,
  };
}
