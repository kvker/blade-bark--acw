export type AttackType = 'thrust' | 'chop' | 'diagLeft' | 'diagRight' | 'sweepLeft' | 'sweepRight';
/** 快慢刀变体：经典模式恒为 normal；狂暴模式快刀（短前摇）/ 普通 / 慢刀（举刀停顿延迟落）。 */
export type AttackVariant = 'fast' | 'normal' | 'slow';
/** 屏幕空间的 8 方向（用于剑斗模式拖动化解；招式用到其中 6 个：right / up / upLeft / upRight / downLeft / downRight）。 */
export type SwordDirection = 'up' | 'upRight' | 'right' | 'downRight' | 'down' | 'downLeft' | 'left' | 'upLeft';

/** 剑斗模式：化解所用的手/武器。blade = 左手短刀（剑招，须从左侧起手）；shield = 右手盾牌（盾招，须从右侧起手）。 */
export type SwordplayWeapon = 'blade' | 'shield';

/**
 * 剑斗模式：招式 → 玩家化解所需拖动方向（朝攻击来向滑，即刀光行进方向的反方向；
 * 例如左上→右下的斜劈要往左上滑）。HUD 箭头直接指向该方向。
 * 方向分类（智深 05:45Z）：左上 ↖ / 上 ↑ / 右上 ↗ = 剑招（短刀）；左下 ↙ / 右下 ↘ / 中间 → = 盾招（盾牌）。
 */
export const SWORD_ATTACK_DIRECTION: Record<AttackType, SwordDirection> = {
  thrust: 'right',
  chop: 'up',
  diagLeft: 'upLeft',
  diagRight: 'upRight',
  sweepLeft: 'downLeft',
  sweepRight: 'downRight',
};

/** 剑斗模式：招式 → 化解所须使用的武器（blade 短刀 = 左侧键区起手；shield 盾牌 = 右侧键区起手）。 */
export const SWORD_ATTACK_WEAPON: Record<AttackType, SwordplayWeapon> = {
  chop: 'blade',
  diagLeft: 'blade',
  diagRight: 'blade',
  thrust: 'shield',
  sweepLeft: 'shield',
  sweepRight: 'shield',
};

/** 剑斗模式招式全集（6 招：3 剑 3 盾；节奏与判定窗口随难度缩放，招式种类不变）。 */
export const SWORD_ATTACK_TYPES: readonly AttackType[] = ['thrust', 'chop', 'diagLeft', 'diagRight', 'sweepLeft', 'sweepRight'] as const;

/** 按武器分类的招式：剑招（左斜劈 ↖ / 竖劈 ↑ / 右斜劈 ↗，短刀）。 */
export const SWORDPLAY_BLADE_ATTACKS: readonly AttackType[] = ['chop', 'diagLeft', 'diagRight'] as const;
/** 按武器分类的招式：盾招（左下斜扫 ↙ / 右下斜扫 ↘ / 刺击 →，盾牌）。 */
export const SWORDPLAY_SHIELD_ATTACKS: readonly AttackType[] = ['thrust', 'sweepLeft', 'sweepRight'] as const;

/** 剑斗模式：该招式由盾化解（水平/上撩）还是短刀拼刀（竖向/斜向）。 */
export function isShieldDefense(type: AttackType): boolean {
  return SWORD_ATTACK_WEAPON[type] === 'shield';
}
export type Phase = 'menu' | 'countdown' | 'playing' | 'result';
export type Outcome = 'victory' | 'defeat';
/** 被敌人招式命中的原因（触发受击表现 / 受击飘字）。 */
export type HitReason = 'impaled' | 'shield_broken' | 'sliced';
/** 对局失败原因：被招式命中（HitReason）或 剑斗模式倒计时耗尽（timeout，不是受击，不播受击表现）。 */
export type LossReason = HitReason | 'timeout';
export type PlayerMode = 'idle' | 'shield' | 'thrust';
export type EnemyStateKind = 'idle' | 'windup' | 'recover' | 'staggered';
export type EnemyResult = 'none' | 'blocked' | 'countered' | 'hit';

export interface AttackEvent {
  index: number;
  type: AttackType;
  /** 起手（前摇开始）时刻，单位秒（相对回合开始）。 */
  startAt: number;
  /** 命中帧时刻，单位秒。 */
  hitAt: number;
  /** 收招结束时刻，单位秒。 */
  endAt: number;
  windup: number;
  recovery: number;
  /** 快慢刀变体（缺省视为 normal；经典时间线不携带）。 */
  variant?: AttackVariant;
  /** 狂暴模式：所在连段（波）序号与波内位置（0 起）；经典时间线不携带。 */
  burstIndex?: number;
  burstPos?: number;
}

export interface Score {
  blocks: number;
  counters: number;
}

