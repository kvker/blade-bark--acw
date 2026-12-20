import type { DifficultyId, DurationSec, GameMode } from './difficulty';

/** 个人最佳记录（与 localStorage 中 daodun-dog.best.v3 的每条记录结构一致）。 */
export interface BestRecord {
  blocks: number;
  counters: number;
  survivedMs: number;
  victory: boolean;
  score: number;
}

export type BestMap = Partial<Record<string, BestRecord>>;

/**
 * 最佳记录分桶键（模式 + 难度 + 时长，三种模式都带时长）：
 * - 经典：`${difficulty}-${durationSec}s`（如 normal-30s，保持旧键兼容）
 * - 狂暴：`frenzy-${difficulty}-${durationSec}s`（如 frenzy-normal-30s；旧版固定 2 分钟的 `frenzy-<难度>-120s` 正好等于新键在 120s 桶的键名，老记录直接沿用）
 * - 剑斗：`swordplay-${difficulty}-${durationSec}s`（如 swordplay-normal-30s）
 */
export function bestKey(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode = 'classic'): string {
  if (mode === 'swordplay') return `swordplay-${difficulty}-${durationSec}s`;
  if (mode === 'frenzy') return `frenzy-${difficulty}-${durationSec}s`;
  return `${difficulty}-${durationSec}s`;
}

/**
 * 旧版存档的兼容键（精确桶不存在时的回退）：
 * - 剑斗旧版无难度之外的分桶、也无时间上限，键为 `swordplay-${difficulty}`；
 *   读某个时长桶时若没有新记录，就回退显示这条旧记录（新记录写入后新键生效，不再回退）。
 * - 狂暴旧键 `frenzy-${difficulty}-120s` 与新键在 120s 桶完全一致，无需额外回退。
 * - 经典键格式未变，无需回退。
 */
export function legacyBestKeys(difficulty: DifficultyId, _durationSec: DurationSec, mode: GameMode = 'classic'): string[] {
  if (mode === 'swordplay') return [`swordplay-${difficulty}`];
  return [];
}

/** 读取指定「模式 + 难度 + 时长」桶的最佳记录：优先精确键，缺失时依次回退到旧版兼容键。 */
export function readBestFor(
  map: BestMap,
  difficulty: DifficultyId,
  durationSec: DurationSec,
  mode: GameMode = 'classic',
): BestRecord | null {
  const exact = map[bestKey(difficulty, durationSec, mode)];
  if (exact) return exact;
  for (const key of legacyBestKeys(difficulty, durationSec, mode)) {
    const legacy = map[key];
    if (legacy) return legacy;
  }
  return null;
}

/** 新一局是否优于旧最佳：没有旧记录，或分数更高，或同分但坚持更久。 */
export function isBetterBest(prev: BestRecord | null, candidate: { score: number; survivedMs: number }): boolean {
  if (prev === null) return true;
  if (candidate.score > prev.score) return true;
  return candidate.score === prev.score && candidate.survivedMs > prev.survivedMs + 1;
}

/** 校验并解析 localStorage 中的单条记录（格式不对返回 null）。 */
export function parseBestRecord(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<BestRecord>;
  if (
    typeof p.blocks === 'number' &&
    typeof p.counters === 'number' &&
    typeof p.survivedMs === 'number' &&
    typeof p.score === 'number'
  ) {
    return {
      blocks: p.blocks,
      counters: p.counters,
      survivedMs: p.survivedMs,
      victory: Boolean(p.victory),
      score: p.score,
    };
  }
  return null;
}
