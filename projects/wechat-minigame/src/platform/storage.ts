/**
 * 微信本地存档：沿用主项目的存储键与数据结构（wx.getStorageSync / setStorageSync 替代 localStorage）。
 * - daodun-dog.best.v3  最佳记录（三模式都按「模式 + 难度 + 时长」分桶：经典 normal-30s；狂暴 frenzy-难度-时长s；剑斗 swordplay-难度-时长s，旧版 swordplay-难度 回退兼容）
 * - daodun-dog.difficulty  上次难度
 * - daodun-dog.duration    上次时长（秒，字符串）
 * - daodun-dog.mode        上次玩法模式（classic / frenzy / swordplay）
 * - daodun-dog.music       背景音乐开关（'1' 开 / '0' 关）
 * 读写失败静默回退内存，不影响游戏可玩。
 */
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DEFAULT_MODE,
  isDifficultyId,
  isDurationOption,
  isGameMode,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from '../../../game/src/game/difficulty';

export interface BestRecord {
  blocks: number;
  counters: number;
  survivedMs: number;
  victory: boolean;
  score: number;
}

export type BestMap = Partial<Record<string, BestRecord>>;

export const BEST_KEY = 'daodun-dog.best.v3';
export const DIFFICULTY_PREF_KEY = 'daodun-dog.difficulty';
export const DURATION_PREF_KEY = 'daodun-dog.duration';
export const MODE_PREF_KEY = 'daodun-dog.mode';
export const MUSIC_PREF_KEY = 'daodun-dog.music';

export interface StorageLike {
  get(key: string): unknown;
  set(key: string, value: string): void;
}

/** 基于 wx.getStorageSync / wx.setStorageSync 的存储适配（同步 API）。 */
export function createWxStorage(wxLike: any): StorageLike {
  const memory = new Map<string, string>();
  return {
    get(key: string): unknown {
      try {
        const value = wxLike?.getStorageSync?.(key);
        if (value !== undefined && value !== null && value !== '') return value;
      } catch {
        /* ignore */
      }
      return memory.get(key);
    },
    set(key: string, value: string): void {
      memory.set(key, value);
      try {
        wxLike?.setStorageSync?.(key, value);
      } catch {
        /* 存储失败时保留内存副本 */
      }
    },
  };
}

export function parseBestRecord(raw: unknown): BestRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<BestRecord>;
  if (
    typeof p.blocks === 'number' &&
    typeof p.counters === 'number' &&
    typeof p.survivedMs === 'number' &&
    typeof p.score === 'number' &&
    Number.isFinite(p.blocks) &&
    Number.isFinite(p.counters) &&
    Number.isFinite(p.survivedMs) &&
    Number.isFinite(p.score)
  ) {
    return {
      blocks: Math.max(0, Math.floor(p.blocks)),
      counters: Math.max(0, Math.floor(p.counters)),
      survivedMs: Math.max(0, p.survivedMs),
      victory: Boolean(p.victory),
      score: Math.max(0, Math.floor(p.score)),
    };
  }
  return null;
}

/**
 * 最佳记录分桶键（与主项目 game/best.ts 一致）：
 * - 经典 = 难度 + 对局时长（如 normal-30s，保持旧键兼容）；
 * - 狂暴 = frenzy-难度-时长s（如 frenzy-normal-30s；旧版固定 2 分钟的 frenzy-难度-120s 与新键 120s 桶同名，老记录沿用）；
 * - 剑斗 = swordplay-难度-时长s（如 swordplay-normal-30s）；旧版无时长的 swordplay-难度 作为读取回退。
 */
export function bestKey(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode = DEFAULT_MODE): string {
  if (mode === 'swordplay') return `swordplay-${difficulty}-${durationSec}s`;
  if (mode === 'frenzy') return `frenzy-${difficulty}-${durationSec}s`;
  return `${difficulty}-${durationSec}s`;
}

/** 旧版存档的兼容键（精确桶不存在时的回退；与主项目 legacyBestKeys 一致）：剑斗旧键 swordplay-难度。 */
export function legacyBestKeys(difficulty: DifficultyId, _durationSec: DurationSec, mode: GameMode = DEFAULT_MODE): string[] {
  return mode === 'swordplay' ? [`swordplay-${difficulty}`] : [];
}

/** 存档里合法的记录键（经典 / 狂暴 / 剑斗，含剑斗旧版无时长键），其余键忽略。 */
const BEST_KEY_RE =
  /^(?:(?:easy|normal|hard|hell)-(?:30|60|120|300)s|frenzy-(?:easy|normal|hard|hell)-(?:30|60|120|300)s|swordplay-(?:easy|normal|hard|hell)(?:-(?:30|60|120|300)s)?)$/;

