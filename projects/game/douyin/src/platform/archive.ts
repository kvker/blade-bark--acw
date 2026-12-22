/** 抖音小站云存档：保存最佳记录与偏好（难度 / 时长·血量档 / 玩法模式）；读档失败时继续可玩且不覆盖云档。 */
import type { DifficultyId, DurationSec, GameMode } from '../../../src/game/difficulty';
import {
  bestKey,
  isBetterBest,
  parseBestRecord as parseCoreBestRecord,
  readBestFor,
  type BestRecord,
} from '../../../src/game/best';

export type { BestRecord };
export type BestMap = Record<string, BestRecord>;

export interface ArchiveData {
  v: 1;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  mode: GameMode;
  best: BestMap;
}

export function parseBestRecord(raw: unknown): BestRecord | null {
  return parseCoreBestRecord(raw);
}

const DIFFS = ['easy', 'normal', 'hard', 'hell'];
const DURATIONS = [30, 60, 120, 300];
const MODES = ['classic', 'frenzy', 'swordplay'];
// 经典：<diff>-<dur>s；狂暴 / 剑斗：<mode>-<diff>-<dur>s；旧版剑斗回退键：swordplay-<diff>
const BEST_KEY_RE = /^(?:(?:frenzy|swordplay)-)?(?:easy|normal|hard|hell)-(?:30|60|120|300)s$|^swordplay-(?:easy|normal|hard|hell)$/;

function parseArchive(text: unknown, defaults: ArchiveData): ArchiveData | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  try {
    const raw = JSON.parse(text) as Record<string, any>;
    if (!raw || typeof raw !== 'object') return null;
    const out: ArchiveData = {
      v: 1,
      difficulty: DIFFS.includes(raw.difficulty) ? raw.difficulty : defaults.difficulty,
      durationSec: DURATIONS.includes(raw.durationSec) ? raw.durationSec : defaults.durationSec,
      mode: MODES.includes(raw.mode) ? raw.mode : defaults.mode,
      best: {},
    };
    if (raw.best && typeof raw.best === 'object') {
      for (const [key, value] of Object.entries(raw.best)) {
        if (!BEST_KEY_RE.test(key)) continue;
        const rec = parseBestRecord(value);
        if (rec) out.best[key] = rec;
      }
    }
    return out;
  } catch {
    return null;
  }
}

function mergeBest(a: BestRecord | undefined, b: BestRecord): BestRecord {
  if (!a) return b;
  if (b.score > a.score || (b.score === a.score && b.survivedMs > a.survivedMs + 1)) return b;
  return a;
}

export class ArchiveStore {
  data: ArchiveData;
  loaded = false;
  loading = false;
  private dirty = false;
  private prefsTouched = false;
  private lastSaveAt = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private saving = false;

  constructor(defaults: ArchiveData) {
    this.data = {
      v: 1,
      difficulty: defaults.difficulty,
      durationSec: defaults.durationSec,
      mode: defaults.mode,
      best: { ...defaults.best },
    };
  }

  /** 读云档；ok 后才允许写入，避免失败时用空数据覆盖云端。 */
  async init(): Promise<void> {
    if (this.loading || this.loaded) return;
    this.loading = true;
    try {
      const d = (globalThis as unknown as { dy?: any }).dy;
      if (!d || typeof d.loadArchive !== 'function') return;
      const res = await d.loadArchive();
      if (res && res.ok) {
        if (res.exist && res.archive) {
          const remote = parseArchive(res.archive, this.data);
          if (remote) {
            // 合并最佳记录：取较高者
            for (const [key, rec] of Object.entries(remote.best)) {
              this.data.best[key] = mergeBest(this.data.best[key], rec);
            }
            if (!this.prefsTouched) {
              this.data.difficulty = remote.difficulty;
              this.data.durationSec = remote.durationSec;
              this.data.mode = remote.mode;
            }
          }
        }
        this.loaded = true;
        if (this.dirty) this.scheduleSave(true);
      }
    } catch (error) {
      console.warn('[archive] load failed', error);
    } finally {
      this.loading = false;
    }
  }

  getBest(key: string): BestRecord | null {
    return this.data.best[key] ?? null;
  }

  /** 读取指定「模式 + 难度 + 时长」桶的最佳记录（含旧版剑斗兼容键回退）。 */
  getBestFor(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode): BestRecord | null {
    return readBestFor(this.data.best, difficulty, durationSec, mode);
  }

  /** 判断本局是否优于旧记录（不写入）。 */
  isBetterFor(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode, candidate: { score: number; survivedMs: number }): boolean {
    return isBetterBest(this.getBestFor(difficulty, durationSec, mode), candidate);
  }

  /** 已判定优于旧记录时写入对应桶。 */
  saveBestFor(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode, rec: BestRecord): void {
    this.recordBest(bestKey(difficulty, durationSec, mode), rec);
  }

  recordBest(key: string, rec: BestRecord): { best: BestRecord; improved: boolean } {
    const prev = this.data.best[key] ?? null;
    const improved =
      prev === null ||
      rec.score > prev.score ||
      (rec.score === prev.score && rec.survivedMs > prev.survivedMs + 1);
    if (improved) {
      this.data.best[key] = rec;
      this.touch();
    }
    return { best: improved ? rec : (prev as BestRecord), improved: improved && prev !== null };
  }

  setPrefs(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode = this.data.mode): void {
    if (this.data.difficulty === difficulty && this.data.durationSec === durationSec && this.data.mode === mode) return;
    this.data.difficulty = difficulty;
    this.data.durationSec = durationSec;
    this.data.mode = mode;
    this.prefsTouched = true;
    this.touch();
  }

  private touch(): void {
    this.dirty = true;
    if (this.loaded) this.scheduleSave(false);
  }

  private scheduleSave(immediate: boolean): void {
    if (this.saving) return;
    const minInterval = 3000;
    const now = Date.now();
    const wait = immediate ? Math.max(0, minInterval - (now - this.lastSaveAt)) : minInterval;
    if (this.saveTimer !== null) {
      if (!immediate) return;
      clearTimeout(this.saveTimer!);
    }
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      void this.flush();
    }, wait);
  }

  async flush(): Promise<void> {
    if (!this.loaded || !this.dirty || this.saving) return;
    const d = (globalThis as unknown as { dy?: any }).dy;
    if (!d || typeof d.saveArchive !== 'function') return;
    this.saving = true;
    const snapshot = JSON.stringify(this.data);
    this.dirty = false;
    this.lastSaveAt = Date.now();
    try {
      const res = await d.saveArchive(snapshot);
      if (!res || !res.ok) {
        this.dirty = true;
        console.warn('[archive] save failed', res && res.code, res && res.logid);
      }
    } catch (error) {
      this.dirty = true;
      console.warn('[archive] save failed', error);
    } finally {
      this.saving = false;
      if (this.dirty && this.loaded) this.scheduleSave(false);
    }
  }
}
