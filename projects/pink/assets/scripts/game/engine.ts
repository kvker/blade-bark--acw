import type { GameConfig } from '../config';
import type {
  AttackEvent,
  AttackType,
  AttackVariant,
  EnemyResult,
  EnemySnapshot,
  EnemyStateKind,
  EngineEvent,
  GameSnapshot,
  HitReason,
  LossReason,
  Outcome,
  Phase,
  PlayerMode,
  PlayerSnapshot,
  RoundResult,
  Score,
} from './types';

interface PlayerThrustInternal {
  elapsed: number;
  startup: number;
  activeEnd: number;
  total: number;
  /** 是否已经抢攻成功（一次刺击动作最多结算一次）。 */
  resolved: boolean;
  /** 是否已经发出过出刀表现事件（避免同一动作重复）。 */
  swung: boolean;
}

interface PlayerShieldInternal {
  /** 动作开始时刻（秒，相对回合开始）。 */
  startedAt: number;
  /** 举盾前摇（此段不算格挡）。 */
  startup: number;
  /** 判定窗结束时刻（相对动作开始，秒）。 */
  activeEnd: number;
  /** 动作总时长（前摇 + 判定窗 + 收招，秒）。 */
  total: number;
}

/** 模拟固定步长：240Hz，足够让判定时间误差小于 4.2ms */
const FIXED_DT = 1 / 240;
const EPS = 1e-9;

/**
 * 纯逻辑拼刀引擎，不依赖 DOM / three.js，可单元测试。
 *
 * 判定规则（一刀即败，判定全量、保留动作表现）：
 * - 敌人刺击：命中帧落在我举盾动作进行期间（按下瞬间 → 动作结束）→ 格挡成功；否则被刺中落败。
 * - 敌人竖劈：整个刺击动作期间（前摇 / 判定窗 / 收招）敌人进入竖劈前摇 → 立即抢攻成功，打断敌人；
 *   否则竖劈命中，举盾（动作进行中）则破防，没举盾则被劈中，均落败。
 * - 举盾是点按触发的一次性动作：抬盾（前摇）→ 举盾 → 落盾（收招）只是动作表现，整段都算格挡；
 *   动作期间无法再次举盾或刺击（输入忽略、不缓存）。按住不再持续生效。
 * - 刺击同样保留前摇 / 判定窗 / 后摇动作表现；后摇期间无法举盾或再次刺击，乱按会挨打。
 */
export class GameEngine {
  readonly config: GameConfig;

  private phase: Phase = 'menu';
  private phaseTime = 0;
  private elapsed = 0;
  private accumulator = 0;

  private timeline: AttackEvent[] = [];
  private nextEventIndex = 0;

  private score: Score = { blocks: 0, counters: 0 };
  private outcome: Outcome | null = null;
  private lossReason: LossReason | null = null;

  private shieldAction: PlayerShieldInternal | null = null;
  private shieldQueued = false;
  private thrustQueued = false;
  private playerThrust: PlayerThrustInternal | null = null;

  private enemyState: EnemyStateKind = 'idle';
  private enemyStateStart = 0;
  private enemyUntil = 0;
  private enemyHitAt = 0;
  private enemyAttack: AttackType | null = null;
  private enemyVariant: AttackVariant = 'normal';
  private enemyResult: EnemyResult = 'none';

  private events: EngineEvent[] = [];

  constructor(config: GameConfig) {
    this.config = config;
  }

  // ---------------------------------------------------------------- 控制接口

  /** 开始新的一局：进入倒计时，随后自动进入 playing。 */
  startRound(timeline: AttackEvent[]): void {
    this.timeline = timeline;
    this.nextEventIndex = 0;
    this.phase = 'countdown';
    this.phaseTime = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.score = { blocks: 0, counters: 0 };
    this.outcome = null;
    this.lossReason = null;
    this.shieldAction = null;
    this.shieldQueued = false;
    this.thrustQueued = false;
    this.playerThrust = null;
    this.resetEnemy(0);
    this.events = [];
  }

  /**
   * 激励视频复活：仅在失败结算后可用，保留已坚持时间与得分，从当前时刻继续本局。
   * 复活次数由调用方限制；非失败结算状态返回 false。
   */
  reviveFromDefeat(): boolean {
    if (this.phase !== 'result' || this.outcome !== 'defeat') return false;
    this.phase = 'playing';
    this.phaseTime = 0;
    this.outcome = null;
    this.lossReason = null;
    this.accumulator = 0;
    this.shieldAction = null;
    this.shieldQueued = false;
    this.thrustQueued = false;
    this.playerThrust = null;
    this.resetEnemy(this.elapsed);
    return true;
  }

