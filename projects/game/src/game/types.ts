export type AttackType = 'thrust' | 'chop';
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
  /** 判定窗内为 true。 */
  active: boolean;
  /** 出刀判定窗是否已经结算过（用于渲染，避免重复触发）。 */
  resolved: boolean;
}

export interface PlayerShieldSnapshot {
  /** 从点按举盾起经过的时间（秒）。 */
  elapsed: number;
  startup: number;
  activeEnd: number;
  total: number;
  /** 判定窗内（格挡生效）为 true。 */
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
  | { type: 'enemy_windup'; attack: AttackType; hitIn: number }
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
