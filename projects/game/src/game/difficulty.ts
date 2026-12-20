import type { GameConfig } from '../config';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'hell';

/** 难度顺序：简单 → 普通 → 困难 → 地狱。 */
export const DIFFICULTY_ORDER: readonly DifficultyId[] = ['easy', 'normal', 'hard', 'hell'] as const;

export const DEFAULT_DIFFICULTY: DifficultyId = 'normal';

/**
 * 难度按倍率缩放敌我动作时长（经典 / 狂暴）：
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

/**
 * 剑斗模式的难度缩放（与经典分开定义，因为倒计时 30s 内必须能打空 10 格血）：
 * - 节奏倍率 SWORDPLAY_TIMING_SCALE 作用于前摇 / 收招 / 收招间隔 / 硬直时长。
 *   简单取 ×1.25（稍慢但仍然够快，避免 30s 内 10 次「化解→攻击」来不及打完），困难 ×0.75、地狱 ×0.5 与经典一致。
 * - 招式间隔 gapMin/gapMax：只缩小（困难/地狱），简单保持基准间隔（不再拉长，保证 30s 可完成）。
 * - 判定窗口倍率 SWORDPLAY_WINDOW_SCALE 作用于精准窗口 / 普通窗口 / 命中后 grace：
 *   简单 ×2（更宽）、困难 ×0.75、地狱 ×0.5（更窄）。
 * - 第一招起手等待、滑动冷却、血量 / 心数 / 每击伤害不随难度变化。
 */
export const SWORDPLAY_TIMING_SCALE: Record<DifficultyId, number> = {
  easy: 1.25,
  normal: 1,
  hard: 0.75,
  hell: 0.5,
};

export const SWORDPLAY_WINDOW_SCALE: Record<DifficultyId, number> = {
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
  const spTiming = SWORDPLAY_TIMING_SCALE[difficulty];
  const spWindow = SWORDPLAY_WINDOW_SCALE[difficulty];
  // 剑斗招式间隔只随更难的难度缩短；简单不拉长（否则 30s 内打不完 10 格）
  const spGap = Math.min(1, spTiming);
  const sp = base.swordplay;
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
    swordplay: {
      ...sp,
      windupMs: Math.round(sp.windupMs * spTiming),
      recoveryMs: Math.round(sp.recoveryMs * spTiming),
      postBlockRecoveryMs: Math.round(sp.postBlockRecoveryMs * spTiming),
      postHitRecoveryMs: Math.round(sp.postHitRecoveryMs * spTiming),
      staggerMs: Math.round(sp.staggerMs * spTiming),
      gapMinMs: Math.round(sp.gapMinMs * spGap),
      gapMaxMs: Math.round(sp.gapMaxMs * spGap),
      perfectWindowMs: Math.round(sp.perfectWindowMs * spWindow),
      blockWindowMs: Math.round(sp.blockWindowMs * spWindow),
      graceMs: Math.round(sp.graceMs * spWindow),
    },
  };
}

/** 可选对局时长（秒）：30 / 60 / 120 / 300，默认 30。三种模式共用。 */
export const DURATION_OPTIONS = [30, 60, 120, 300] as const;
export type DurationSec = (typeof DURATION_OPTIONS)[number];
export const DEFAULT_DURATION_SEC: DurationSec = 30;

export function isDurationOption(value: unknown): value is DurationSec {
  return typeof value === 'number' && (DURATION_OPTIONS as readonly number[]).includes(value);
}

/** 游戏模式：classic = 传统玩法（原规则）；frenzy = 狂暴（连段 + 提速 + 快慢刀）；swordplay = 剑斗（方向化解 + 硬直单次攻击）。三种模式都使用所选难度与时长（默认普通 + 30s）。 */
export type GameMode = 'classic' | 'frenzy' | 'swordplay';

export const GAME_MODES: readonly GameMode[] = ['classic', 'frenzy', 'swordplay'] as const;
export const DEFAULT_MODE: GameMode = 'classic';

export function isGameMode(value: unknown): value is GameMode {
  return typeof value === 'string' && (GAME_MODES as readonly string[]).includes(value);
}

/**
 * 组合应用玩法模式、难度与对局时长：
 * - 难度缩放经典/狂暴的敌人前摇/收招与玩家举盾三段，同时缩放剑斗的出招节奏与判定窗口；
 * - 时长写入 roundDurationMs，三种模式（经典 / 狂暴 / 剑斗）都按所选时长跑一整局（倒计时结束即结算）。
 * 返回新配置对象，不修改传入对象。
 */
export function applyRoundOptions(
  base: GameConfig,
  difficulty: DifficultyId,
  durationSec: DurationSec,
  _mode: GameMode = DEFAULT_MODE,
): GameConfig {
  const next = applyDifficulty(base, difficulty);
  return {
    ...next,
    roundDurationMs: durationSec * 1000,
  };
}
