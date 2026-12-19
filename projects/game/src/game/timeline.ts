import type { GameConfig } from '../config';
import type { Rng } from './rng';
import type { AttackEvent, AttackType, AttackVariant } from './types';

/**
 * 根据配置和随机数生成器，生成一整局的敌人出招时间线。
 *
 * 规则：
 * - 第一招在 [firstAttackMinMs, firstAttackMaxMs] 之间随机起手；
 * - 上一招收招结束后，空闲 [minCooldownMs, maxIdleMs] 再起下一招（最短 CD、最长 IDLE）；
 * - 刺击与竖劈各 50%，同一种最多连续 maxSameInARow 次；
 * - 所有命中必须发生在回合结束前 endMarginMs 之前。
 */
export function generateTimeline(config: GameConfig, rng: Rng): AttackEvent[] {
  const { enemy, roundDurationMs } = config;
  const duration = roundDurationMs / 1000;
  const endLimit = duration - enemy.endMarginMs / 1000;
  const events: AttackEvent[] = [];

  let cursor = rng.range(enemy.firstAttackMinMs, enemy.firstAttackMaxMs) / 1000;
  let lastType: AttackType | null = null;
  let streak = 0;
  const maxStreak = Math.max(1, enemy.maxSameInARow);
  const minGap = enemy.minCooldownMs / 1000;
  const maxGap = Math.max(enemy.minCooldownMs, enemy.maxIdleMs) / 1000;

  // 理论上限只是防御性保护，避免错误配置导致死循环。
  for (let guard = 0; guard < 10_000; guard++) {
    let type: AttackType;
    if (lastType !== null && streak >= maxStreak) {
      type = lastType === 'thrust' ? 'chop' : 'thrust';
    } else {
      type = rng.chance(0.5) ? 'thrust' : 'chop';
    }

    const windup = (type === 'thrust' ? enemy.thrustWindupMs : enemy.chopWindupMs) / 1000;
    const recovery = (type === 'thrust' ? enemy.thrustRecoveryMs : enemy.chopRecoveryMs) / 1000;
    const startAt = cursor;
    const hitAt = startAt + windup;
    if (hitAt > endLimit + 1e-9) break;
    const endAt = hitAt + recovery;

    events.push({
      index: events.length,
      type,
      startAt,
      hitAt,
      endAt,
      windup,
      recovery,
    });

    if (type === lastType) streak += 1;
    else {
      lastType = type;
      streak = 1;
    }

    cursor = endAt + rng.range(minGap, maxGap);
  }

  return events;
}

/**
 * 狂暴 2 分钟模式的时间线生成。
 *
 * 规则（参数见 config.frenzy）：
 * - 以「波（连段）」为单位：每波随机 1–15 刀（权重分布常见 2–5 刀、小概率长连段到 15 刀），
 *   随对局进度权重向长连段倾斜；
 * - 波内相邻两刀间隔 [burstGapMinMs, burstGapMaxMs]；波与波之间休息 [restMinMs, restMaxMs]；
 * - 全程按时间线性提速：1.0 → rampEndScale（作用于前摇、收招与间隔）；前摇不低于 minWindupMs；
 * - 每刀随机快慢刀变体：fast（前摇 ×fastScale）/ normal / slow（前摇 ×slowScale）；
 * - 出招类型仍约 50/50 且同一种最多连 maxSameInARow 次；最后一刀命中必须在结束前 endMarginMs。
 */