/** 新记录是否优于旧记录：格挡+抢攻多者优先，相同看存活时间（与主项目一致，+1ms 容差）。 */
export function isBetterRecord(prev: BestRecord | null, next: BestRecord): boolean {
  if (prev === null) return true;
  return next.score > prev.score || (next.score === prev.score && next.survivedMs > prev.survivedMs + 1);
}

export class GameStore {
  private storage: StorageLike;
  private memoryBest: BestMap = {};

  constructor(storage: StorageLike) {
    this.storage = storage;
  }

  loadBestMap(): BestMap {
    const out: BestMap = {};
    let raw: unknown = null;
    try {
      raw = this.storage.get(BEST_KEY);
    } catch {
      raw = null;
    }
    if (typeof raw === 'string' && raw) {
      try {
        const parsed = JSON.parse(raw) as Record<string, unknown>;
        if (parsed && typeof parsed === 'object') {
          for (const [key, value] of Object.entries(parsed)) {
            if (!BEST_KEY_RE.test(key)) continue;
            const rec = parseBestRecord(value);
            if (rec) out[key] = rec;
          }
        }
      } catch {
        /* 损坏数据忽略 */
      }
    }
    for (const [key, rec] of Object.entries(this.memoryBest)) {
      if (rec && out[key] === undefined) out[key] = rec;
    }
    return out;
  }

  loadBest(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode = DEFAULT_MODE): BestRecord | null {
    const map = this.loadBestMap();
    const exact = map[bestKey(difficulty, durationSec, mode)];
    if (exact) return exact;
    for (const key of legacyBestKeys(difficulty, durationSec, mode)) {
      const legacy = map[key];
      if (legacy) return legacy;
    }
    return null;
  }

  /**
   * 记录一局结果：仅当优于历史最佳时写入；返回最终最佳记录与是否刷新纪录（improved 不含首次记录）。
   */
  recordResult(
    difficulty: DifficultyId,
    durationSec: DurationSec,
    result: { blocks: number; counters: number; survivedMs: number; victory: boolean },
    mode: GameMode = DEFAULT_MODE,
  ): { best: BestRecord; improved: boolean } {
    const key = bestKey(difficulty, durationSec, mode);
    const prev = this.loadBest(difficulty, durationSec, mode);
    const rec: BestRecord = {
      blocks: result.blocks,
      counters: result.counters,
      survivedMs: result.survivedMs,
      victory: result.victory,
      score: result.blocks + result.counters,
    };
    const better = isBetterRecord(prev, rec);
    if (!better && prev) return { best: prev, improved: false };
    const map = this.loadBestMap();
    map[key] = rec;
    this.memoryBest[key] = rec;
    try {
      this.storage.set(BEST_KEY, JSON.stringify(map));
    } catch {
      /* ignore */
    }
    return { best: rec, improved: better && prev !== null };
  }

  loadDifficultyPref(): DifficultyId {
    try {
      const saved = this.storage.get(DIFFICULTY_PREF_KEY);
      if (isDifficultyId(saved)) return saved;
    } catch {
      /* ignore */
    }
    return DEFAULT_DIFFICULTY;
  }

  saveDifficultyPref(id: DifficultyId): void {
    try {
      this.storage.set(DIFFICULTY_PREF_KEY, id);
    } catch {
      /* ignore */
    }
  }

  loadDurationPref(): DurationSec {
    try {
      const saved = Number(this.storage.get(DURATION_PREF_KEY));
      if (isDurationOption(saved)) return saved;
    } catch {
      /* ignore */
    }
    return DEFAULT_DURATION_SEC;
  }

  saveDurationPref(sec: DurationSec): void {
    try {
      this.storage.set(DURATION_PREF_KEY, String(sec));
    } catch {
      /* ignore */
    }
  }

  loadModePref(): GameMode {
    try {
      const saved = this.storage.get(MODE_PREF_KEY);
      if (isGameMode(saved)) return saved;
    } catch {
      /* ignore */
    }
    return DEFAULT_MODE;
  }

  saveModePref(mode: GameMode): void {
    try {
      this.storage.set(MODE_PREF_KEY, mode);
    } catch {
      /* ignore */
    }
  }

  /** 背景音乐开关：默认开；只认 '0' / '1'，其它值回退默认。 */
  loadMusicPref(): boolean {
    try {
      const saved = this.storage.get(MUSIC_PREF_KEY);
      if (saved === '0' || saved === 0 || saved === false) return false;
      if (saved === '1' || saved === 1 || saved === true) return true;
    } catch {
      /* ignore */
    }
    return true;
  }

  saveMusicPref(enabled: boolean): void {
    try {
      this.storage.set(MUSIC_PREF_KEY, enabled ? '1' : '0');
    } catch {
      /* ignore */
    }
  }
}
