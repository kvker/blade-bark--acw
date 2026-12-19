/**
 * 刀盾狗 · 暗夜拼刀 —— 可调游戏参数
 *
 * 节奏相关的时间单位统一为毫秒（ms），引擎内部换算成秒。
 * 想要调整难度，只需要改这里，不需要动游戏逻辑。
 */
export interface GameConfig {
  /** 单局时长：撑满即获胜（纯存活、一刀即败）。 */
  roundDurationMs: number;
  /** 倒计时准备时间（3-2-1）。 */
  countdownMs: number;
  enemy: {
    /** 两次出招之间的最短冷却（上一招收招结束后）。 */
    minCooldownMs: number;
    /** 两次出招之间的最长空闲（上一招收招结束后）。 */
    maxIdleMs: number;
    /** 开局第一次出招前的随机等待区间。 */
    firstAttackMinMs: number;
    firstAttackMaxMs: number;
    /** 刺击前摇（从起手到命中）。 */
    thrustWindupMs: number;
    /** 竖劈前摇（从起手到命中）。 */
    chopWindupMs: number;
    /** 命中后的收招时长。 */
    thrustRecoveryMs: number;
    chopRecoveryMs: number;
    /** 被抢攻打断后的踉跄时长（从原定命中时刻起算）。 */
    counterStaggerMs: number;
    /** 同一种攻击最多连续出现次数（避免三连刺/三连劈）。 */
    maxSameInARow: number;
    /** 最后一招必须在结束前该余量内完成命中，避免压线结算。 */
    endMarginMs: number;
  };
  player: {
    /** 刺击前摇（按下到出刀判定窗开始）。 */
    thrustStartupMs: number;
    /** 出刀判定窗（判定窗结束到收招开始）。 */
    thrustActiveMs: number;
    /** 刺击后摇（收招期间无法举盾/再次刺击）。 */
    thrustRecoveryMs: number;
    /** 举盾前摇（点按盾牌到进入格挡判定窗；前摇期间不算格挡）。 */
    shieldStartupMs: number;
    /** 举盾判定窗（只有这段时间内敌人的刺击命中才算格挡）。 */
    shieldActiveMs: number;
    /** 收盾后摇（动作结束前无法再次举盾或刺击）。 */
    shieldRecoveryMs: number;
  };
  /** 狂暴 2 分钟模式（固定 120s，不选时长）的参数。 */
  frenzy: {
    /** 第一刀起手等待区间（ms）。 */
    firstAttackMinMs: number;
    firstAttackMaxMs: number;
    /** 每波连段刀数分布（1..15 刀）；随对局进度向长连段倾斜。 */
    burstWeights: Array<{ count: number; weight: number }>;
    /** 波内相邻两刀间隔：上一刀收招结束 → 下一刀起手（ms），乘提速倍率。 */
    burstGapMinMs: number;
    burstGapMaxMs: number;
    /** 波与波之间的休息间隔（ms），乘提速倍率。 */
    restMinMs: number;
    restMaxMs: number;
    /** 全程线性提速：1.0 → rampEndScale（作用于前摇、收招与间隔）。 */
    rampEndScale: number;
    /** 前摇绝对下限（ms），保证招式可读、可格挡。 */
    minWindupMs: number;
    /** 相邻两刀命中帧的最小间隔（ms），保证上一刀应对动作（尤其刺击收招）结束后有反应余量。 */
    minHitGapMs: number;
    /** 快慢刀：前摇倍率与权重（normal 权重 = 100 - fastWeight - slowWeight）。 */
    fastScale: number;
    fastWeight: number;
    slowScale: number;
    slowWeight: number;
  };
}

export const DEFAULT_CONFIG: GameConfig = {
  roundDurationMs: 30_000,
  countdownMs: 1_500,
  enemy: {
    minCooldownMs: 450,
    maxIdleMs: 1_400,
    firstAttackMinMs: 1_100,
    firstAttackMaxMs: 1_500,
    thrustWindupMs: 560,
    chopWindupMs: 660,
    thrustRecoveryMs: 420,
    chopRecoveryMs: 520,
    counterStaggerMs: 320,
    maxSameInARow: 2,
    endMarginMs: 200,
  },
  player: {
    thrustStartupMs: 60,
    thrustActiveMs: 200,
    thrustRecoveryMs: 300,
    shieldStartupMs: 100,
    shieldActiveMs: 400,
    shieldRecoveryMs: 160,
  },
  frenzy: {
    firstAttackMinMs: 900,
    firstAttackMaxMs: 1300,
    burstWeights: [
      { count: 1, weight: 8 },
      { count: 2, weight: 22 },
      { count: 3, weight: 26 },
      { count: 4, weight: 18 },
      { count: 5, weight: 12 },
      { count: 6, weight: 5 },
      { count: 7, weight: 3 },
      { count: 8, weight: 2 },
      { count: 10, weight: 1.5 },
      { count: 12, weight: 1 },
      { count: 15, weight: 1.5 },
    ],
    burstGapMinMs: 90,
    burstGapMaxMs: 260,
    restMinMs: 650,
    restMaxMs: 1300,
    rampEndScale: 0.75,
    minWindupMs: 240,
    minHitGapMs: 780,
    fastScale: 0.85,
    fastWeight: 24,
    slowScale: 1.45,
    slowWeight: 24,
  },
};

export function roundDurationSec(config: GameConfig = DEFAULT_CONFIG): number {
  return config.roundDurationMs / 1000;
}