export interface PlayerThrustSnapshot {
  /** 从按下刺击起经过的时间（秒）。 */
  elapsed: number;
  startup: number;
  activeEnd: number;
  total: number;
  /** 出刀判定窗内为 true（仅用于渲染表现）。 */
  active: boolean;
  /** 本次刺击动作是否已经抢攻成功（整个动作期间敌人进入竖劈前摇即结算）。 */
  resolved: boolean;
}

export interface PlayerShieldSnapshot {
  /** 从点按举盾起经过的时间（秒）。 */
  elapsed: number;
  startup: number;
  activeEnd: number;
  total: number;
  /** 格挡生效（判定全量：举盾动作进行期间恒为 true）。 */
  active: boolean;
}

export interface PlayerSnapshot {
  mode: PlayerMode;
  blocking: boolean;
  shield: PlayerShieldSnapshot | null;
  thrust: PlayerThrustSnapshot | null;
}

export interface EnemySnapshot {
  state: EnemyStateKind;
  attack: AttackType | null;
  /** 当前出招的快慢刀变体（空手/无出招时为 normal）。 */
  variant: AttackVariant;
  /** 当前状态开始的时刻（秒，相对回合开始）。 */
  stateStart: number;
  /** 当前状态结束的时刻（秒）。 */
  until: number;
  hitAt: number;
  result: EnemyResult;
}

export interface SwordplayDefenseSnapshot {
  /** parry = 短刀拼刀（玩家用左侧键区起手）；block = 盾格挡（玩家用右侧键区起手）。 */
  kind: 'parry' | 'block';
  /** 玩家起手所用的手/武器（blade 左侧短刀；shield 右侧盾牌）。 */
  weapon: SwordplayWeapon;
  direction: SwordDirection;
  elapsed: number;
  total: number;
  grade: 'perfect' | 'normal' | 'miss';
}

export interface SwordplayStrikeSnapshot {
  elapsed: number;
  total: number;
  /** slash = 短刀连斩；bash = 盾击。 */
  kind: 'slash' | 'bash';
}

/** 剑斗模式专属快照（非剑斗模式为 null / 缺省）。 */
export interface SwordplaySnapshot {
  enemyHp: number;
  enemyMaxHp: number;
  hearts: number;
  maxHearts: number;
  /** 本次硬直内已命中的攻击次数（0 或 1；每次硬直只允许攻击 1 次，命中后硬直立即结束）。 */
  comboHits: number;
  comboMax: number;
  /** 硬直剩余 / 总时长（秒；非硬直为 0）。 */
  staggerRemaining: number;
  staggerTotal: number;
  defense: SwordplayDefenseSnapshot | null;
  strike: SwordplayStrikeSnapshot | null;
  parries: number;
  blocks: number;
  strikes: number;
  damageDealt: number;
}

export interface SwordplayResultExtra {
  enemyHp: number;
  enemyMaxHp: number;
  hearts: number;
  maxHearts: number;
  parries: number;
  blocks: number;
  strikes: number;
  damageDealt: number;
}

export interface GameSnapshot {
  phase: Phase;
  phaseTime: number;
  elapsed: number;
  remaining: number;
  duration: number;
  outcome: Outcome | null;
  lossReason: LossReason | null;
  score: Score;
  survivedMs: number;
  player: PlayerSnapshot;
  enemy: EnemySnapshot;
  /** 剑斗模式专属状态；其他模式缺省。 */
  swordplay?: SwordplaySnapshot | null;
}

export type EngineEvent =
  | { type: 'round_start' }
  | { type: 'enemy_windup'; attack: AttackType; hitIn: number; variant: AttackVariant; direction?: SwordDirection; weapon?: SwordplayWeapon }
  | { type: 'enemy_strike'; attack: AttackType; blocked: boolean }
  | { type: 'player_thrust_start' }
  | { type: 'player_thrust_swing'; counter: boolean }
  | { type: 'block_success'; attack: 'thrust' }
  | { type: 'counter_success'; attack: 'chop' }
  | { type: 'player_hit'; reason: HitReason }
  | { type: 'defeat'; reason: LossReason }
  | { type: 'victory' }
  // ---- 剑斗模式
  | { type: 'sword_parry'; grade: 'perfect' | 'normal'; attack: AttackType; direction: SwordDirection; weapon: SwordplayWeapon }
  | { type: 'sword_swipe_whiff'; direction: SwordDirection; weapon: SwordplayWeapon; wrong: boolean; reason: 'direction' | 'weapon' | 'early' }
  | { type: 'enemy_staggered'; durationMs: number }
  | { type: 'enemy_stagger_end' }
  | { type: 'sword_combo_hit'; hits: number; kind: 'slash' | 'bash'; enemyHp: number; damage: number }
  | { type: 'sword_damage'; hearts: number; attack: AttackType; reason: HitReason };

export interface RoundResult {
  outcome: Outcome;
  lossReason: LossReason | null;
  survivedMs: number;
  score: Score;
  swordplay?: SwordplayResultExtra;
}