  resetToMenu(): void {
    this.phase = 'menu';
    this.phaseTime = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.timeline = [];
    this.nextEventIndex = 0;
    this.score = { blocks: 0, counters: 0 };
    this.outcome = null;
    this.lossReason = null;
    this.shieldAction = null;
    this.shieldQueued = false;
    this.thrustQueued = false;
    this.playerThrust = null;
    this.resetEnemy(0);
    this.events = [];
  }

  /**
   * 点按举盾按钮：触发一次举盾动作（前摇 → 判定窗 → 收招），判定全量（按下到动作结束整段格挡）。
   * 动作期间或刺击动作期间的连点会被忽略，不缓存；按住也只算一次。
   * 例外：刺击已经抢攻成功（resolved）后立即解除刺击的输入锁定，可马上接下一次举盾/刺击。
   */
  pressShield(): void {
    if (this.phase !== 'playing') return;
    if (this.shieldAction !== null || this.shieldQueued) return;
    if (this.playerThrust !== null && !this.playerThrust.resolved) return;
    this.shieldQueued = true;
  }

  /** 点按刺击按钮。后摇期间的连点会被忽略，不缓存；举盾动作期间按刺击同样被忽略；抢攻成功后立即解锁。 */
  pressThrust(): void {
    if (this.phase !== 'playing') return;
    if (this.playerThrust !== null && !this.playerThrust.resolved) return;
    if (this.shieldAction !== null || this.shieldQueued) return;
    this.thrustQueued = true;
  }

  drainEvents(): EngineEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  // ---------------------------------------------------------------- 主循环

  step(dtInput: number): void {
    if (!(dtInput > 0)) return;
    const dt = dtInput;

    if (this.phase === 'menu') return;

    if (this.phase === 'countdown') {
      this.phaseTime += dt;
      const countdown = this.config.countdownMs / 1000;
      if (this.phaseTime + EPS < countdown) return;
      const carry = this.phaseTime - countdown;
      this.phase = 'playing';
      this.phaseTime = 0;
      this.elapsed = 0;
      this.accumulator = carry > 0 ? carry : 0;
      this.resetPlayer();
      this.resetEnemy(0);
      this.events.push({ type: 'round_start' });
    }

    if (this.phase === 'playing') {
      this.accumulator += dt;
      while (this.accumulator + EPS >= FIXED_DT && this.phase === 'playing') {
        this.accumulator -= FIXED_DT;
        this.tick(FIXED_DT);
      }
      return;
    }

    if (this.phase === 'result') {
      this.phaseTime += dt;
    }
  }

