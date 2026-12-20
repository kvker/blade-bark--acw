import { describe, expect, it } from 'vitest';
import {
  BEST_KEY,
  DIFFICULTY_PREF_KEY,
  DURATION_PREF_KEY,
  MODE_PREF_KEY,
  MUSIC_PREF_KEY,
  GameStore,
  bestKey,
  createWxStorage,
  isBetterRecord,
  parseBestRecord,
  type BestRecord,
  type StorageLike,
} from '../src/platform/storage';

function memoryStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    get: (key) => map.get(key),
    set: (key, value) => {
      map.set(key, value);
    },
  };
}

describe('微信本地存档（与主项目同键同结构）', () => {
  it('存储键与主项目一致', () => {
    expect(BEST_KEY).toBe('daodun-dog.best.v3');
    expect(DIFFICULTY_PREF_KEY).toBe('daodun-dog.difficulty');
    expect(DURATION_PREF_KEY).toBe('daodun-dog.duration');
    expect(MUSIC_PREF_KEY).toBe('daodun-dog.music');
    expect(bestKey('normal', 30)).toBe('normal-30s');
  });

  it('模式偏好默认经典，可持久化，非法值回退经典', () => {
    expect(MODE_PREF_KEY).toBe('daodun-dog.mode');
    const s = memoryStorage();
    const store = new GameStore(s);
    expect(store.loadModePref()).toBe('classic');
    store.saveModePref('swordplay');
    expect(s.map.get(MODE_PREF_KEY)).toBe('swordplay');
    expect(new GameStore(s).loadModePref()).toBe('swordplay');
    store.saveModePref('frenzy');
    expect(new GameStore(s).loadModePref()).toBe('frenzy');
    s.set(MODE_PREF_KEY, 'nope');
    expect(new GameStore(s).loadModePref()).toBe('classic');
  });

  it('最佳记录分桶：三模式都按 模式+难度+时长 分桶，互不覆盖且都能读回', () => {
    expect(bestKey('normal', 30)).toBe('normal-30s');
    expect(bestKey('normal', 30, 'frenzy')).toBe('frenzy-normal-30s');
    expect(bestKey('normal', 120, 'frenzy')).toBe('frenzy-normal-120s');
    expect(bestKey('normal', 30, 'swordplay')).toBe('swordplay-normal-30s');
    expect(bestKey('hell', 300, 'swordplay')).toBe('swordplay-hell-300s');
    const s = memoryStorage();
    const store = new GameStore(s);
    const classic = store.recordResult('normal', 30, { blocks: 2, counters: 1, survivedMs: 9000, victory: false });
    const sword = store.recordResult('normal', 30, { blocks: 5, counters: 4, survivedMs: 30000, victory: true }, 'swordplay');
    const sword60 = store.recordResult('normal', 60, { blocks: 9, counters: 8, survivedMs: 60000, victory: true }, 'swordplay');
    const frenzy = store.recordResult('normal', 30, { blocks: 7, counters: 3, survivedMs: 45000, victory: false }, 'frenzy');
    expect(classic.best.counters).toBe(1);
    expect(sword.best.counters).toBe(4);
    expect(sword60.best.counters).toBe(8);
    expect(frenzy.best.blocks).toBe(7);
    const reopened = new GameStore(s);
    expect(reopened.loadBest('normal', 30)?.counters).toBe(1);
    expect(reopened.loadBest('normal', 30, 'swordplay')?.counters).toBe(4);
    expect(reopened.loadBest('normal', 60, 'swordplay')?.counters).toBe(8);
    expect(reopened.loadBest('normal', 30, 'frenzy')?.blocks).toBe(7);
    expect(reopened.loadBest('easy', 30, 'swordplay')).toBeNull();
  });

  it('旧存档兼容：狂暴旧键 frenzy-难度-120s 沿用；剑斗旧键 swordplay-难度 作为回退读取', () => {
    const legacyRec = { blocks: 3, counters: 2, survivedMs: 8000, score: 5, victory: false };
    const s = memoryStorage();
    s.set(
      BEST_KEY,
      JSON.stringify({
        'frenzy-normal-120s': legacyRec,
        'swordplay-normal': { blocks: 6, counters: 5, survivedMs: 20000, score: 11, victory: false },
      }),
    );
    const store = new GameStore(s);
    expect(store.loadBest('normal', 120, 'frenzy')?.score).toBe(5);
    // 剑斗旧键无时长：任意时长桶缺失时回退显示；新纪录写入新键后以新键为准
    expect(store.loadBest('normal', 30, 'swordplay')?.score).toBe(11);
    expect(store.loadBest('normal', 60, 'swordplay')?.score).toBe(11);
    const worse = store.recordResult('normal', 30, { blocks: 1, counters: 1, survivedMs: 5000, victory: false }, 'swordplay');
    expect(worse.improved).toBe(false);
    expect(worse.best.score).toBe(11);
    const better = store.recordResult('normal', 30, { blocks: 7, counters: 6, survivedMs: 30000, victory: true }, 'swordplay');
    expect(better.improved).toBe(true);
    const raw = JSON.parse(s.map.get(BEST_KEY) as string) as Record<string, BestRecord>;
    expect(raw['swordplay-normal-30s'].score).toBe(13);
    expect(raw['swordplay-normal'].score).toBe(11);
    expect(new GameStore(s).loadBest('normal', 30, 'swordplay')?.score).toBe(13);
    // 其它时长桶仍回退到旧键
    expect(new GameStore(s).loadBest('normal', 60, 'swordplay')?.score).toBe(11);
  });

  it('默认偏好为普通难度 / 30 秒，非法值回退默认', () => {
    const store = new GameStore(memoryStorage());
    expect(store.loadDifficultyPref()).toBe('normal');
    expect(store.loadDurationPref()).toBe(30);
    const s = memoryStorage();
    s.set(DIFFICULTY_PREF_KEY, 'insane');
    s.set(DURATION_PREF_KEY, '45');
    const store2 = new GameStore(s);
    expect(store2.loadDifficultyPref()).toBe('normal');
    expect(store2.loadDurationPref()).toBe(30);
  });

  it('难度与时长偏好可持久化读取', () => {
    const s = memoryStorage();
    const store = new GameStore(s);
    store.saveDifficultyPref('hell');
    store.saveDurationPref(120);
    expect(s.map.get(DIFFICULTY_PREF_KEY)).toBe('hell');
    expect(s.map.get(DURATION_PREF_KEY)).toBe('120');
    const reopened = new GameStore(s);
    expect(reopened.loadDifficultyPref()).toBe('hell');
    expect(reopened.loadDurationPref()).toBe(120);
  });

  it('四档难度的旧存档（easy）原样读取，easy 分桶有效', () => {
    const s = memoryStorage();
    s.set(DIFFICULTY_PREF_KEY, 'easy');
    s.set(BEST_KEY, JSON.stringify({ 'easy-60s': { blocks: 1, counters: 1, survivedMs: 1000, score: 2, victory: true } }));
    const store = new GameStore(s);
    expect(store.loadDifficultyPref()).toBe('easy');
    expect(store.loadBest('easy', 60)?.score).toBe(2);
  });

  it('背景音乐偏好默认开启并可持久化开关', () => {
    const s = memoryStorage();
    const store = new GameStore(s);
    expect(store.loadMusicPref()).toBe(true);
    store.saveMusicPref(false);
    expect(s.map.get(MUSIC_PREF_KEY)).toBe('0');
    expect(new GameStore(s).loadMusicPref()).toBe(false);
    store.saveMusicPref(true);
    expect(new GameStore(s).loadMusicPref()).toBe(true);
  });

  it('首次记录建立最佳记录，improved 仅在刷新旧纪录时为 true', () => {
    const s = memoryStorage();
    const store = new GameStore(s);
    const first = store.recordResult('normal', 30, { blocks: 1, counters: 1, survivedMs: 3000, victory: false });
    expect(first.improved).toBe(false);
    expect(first.best).toEqual({ blocks: 1, counters: 1, survivedMs: 3000, victory: false, score: 2 });
    const raw = JSON.parse(s.map.get(BEST_KEY) as string) as Record<string, BestRecord>;
    expect(raw['normal-30s']).toEqual(first.best);

    const better = store.recordResult('normal', 30, { blocks: 2, counters: 1, survivedMs: 2500, victory: false });
    expect(better.improved).toBe(true);
    expect(better.best.score).toBe(3);

    const worse = store.recordResult('normal', 30, { blocks: 0, counters: 1, survivedMs: 900, victory: false });
    expect(worse.improved).toBe(false);
    expect(worse.best.score).toBe(3);
  });

  it('同分时存活时间更长才算更好（+1ms 容差）', () => {
    const prev: BestRecord = { blocks: 1, counters: 1, survivedMs: 3000, victory: false, score: 2 };
    expect(isBetterRecord(prev, { ...prev, survivedMs: 3000.5 })).toBe(false);
    expect(isBetterRecord(prev, { ...prev, survivedMs: 3001.5 })).toBe(true);
    expect(isBetterRecord(null, prev)).toBe(true);
  });

  it('按难度-时长分桶互不影响', () => {
    const store = new GameStore(memoryStorage());
    store.recordResult('normal', 30, { blocks: 3, counters: 0, survivedMs: 1000, victory: false });
    store.recordResult('hell', 60, { blocks: 0, counters: 2, survivedMs: 9000, victory: true });
    store.recordResult('easy', 60, { blocks: 2, counters: 0, survivedMs: 5000, victory: true });
    expect(store.loadBest('normal', 30)?.score).toBe(3);
    expect(store.loadBest('hell', 60)?.score).toBe(2);
    expect(store.loadBest('easy', 60)?.score).toBe(2);
    expect(store.loadBest('hard', 30)).toBeNull();
  });

  it('损坏的存档数据不会崩溃', () => {
    const s = memoryStorage();
    s.set(BEST_KEY, '{not json');
    const store = new GameStore(s);
    expect(store.loadBest('normal', 30)).toBeNull();
    s.set(BEST_KEY, JSON.stringify({ 'normal-30s': { blocks: 'x' }, bad: {} }));
    expect(store.loadBest('normal', 30)).toBeNull();
    expect(parseBestRecord({ blocks: 1, counters: 2, survivedMs: 3, score: 3, victory: true })).toEqual({
      blocks: 1,
      counters: 2,
      survivedMs: 3,
      victory: true,
      score: 3,
    });
  });

  it('createWxStorage 使用 wx.getStorageSync / setStorageSync，失败时回退内存', () => {
    const calls: Array<[string, unknown]> = [];
    const wxLike = {
      getStorageSync: (k: string) => {
        const hit = calls.find((c) => c[0] === k);
        return hit ? hit[1] : '';
      },
      setStorageSync: (k: string, v: unknown) => {
        calls.push([k, v]);
      },
    };
    const storage = createWxStorage(wxLike);
    storage.set('a', '1');
    expect(storage.get('a')).toBe('1');
    expect(calls).toContainEqual(['a', '1']);

    const failing = createWxStorage({
      getStorageSync: () => {
        throw new Error('io');
      },
      setStorageSync: () => {
        throw new Error('io');
      },
    });
    failing.set('b', '2');
    expect(failing.get('b')).toBe('2');
  });
});
