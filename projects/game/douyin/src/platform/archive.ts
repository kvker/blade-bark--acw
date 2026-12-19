/** 抖音小站云存档：保存最佳记录与偏好；读档失败时继续可玩且不覆盖云档。 */

import type { DifficultyId, DurationSec } from '../../../src/game/difficulty';

export interface BestRecord {
  blocks: number;
  counters: number;
  survivedMs: number;
  victory: boolean;
  score: number;
}

export type BestMap = Record<string, BestRecord>;

export interface ArchiveData {
  v: 1;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  best: BestMap;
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

function parseArchive(text: unknown, defaults: ArchiveData): ArchiveData | null {
  if (typeof text !== 'string' || !text.trim()) return null;
  try {
    const raw = JSON.parse(text) as Record<string, any>;
    if (!raw || typeof raw !== 'object') return null;
    const out: ArchiveData = {
      v: 1,
      difficulty: raw.difficulty === 'easy' || raw.difficulty === 'normal' || raw.difficulty === 'hard' || raw.difficulty === 'hell' ? raw.difficulty : defaults.difficulty,
      durationSec: raw.durationSec === 30 || raw.durationSec === 60 || raw.durationSec === 120 || raw.durationSec === 300 ? raw.durationSec : defaults.durationSec,
      best: {},
    };
    if (raw.best && typeof raw.best === 'object') {
      for (const [key, value] of Object.entries(raw.best)) {
        if (!/^(easy|normal|hard|hell)-(30|60|120|300)s$/.test(key)) continue;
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
    this.data = { v: 1, difficulty: defaults.difficulty, durationSec: defaults.durationSec, best: { ...defaults.best } };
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

  setPrefs(difficulty: DifficultyId, durationSec: DurationSec): void {
    if (this.data.difficulty === difficulty && this.data.durationSec === durationSec) return;
    this.data.difficulty = difficulty;
    this.data.durationSec = durationSec;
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