  private tick(dt: number): void {
    // 1. 应用本 tick 之前排队的输入（举盾与刺击互斥，同一 tick 只接受先按下的那个）
    if (this.shieldQueued) {
      this.shieldQueued = false;
      if (this.phase === 'playing' && (this.playerThrust === null || this.playerThrust.resolved) && this.shieldAction === null) {
        const p = this.config.player;
        this.playerThrust = null;
        this.shieldAction = {
          startedAt: this.elapsed,
          startup: p.shieldStartupMs / 1000,
          activeEnd: (p.shieldStartupMs + p.shieldActiveMs) / 1000,
          total: (p.shieldStartupMs + p.shieldActiveMs + p.shieldRecoveryMs) / 1000,
        };
      }
    }
    if (this.thrustQueued) {
      this.thrustQueued = false;
      if ((this.playerThrust === null || this.playerThrust.resolved) && this.shieldAction === null && this.phase === 'playing') {
        const p = this.config.player;
        this.playerThrust = {
          elapsed: 0,
          startup: p.thrustStartupMs / 1000,
          activeEnd: (p.thrustStartupMs + p.thrustActiveMs) / 1000,
          total: (p.thrustStartupMs + p.thrustActiveMs + p.thrustRecoveryMs) / 1000,
          resolved: false,
          swung: false,
        };
        this.events.push({ type: 'player_thrust_start' });
      }
    }

    // 2. 敌人收招 / 踉跄结束后回到待机
    if (
      (this.enemyState === 'recover' || this.enemyState === 'staggered') &&
      this.elapsed + EPS >= this.enemyUntil
    ) {
      this.enemyState = 'idle';
      this.enemyStateStart = this.enemyUntil;
      this.enemyUntil = this.enemyUntil;
      this.enemyHitAt = this.enemyUntil;
      this.enemyAttack = null;
      this.enemyVariant = 'normal';
      this.enemyResult = 'none';
    }

    // 3. 到达起手时刻，开始前摇
    if (this.nextEventIndex < this.timeline.length) {
      const next = this.timeline[this.nextEventIndex];
      if (this.elapsed + EPS >= next.startAt) {
        this.nextEventIndex += 1;
        this.enemyState = 'windup';
        this.enemyStateStart = next.startAt;
        this.enemyUntil = next.hitAt;
        this.enemyHitAt = next.hitAt;
        this.enemyAttack = next.type;
        this.enemyVariant = next.variant ?? 'normal';
        this.enemyResult = 'none';
        this.events.push({
          type: 'enemy_windup',
          attack: next.type,
          hitIn: Math.max(0, next.hitAt - this.elapsed),
          variant: this.enemyVariant,
        });
      }
    }

    // 4. 到达命中帧，结算敌人攻击（如果玩家出刀判定窗还没开始，则来不及抢攻）
    if (this.enemyState === 'windup' && this.elapsed + EPS >= this.enemyHitAt) {
      const active = this.timeline[this.nextEventIndex - 1];
      const type = this.enemyAttack as AttackType;
      const blocking = this.isBlockingAt(this.enemyHitAt);

      this.events.push({ type: 'enemy_strike', attack: type, blocked: type === 'thrust' && blocking });

      if (type === 'thrust' && blocking) {
        this.score.blocks += 1;
        this.enemyState = 'recover';
        this.enemyStateStart = active.hitAt;
        this.enemyUntil = active.endAt;
        this.enemyResult = 'blocked';
        this.events.push({ type: 'block_success', attack: 'thrust' });
      } else {
        const reason: HitReason =
          type === 'thrust' ? 'impaled' : blocking ? 'shield_broken' : 'sliced';
        this.enemyState = 'recover';
        this.enemyStateStart = active.hitAt;
        this.enemyUntil = active.endAt;
        this.enemyResult = 'hit';
        this.finishRound('defeat', reason);
        return;
      }
    }

    // 5. 推进玩家刺击，并在到达出刀判定窗时结算抢攻
    if (this.playerThrust !== null) {
      const th = this.playerThrust;
      th.elapsed += dt;

      // 判定全量：整个刺击动作期间（前摇 / 判定窗 / 收招）只要敌人处于竖劈前摇，立即抢攻成功
      if (!th.resolved && this.enemyState === 'windup' && this.enemyAttack === 'chop') {
        th.resolved = true;
        const active = this.timeline[this.nextEventIndex - 1];
        this.score.counters += 1;
        this.enemyState = 'staggered';
        this.enemyStateStart = this.elapsed;
        // 踉跄从抢攻成功时刻起算，时长缩短（counterStaggerMs）。
        const staggerEnd = this.elapsed + this.config.enemy.counterStaggerMs / 1000;
        const nextUp = this.timeline[this.nextEventIndex];
        if (nextUp && active.burstIndex === undefined) {
          // 经典模式：被破解的下劈直接取消（不再等原命中/收招），踉跄结束后按原休息间隔尽快接下一招。
          // 只把「下一招」提前，后续招式保持原定时间：避免多次抢攻累计前移把回合末尾的招式拉早，
          // 导致最后几秒不再出招（回合总时长固定，时间线仍铺到结束）。
          const originalGap = Math.max(0, nextUp.startAt - active.endAt);
          const shiftedStart = staggerEnd + originalGap;
          if (shiftedStart < nextUp.startAt) {
            const shift = shiftedStart - nextUp.startAt;
            this.timeline[this.nextEventIndex] = {
              ...nextUp,
              startAt: nextUp.startAt + shift,
              hitAt: nextUp.hitAt + shift,
              endAt: nextUp.endAt + shift,
            };
          }
          this.enemyUntil = staggerEnd;
        } else if (nextUp) {
          // 狂暴连段内紧接出刀时，踉跄不会吃掉下一刀的前摇：最多持续到下一刀起手
          this.enemyUntil = nextUp.startAt < staggerEnd ? Math.max(active.hitAt, nextUp.startAt) : staggerEnd;
        } else {
          this.enemyUntil = staggerEnd;
        }
        this.enemyResult = 'countered';
        this.events.push({ type: 'player_thrust_swing', counter: true });
        this.events.push({ type: 'counter_success', attack: 'chop' });
      }

      // 未抢攻成功时，到达前摇结束仍补一次「刺空」表现
      if (!th.resolved && !th.swung && th.elapsed + EPS >= th.startup) {
        th.swung = true;
        this.events.push({ type: 'player_thrust_swing', counter: false });
      }

      if (th.elapsed + EPS >= th.total) {
        this.playerThrust = null;
      }
    }

    // 6. 推进时间（举盾动作到时自动结束）并检查存活获胜
    this.elapsed += dt;
    if (this.shieldAction !== null && this.elapsed + EPS >= this.shieldAction.startedAt + this.shieldAction.total) {
      this.shieldAction = null;
    }
    const duration = this.config.roundDurationMs / 1000;
    if (this.elapsed + EPS >= duration) {
      this.elapsed = duration;
      this.finishRound('victory', null);
    }
  }

