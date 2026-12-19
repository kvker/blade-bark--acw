export type AttackType = 'thrust' | 'chop';
/** 快慢刀变体：经典模式恒为 normal；狂暴模式快刀（短前摇）/ 普通 / 慢刀（举刀停顿延迟落）。 */
export type AttackVariant = 'fast' | 'normal' | 'slow';
export type Phase = 'menu' | 'countdown' | 'playing' | 'result';
export type Outcome = 'victory' | 'defeat';
export type LossReason = 'impaled' | 'shield_broken' | 'sliced';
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
}

export type EngineEvent =
  | { type: 'round_start' }
  | { type: 'enemy_windup'; attack: AttackType; hitIn: number; variant: AttackVariant }
  | { type: 'enemy_strike'; attack: AttackType; blocked: boolean }
  | { type: 'player_thrust_start' }
  | { type: 'player_thrust_swing'; counter: boolean }
  | { type: 'block_success'; attack: 'thrust' }
  | { type: 'counter_success'; attack: 'chop' }
  | { type: 'player_hit'; reason: LossReason }
  | { type: 'defeat'; reason: LossReason }
  | { type: 'victory' };

export interface RoundResult {
  outcome: Outcome;
  lossReason: LossReason | null;
  survivedMs: number;
  score: Score;
}
