import { describe, expect, it } from 'vitest';
import { bestKey, isBetterBest, legacyBestKeys, parseBestRecord, readBestFor, type BestMap, type BestRecord } from '../../assets/scripts/game/best';

const rec = (score: number, survivedMs = 1000, extra: Partial<BestRecord> = {}): BestRecord => ({
  blocks: score,
  counters: 0,
  survivedMs,
  victory: true,
  score,
  ...extra,
});

describe('最佳记录分桶（bestKey）', () => {
  it('经典保持旧键格式：难度-时长', () => {
    expect(bestKey('normal', 30, 'classic')).toBe('normal-30s');
    expect(bestKey('hell', 300, 'classic')).toBe('hell-300s');
    // 不传模式默认经典（与旧行为一致）
    expect(bestKey('easy', 60)).toBe('easy-60s');
  });

  it('狂暴与剑斗都按「模式 + 难度 + 时长」分桶，互不覆盖', () => {
    expect(bestKey('normal', 30, 'frenzy')).toBe('frenzy-normal-30s');
    expect(bestKey('normal', 30, 'swordplay')).toBe('swordplay-normal-30s');
    expect(bestKey('hell', 60, 'swordplay')).toBe('swordplay-hell-60s');
    expect(bestKey('easy', 300, 'frenzy')).toBe('frenzy-easy-300s');
    const keys = new Set([
      bestKey('normal', 30, 'classic'),
      bestKey('normal', 30, 'frenzy'),
      bestKey('normal', 30, 'swordplay'),
      bestKey('normal', 60, 'frenzy'),
      bestKey('normal', 60, 'swordplay'),
    ]);
    expect(keys.size).toBe(5);
  });

  it('狂暴旧键 frenzy-<难度>-120s 与新键的 120s 桶完全重合，老记录不丢', () => {
    expect(bestKey('normal', 120, 'frenzy')).toBe('frenzy-normal-120s');
    const oldMap: BestMap = { 'frenzy-normal-120s': rec(42) };
    expect(readBestFor(oldMap, 'normal', 120, 'frenzy')?.score).toBe(42);
    // 其他时长桶不继承
    expect(readBestFor(oldMap, 'normal', 30, 'frenzy')).toBeNull();
    expect(bestKey('normal', 30, 'frenzy')).not.toBe('frenzy-normal-120s');
  });

  it('剑斗旧键 swordplay-<难度> 作为回退兼容；新桶记录写入后以新桶为准', () => {
    expect(legacyBestKeys('normal', 30, 'swordplay')).toEqual(['swordplay-normal']);
    expect(legacyBestKeys('normal', 30, 'classic')).toEqual([]);
    expect(legacyBestKeys('normal', 30, 'frenzy')).toEqual([]);

    const oldMap: BestMap = { 'swordplay-normal': rec(7, 5000) };
    expect(readBestFor(oldMap, 'normal', 30, 'swordplay')?.score).toBe(7);
    expect(readBestFor(oldMap, 'normal', 60, 'swordplay')?.score).toBe(7);
    // 旧键只对同难度生效
    expect(readBestFor(oldMap, 'hell', 30, 'swordplay')).toBeNull();

    const migrated: BestMap = { ...oldMap, 'swordplay-normal-30s': rec(9, 3000) };
    expect(readBestFor(migrated, 'normal', 30, 'swordplay')?.score).toBe(9);
    expect(readBestFor(migrated, 'normal', 60, 'swordplay')?.score).toBe(7);
  });

  it('剑斗按难度 + 时长分桶：不同难度的旧记录互不串用', () => {
    const map: BestMap = { 'swordplay-hell': rec(5) };
    expect(readBestFor(map, 'hell', 30, 'swordplay')?.score).toBe(5);
    expect(readBestFor(map, 'normal', 30, 'swordplay')).toBeNull();
  });
});

describe('最佳记录比较与解析', () => {
  it('isBetterBest：无旧记录 / 分数更高 / 同分坚持更久 才算破纪录', () => {
    expect(isBetterBest(null, { score: 0, survivedMs: 0 })).toBe(true);
    expect(isBetterBest(rec(5, 10_000), { score: 6, survivedMs: 1000 })).toBe(true);
    expect(isBetterBest(rec(5, 10_000), { score: 5, survivedMs: 10_002 })).toBe(true);
    expect(isBetterBest(rec(5, 10_000), { score: 5, survivedMs: 10_000 })).toBe(false);
    expect(isBetterBest(rec(5, 10_000), { score: 4, survivedMs: 99_999 })).toBe(false);
  });

  it('parseBestRecord 校验旧存档结构', () => {
    expect(parseBestRecord({ blocks: 1, counters: 2, survivedMs: 3000, victory: true, score: 3 })).toEqual({
      blocks: 1,
      counters: 2,
      survivedMs: 3000,
      victory: true,
      score: 3,
    });
    expect(parseBestRecord({ blocks: 1, counters: 2 })).toBeNull();
    expect(parseBestRecord(null)).toBeNull();
    expect(parseBestRecord('x')).toBeNull();
  });
});