export function generateFrenzyTimeline(config: GameConfig, rng: Rng): AttackEvent[] {
  const { enemy, frenzy } = config;
  const duration = config.roundDurationMs / 1000;
  const endLimit = duration - enemy.endMarginMs / 1000;
  const events: AttackEvent[] = [];

  const maxStreak = Math.max(1, enemy.maxSameInARow);
  const rampAt = (t: number): number =>
    1 - (1 - frenzy.rampEndScale) * clamp01(t / Math.max(1e-6, duration));
  const minWindup = frenzy.minWindupMs / 1000;

  const pickType = (lastType: AttackType | null, streak: number): AttackType => {
    if (lastType !== null && streak >= maxStreak) return lastType === 'thrust' ? 'chop' : 'thrust';
    return rng.chance(0.5) ? 'thrust' : 'chop';
  };

  const pickVariant = (): AttackVariant => {
    const fast = Math.max(0, frenzy.fastWeight);
    const slow = Math.max(0, frenzy.slowWeight);
    const normal = Math.max(0, 100 - fast - slow);
    const total = fast + slow + normal;
    if (total <= 0) return 'normal';
    const roll = rng.next() * total;
    if (roll < fast) return 'fast';
    if (roll < fast + slow) return 'slow';
    return 'normal';
  };

  const pickBurstSize = (progress: number): number => {
    const entries = frenzy.burstWeights.filter((item) => item.count >= 1 && item.weight > 0);
    if (entries.length === 0) return 1;
    const weighted = entries.map((item) => {
      const factor = Math.max(0.25, 1 + progress * (Math.min(15, item.count) - 4) * 0.22);
      return { count: Math.min(15, Math.round(item.count)), weight: item.weight * factor };
    });
    const total = weighted.reduce((sum, item) => sum + item.weight, 0);
    if (total <= 0) return 1;
    let roll = rng.next() * total;
    for (const item of weighted) {
      roll -= item.weight;
      if (roll <= 0) return item.count;
    }
    return weighted[weighted.length - 1].count;
  };

  const variantScale = (variant: AttackVariant): number =>
    variant === 'fast' ? frenzy.fastScale : variant === 'slow' ? frenzy.slowScale : 1;

  let cursor = rng.range(frenzy.firstAttackMinMs, frenzy.firstAttackMaxMs) / 1000;
  let lastType: AttackType | null = null;
  let streak = 0;

  // 理论上限只是防御性保护，避免错误配置导致死循环。
  const minHitGap = frenzy.minHitGapMs / 1000;
  let burstIndex = 0;

  for (let guard = 0; guard < 10_000; guard++) {
    const burstSize = pickBurstSize(clamp01(cursor / Math.max(1e-6, duration)));

    for (let inBurst = 0; inBurst < burstSize; inBurst++) {
      const ramp = rampAt(cursor);
      const type = pickType(lastType, streak);
      const variant = pickVariant();

      const baseWindup = (type === 'thrust' ? enemy.thrustWindupMs : enemy.chopWindupMs) / 1000;
      const baseRecovery = (type === 'thrust' ? enemy.thrustRecoveryMs : enemy.chopRecoveryMs) / 1000;
      const windup = Math.max(minWindup, baseWindup * variantScale(variant) * ramp);
      const recovery = baseRecovery * ramp;

      // 相邻命中帧至少间隔 minHitGapMs：不够时把本刀起手往后推（给玩家动作收招留反应余量）
      let startAt = cursor;
      if (events.length > 0) {
        const prevHit = events[events.length - 1].hitAt;
        const minStart = prevHit + minHitGap - windup;
        if (startAt < minStart) startAt = minStart;
      }
      const hitAt = startAt + windup;
      if (hitAt > endLimit + 1e-9) return events;
      const endAt = hitAt + recovery;

      events.push({
        index: events.length,
        type,
        startAt,
        hitAt,
        endAt,
        windup,
        recovery,
        variant,
        burstIndex,
        burstPos: inBurst,
      });

      if (type === lastType) streak += 1;
      else {
        lastType = type;
        streak = 1;
      }

      const isBurstEnd = inBurst + 1 >= burstSize;
      const gapMs = isBurstEnd
        ? rng.range(frenzy.restMinMs, frenzy.restMaxMs)
        : rng.range(frenzy.burstGapMinMs, frenzy.burstGapMaxMs);
      cursor = endAt + (gapMs / 1000) * rampAt(endAt);
      if (isBurstEnd) burstIndex += 1;

      // 下一刀（至少需要 minWindup）连命中都放不下时提前结束，避免空转
      if (cursor + minWindup > endLimit + 1e-9) {
        // 如果这只是波内中间，直接结束；若还在循环里，下面的 hitAt 检查也会返回
        if (isBurstEnd) return events;
      }
    }
  }

  return events;
}

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
