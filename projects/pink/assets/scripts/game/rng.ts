/** 轻量确定性随机数生成器（mulberry32），用于可复现的关卡节奏。 */
export interface Rng {
  next(): number;
  range(min: number, max: number): number;
  chance(probability: number): boolean;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(min, max) {
      if (max <= min) return min;
      return min + (max - min) * next();
    },
    chance(probability) {
      return next() < probability;
    },
  };
}

export function randomSeed(): number {
  return ((Date.now() & 0xffffffff) ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}