  private finishRound(outcome: Outcome, reason: LossReason | null): void {
    this.phase = 'result';
    this.phaseTime = 0;
    this.outcome = outcome;
    this.lossReason = reason;
    this.accumulator = 0;
    this.shieldAction = null;
    this.shieldQueued = false;
    this.thrustQueued = false;
    this.playerThrust = null;

    if (outcome === 'defeat' && reason !== null) {
      if (reason !== 'timeout') this.events.push({ type: 'player_hit', reason });
      this.events.push({ type: 'defeat', reason });
    } else {
      this.events.push({ type: 'victory' });
    }
  }

  private resetPlayer(): void {
    this.playerThrust = null;
    this.thrustQueued = false;
    this.shieldAction = null;
    this.shieldQueued = false;
  }

  private resetEnemy(at: number): void {
    this.enemyState = 'idle';
    this.enemyStateStart = at;
    this.enemyUntil = at;
    this.enemyHitAt = at;
    this.enemyAttack = null;
    this.enemyVariant = 'normal';
    this.enemyResult = 'none';
  }

  /**
   * 指定时刻 t（秒，相对回合开始）是否处于格挡状态。
   * 判定全量：举盾动作从按下瞬间到收招结束（startedAt → +total）整段都算格挡，
   * 前摇 / 收招只是动作表现，不产生判定空窗。
   */
  private isBlockingAt(t: number): boolean {
    const s = this.shieldAction;
    if (s === null || this.playerThrust !== null || this.phase !== 'playing') return false;
    const offset = t - s.startedAt;
    return offset >= -EPS && offset <= s.total + EPS;
  }

  // ---------------------------------------------------------------- 只读快照

  getResult(): RoundResult | null {
    if (this.phase !== 'result' || this.outcome === null) return null;
    return {
      outcome: this.outcome,
      lossReason: this.lossReason,
      survivedMs: this.elapsed * 1000,
      score: { ...this.score },
    };
  }

  getTimeline(): readonly AttackEvent[] {
    return this.timeline;
  }

  getSnapshot(): GameSnapshot {
    const duration = this.config.roundDurationMs / 1000;
    let mode: PlayerMode = 'idle';
    let blocking = false;
    let shield: PlayerSnapshot['shield'] = null;
    let thrust: PlayerSnapshot['thrust'] = null;

    if (this.phase === 'playing') {
      if (this.playerThrust !== null) {
        mode = 'thrust';
        const th = this.playerThrust;
        thrust = {
          elapsed: th.elapsed,
          startup: th.startup,
          activeEnd: th.activeEnd,
          total: th.total,
          active: th.elapsed + EPS >= th.startup && th.elapsed < th.activeEnd,
          resolved: th.resolved,
        };
      } else if (this.shieldAction !== null) {
        mode = 'shield';
        const s = this.shieldAction;
        blocking = this.isBlockingAt(this.elapsed);
        shield = {
          elapsed: Math.max(0, Math.min(s.total, this.elapsed - s.startedAt)),
          startup: s.startup,
          activeEnd: s.activeEnd,
          total: s.total,
          active: blocking,
        };
      }
    }

    const enemy: EnemySnapshot = {
      state: this.enemyState,
      attack: this.enemyAttack,
      variant: this.enemyVariant,
      stateStart: this.enemyStateStart,
      until: this.enemyUntil,
      hitAt: this.enemyHitAt,
      result: this.enemyResult,
    };

    return {
      phase: this.phase,
      phaseTime: this.phase === 'playing' ? this.elapsed : this.phaseTime,
      elapsed: this.elapsed,
      remaining: Math.max(0, duration - this.elapsed),
      duration,
      outcome: this.outcome,
      lossReason: this.lossReason,
      score: { ...this.score },
      survivedMs: this.elapsed * 1000,
      player: {
        mode,
        blocking,
        shield,
        thrust,
      },
      enemy,
    };
  }
}
