import type { GameConfig } from '../config';
import type { Rng } from './rng';
import { SWORDPLAY_BLADE_ATTACKS, SWORDPLAY_SHIELD_ATTACKS } from './types';
import type { AttackEvent, AttackType, AttackVariant } from './types';

/**
 * 根据配置和随机数生成器，生成一整局的敌人出招时间线。
 *
 * 规则：
 * - 第一招在 [firstAttackMinMs, firstAttackMaxMs] 之间随机起手；
 * - 上一招收招结束后，空闲 [minCooldownMs, maxIdleMs] 再起下一招（最短 CD、最长 IDLE）；
 * - 刺击与竖劈各 50%，每招独立随机、不限制连续相同招式（理论上可出现任意长的同招连发）；
 * - 所有命中必须发生在回合结束前 endMarginMs 之前。
 */
export function generateTimeline(config: GameConfig, rng: Rng): AttackEvent[] {
  const { enemy, roundDurationMs } = config;
  const duration = roundDurationMs / 1000;
  const endLimit = duration - enemy.endMarginMs / 1000;
  const events: AttackEvent[] = [];

  let cursor = rng.range(enemy.firstAttackMinMs, enemy.firstAttackMaxMs) / 1000;
  const minGap = enemy.minCooldownMs / 1000;
  const maxGap = Math.max(enemy.minCooldownMs, enemy.maxIdleMs) / 1000;

  // 理论上限只是防御性保护，避免错误配置导致死循环。
  for (let guard = 0; guard < 10_000; guard++) {
    const type: AttackType = rng.chance(0.5) ? 'thrust' : 'chop';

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

    cursor = endAt + rng.range(minGap, maxGap);
  }

  return events;
}

/**
 * 狂暴模式的时间线生成（按所选对局时长 roundDurationMs 铺排，默认 30s）。
 *
 * 规则（参数见 config.frenzy）：
 * - 以「波（连段）」为单位：每波随机 1–15 刀（权重分布常见 2–5 刀、小概率长连段到 15 刀），
 *   随对局进度（cursor / 总时长）权重向长连段倾斜；
 * - 波内连续出刀紧密衔接：上一刀收招结束即接下一刀起手（无间隙，startAt = 上一刀 endAt）；
 *   波与波之间休息 [restMinMs, restMaxMs]（乘提速倍率）；
 * - 全程按时间线性提速：整局从 1.0 → rampEndScale（作用于前摇、收招与波间休息）；前摇不低于 minWindupMs；
 * - 每刀随机快慢刀变体：fast（前摇 ×fastScale）/ normal / slow（前摇 ×slowScale）；
 * - 出招类型约 50/50，每刀独立随机、不限制连续相同招式；最后一刀命中必须在结束前 endMarginMs。
 */
export function generateFrenzyTimeline(config: GameConfig, rng: Rng): AttackEvent[] {
  const { enemy, frenzy } = config;
  const duration = config.roundDurationMs / 1000;
  const endLimit = duration - enemy.endMarginMs / 1000;
  const events: AttackEvent[] = [];

  const rampAt = (t: number): number =>
    1 - (1 - frenzy.rampEndScale) * clamp01(t / Math.max(1e-6, duration));
  const minWindup = frenzy.minWindupMs / 1000;

  const pickType = (): AttackType => (rng.chance(0.5) ? 'thrust' : 'chop');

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
  // 理论上限只是防御性保护，避免错误配置导致死循环。
  let burstIndex = 0;

  for (let guard = 0; guard < 10_000; guard++) {
    const burstSize = pickBurstSize(clamp01(cursor / Math.max(1e-6, duration)));

    for (let inBurst = 0; inBurst < burstSize; inBurst++) {
      const ramp = rampAt(cursor);
      const type = pickType();
      const variant = pickVariant();

      const baseWindup = (type === 'thrust' ? enemy.thrustWindupMs : enemy.chopWindupMs) / 1000;
      const baseRecovery = (type === 'thrust' ? enemy.thrustRecoveryMs : enemy.chopRecoveryMs) / 1000;
      const windup = Math.max(minWindup, baseWindup * variantScale(variant) * ramp);
      const recovery = baseRecovery * ramp;

      // 连段内紧密衔接：cursor 已是上一刀收招结束（波内无间隙）；波间休息后重新起手
      const startAt = cursor;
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

      const isBurstEnd = inBurst + 1 >= burstSize;
      // 波内紧接出刀（0 间隙）；波与波之间保留休息间隔
      const gapMs = isBurstEnd ? rng.range(frenzy.restMinMs, frenzy.restMaxMs) : 0;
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

/**
 * 剑斗模式（SWORDPLAY）的招式时间线。
 *
 * 规则（参数见 config.swordplay，均已按难度缩放）：
 * - 6 种招式按武器分两类：先按 bladeChance（默认 50/50）抽剑招 / 盾招，再在类内等概率抽方向；
 * - 每招前摇 windupMs、收招 recoveryMs，招式间隔 [gapMinMs, gapMaxMs]；
 * - 剑斗不计时（至死方休）：时间线不再按 roundDurationMs 截断。generateSwordplayTimeline 先生成 attackCount 招的池子，
 *   引擎在池子用尽时调用 extendSwordplayTimeline 继续补招（从上一招 endAt 之后按间隔续接），保证 100 血档等长局不会打一半没招；
 *   引擎在化解/硬直后按需顺延后续起手时刻。
 */
export function generateSwordplayTimeline(config: GameConfig, rng: Rng): AttackEvent[] {
  return extendSwordplayTimeline(config, rng, [], config.swordplay.attackCount);
}

/**
 * 续接剑斗招式时间线：从 prev 的最后一招 endAt 之后按 [gapMinMs, gapMaxMs] 间隔继续生成 count 招（index 顺延）。
 * prev 为空时等价于从第一招起手等待 [firstAttackMinMs, firstAttackMaxMs] 开始生成。
 */
export function extendSwordplayTimeline(
  config: GameConfig,
  rng: Rng,
  prev: readonly AttackEvent[],
  count: number = 50,
): AttackEvent[] {
  const { swordplay: sp } = config;
  const events: AttackEvent[] = [];
  const windup = sp.windupMs / 1000;
  const recovery = sp.recoveryMs / 1000;
  const last = prev.length > 0 ? prev[prev.length - 1] : null;
  let cursor = last
    ? last.endAt + rng.range(sp.gapMinMs, sp.gapMaxMs) / 1000
    : rng.range(sp.firstAttackMinMs, sp.firstAttackMaxMs) / 1000;

  for (let i = 0; i < count; i++) {
    // 先按 bladeChance（默认 50/50）抽剑招 / 盾招，再在对应类别内等概率抽方向
    const pool = rng.next() < sp.bladeChance ? SWORDPLAY_BLADE_ATTACKS : SWORDPLAY_SHIELD_ATTACKS;
    const type = pool[Math.floor(rng.next() * pool.length) % pool.length];
    const startAt = cursor;
    const hitAt = startAt + windup;
    const endAt = hitAt + recovery;
    events.push({ index: prev.length + events.length, type, startAt, hitAt, endAt, windup, recovery });
    cursor = endAt + rng.range(sp.gapMinMs, sp.gapMaxMs) / 1000;
  }

  return events;
}
