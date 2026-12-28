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
    /** 竖劈前摇（从起手到命中）：举刀动作，时长与刺击一致（只改姿态表现，不改节奏时长）。 */
    chopWindupMs: number;
    /** 命中后的收招时长。 */
    thrustRecoveryMs: number;
    chopRecoveryMs: number;
    /** 被抢攻打断后的踉跄时长（从抢攻成功时刻起算；经典模式踉跄结束后按原休息间隔尽快接下一招）。 */
    counterStaggerMs: number;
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
  /** 狂暴模式（连段 + 提速 + 快慢刀）的参数；对局时长与经典共用所选时长（默认 30s），提速按整局时长铺排。 */
  frenzy: {
    /** 第一刀起手等待区间（ms）。 */
    firstAttackMinMs: number;
    firstAttackMaxMs: number;
    /** 每波连段刀数分布（1..15 刀）；随对局进度向长连段倾斜。 */
    burstWeights: Array<{ count: number; weight: number }>;
    /** 波与波之间的休息间隔（ms），乘提速倍率；波内连续出刀无间隙（上一刀收招结束即接下一刀起手）。 */
    restMinMs: number;
    restMaxMs: number;
    /** 全程线性提速：1.0 → rampEndScale（作用于前摇、收招与间隔）。 */
    rampEndScale: number;
    /** 前摇绝对下限（ms），保证招式可读、可格挡。 */
    minWindupMs: number;
    /** 快慢刀：前摇倍率与权重（normal 权重 = 100 - fastWeight - slowWeight）。 */
    fastScale: number;
    fastWeight: number;
    slowScale: number;
    slowWeight: number;
  };
  /**
   * 剑斗模式（方向化解 + 硬直单次攻击）的基准参数（普通难度）。
   * 难度会缩放这里的前摇/收招/收招间隔/硬直时长与判定窗口（见 game/difficulty.ts 的 SWORDPLAY_TIMING_SCALE / SWORDPLAY_WINDOW_SCALE）；
   * 对局时长与经典共用所选时长（默认 30s）：倒计时内打空 enemyHp 获胜，时间到未打空判负。
   */
  swordplay: {
    /** 敌人血量（格）。 */
    enemyHp: number;
    /** 玩家心数。 */
    maxHearts: number;
    /** 每招前摇 / 收招（ms）。 */
    windupMs: number;
    recoveryMs: number;
    /** 普通化解后敌人收招（ms）。 */
    postBlockRecoveryMs: number;
    /** 玩家被击中后敌人收招（ms）。 */
    postHitRecoveryMs: number;
    /** 第一招起手等待与两招之间的间隔（ms）。 */
    firstAttackMinMs: number;
    firstAttackMaxMs: number;
    gapMinMs: number;
    gapMaxMs: number;
    /** 时间线预生成的招式池上限（按招数生成；命中时刻必须早于回合结束前 endMarginMs，超出即截断）。 */
    attackCount: number;
    /** 每次出招先抽「剑招」的概率（0–1，默认 0.5：剑招 / 盾招五五开）；再在对应类内等概率抽方向。 */
    bladeChance: number;
    /** 精准化解窗口：滑动落在 [hitAt - perfectWindowMs, hitAt + graceMs] 且方向正确。 */
    perfectWindowMs: number;
    /** 普通化解窗口：滑动落在 [hitAt - blockWindowMs, hitAt - perfectWindowMs) 且方向正确。 */
    blockWindowMs: number;
    /** 命中后宽限（ms）：命中帧之后这一小段时间内滑对仍算精准化解。 */
    graceMs: number;
    /** 两次滑动之间的最短间隔（ms）。 */
    swipeCooldownMs: number;
    /** 精准化解后的敌人硬直时长（ms）：普通基准 450ms（原 1800ms 的 25%，智深 msg=ae25e579 / #21；按难度节奏倍率缩放 563/450/338/225ms）。 */
    staggerMs: number;
    /** 硬直内单次攻击（短刀连斩 / 盾击）的伤害；每次硬直只允许攻击 1 次，命中后硬直立即结束。 */
    strikeDamage: number;
    /** 玩家被击中后的短暂无敌（ms）。 */
    invulnMs: number;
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
    chopWindupMs: 560,
    thrustRecoveryMs: 420,
    chopRecoveryMs: 420,
    counterStaggerMs: 200,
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
    restMinMs: 650,
    restMaxMs: 1300,
    rampEndScale: 0.75,
    minWindupMs: 240,
    fastScale: 0.85,
    fastWeight: 24,
    slowScale: 1.45,
    slowWeight: 24,
  },
  swordplay: {
    enemyHp: 10,
    maxHearts: 3,
    windupMs: 560,
    recoveryMs: 420,
    postBlockRecoveryMs: 380,
    postHitRecoveryMs: 420,
    firstAttackMinMs: 900,
    firstAttackMaxMs: 1400,
    gapMinMs: 650,
    gapMaxMs: 1250,
    attackCount: 200,
    bladeChance: 0.5,
    perfectWindowMs: 180,
    blockWindowMs: 420,
    graceMs: 60,
    swipeCooldownMs: 120,
    staggerMs: 450,
    strikeDamage: 1,
    invulnMs: 500,
  },
};

export function roundDurationSec(config: GameConfig = DEFAULT_CONFIG): number {
  return config.roundDurationMs / 1000;
}
