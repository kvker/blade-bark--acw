import type { GameConfig } from '../config';
import type { Rng } from './rng';
import type { AttackEvent, AttackType } from './types';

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
