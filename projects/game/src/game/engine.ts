import type { GameConfig } from '../config';
import type {
  AttackEvent,
  AttackType,
  EnemyResult,
  EnemySnapshot,
  EnemyStateKind,
  EngineEvent,
  GameSnapshot,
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
  /** 判定窗是否已经结算过（抢攻判定只在出刀瞬间做一次）。 */
  resolved: boolean;
}

/** 模拟固定步长：240Hz，足够让判定时间误差小于 4.2ms */
const FIXED_DT = 1 / 240;
const EPS = 1e-9;

/**
 * 纯逻辑拼刀引擎，不依赖 DOM / three.js，可单元测试。
 *
 * 判定规则（一刀即败）：
 * - 敌人刺击：命中帧时我在举盾 → 格挡成功；否则被刺中落败。
 * - 敌人竖劈：我的出刀判定窗在竖劈前摇结束前开始 → 抢攻成功，打断敌人；
 *   否则竖劈命中，举盾则破防，没举盾则被劈中，均落败。
 * - 刺击有前摇、判定窗和后摇；后摇期间无法举盾或再次刺击，乱按会挨打。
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

  private shieldHeldInput = false;
  private thrustQueued = false;
  private playerThrust: PlayerThrustInternal | null = null;

  private enemyState: EnemyStateKind = 'idle';
  private enemyStateStart = 0;
  private enemyUntil = 0;
  private enemyHitAt = 0;
  private enemyAttack: AttackType | null = null;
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
    this.shieldHeldInput = false;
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
    this.shieldHeldInput = false;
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
    this.shieldHeldInput = false;
    this.thrustQueued = false;
    this.playerThrust = null;
    this.resetEnemy(0);
    this.events = [];
  }

  /** 按下 / 松开盾挡按钮（按住举盾，松开落下）。 */
  setShieldHeld(held: boolean): void {
    this.shieldHeldInput = held && this.phase === 'playing';
  }

  /** 点按刺击按钮。后摇期间的连点会被忽略，不缓存。 */
  pressThrust(): void {
    if (this.phase !== 'playing') return;
    if (this.playerThrust !== null) return;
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
    // 1. 应用本 tick 之前排队的刺击输入
    if (this.thrustQueued) {
      this.thrustQueued = false;
      if (this.playerThrust === null && this.phase === 'playing') {
        const p = this.config.player;
        this.playerThrust = {
          elapsed: 0,
          startup: p.thrustStartupMs / 1000,
          activeEnd: (p.thrustStartupMs + p.thrustActiveMs) / 1000,
          total: (p.thrustStartupMs + p.thrustActiveMs + p.thrustRecoveryMs) / 1000,
          resolved: false,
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
        this.enemyResult = 'none';
        this.events.push({
          type: 'enemy_windup',
          attack: next.type,
          hitIn: Math.max(0, next.hitAt - this.elapsed),
        });
      }
    }

    // 4. 到达命中帧，结算敌人攻击（如果玩家出刀判定窗还没开始，则来不及抢攻）
    if (this.enemyState === 'windup' && this.elapsed + EPS >= this.enemyHitAt) {
      const active = this.timeline[this.nextEventIndex - 1];
      const type = this.enemyAttack as AttackType;
      const blocking = this.isBlocking();

      this.events.push({ type: 'enemy_strike', attack: type, blocked: type === 'thrust' && blocking });

      if (type === 'thrust' && blocking) {
        this.score.blocks += 1;
        this.enemyState = 'recover';
        this.enemyStateStart = active.hitAt;
        this.enemyUntil = active.endAt;
        this.enemyResult = 'blocked';
        this.events.push({ type: 'block_success', attack: 'thrust' });
      } else {
        const reason: LossReason =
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
      const prev = th.elapsed;
      th.elapsed += dt;

      if (!th.resolved && th.elapsed + EPS >= th.startup) {
        th.resolved = true;
        let countered = false;
        if (this.enemyState === 'windup' && this.enemyAttack === 'chop') {
          countered = true;
          const active = this.timeline[this.nextEventIndex - 1];
          const crossTime = this.elapsed + Math.max(0, th.startup - prev);
          this.score.counters += 1;
          this.enemyState = 'staggered';
          this.enemyStateStart = crossTime;
          this.enemyUntil = active.hitAt + this.config.enemy.counterStaggerMs / 1000;
          this.enemyResult = 'countered';
          this.events.push({ type: 'player_thrust_swing', counter: true });
          this.events.push({ type: 'counter_success', attack: 'chop' });
        }
        if (!countered) {
          this.events.push({ type: 'player_thrust_swing', counter: false });
        }
      }

      if (th.elapsed + EPS >= th.total) {
        this.playerThrust = null;
      }
    }

    // 6. 推进时间并检查存活获胜
    this.elapsed += dt;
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
    this.shieldHeldInput = false;
    this.thrustQueued = false;
    this.playerThrust = null;

    if (outcome === 'defeat' && reason !== null) {
      this.events.push({ type: 'player_hit', reason });
      this.events.push({ type: 'defeat', reason });
    } else {
      this.events.push({ type: 'victory' });
    }
  }

  private resetPlayer(): void {
    this.playerThrust = null;
    this.thrustQueued = false;
    this.shieldHeldInput = false;
  }

  private resetEnemy(at: number): void {
    this.enemyState = 'idle';
    this.enemyStateStart = at;
    this.enemyUntil = at;
    this.enemyHitAt = at;
    this.enemyAttack = null;
    this.enemyResult = 'none';
  }

  private isBlocking(): boolean {
    return this.shieldHeldInput && this.playerThrust === null && this.phase === 'playing';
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
      } else if (this.shieldHeldInput) {
        mode = 'shield';
        blocking = true;
      }
    }

    const enemy: EnemySnapshot = {
      state: this.enemyState,
      attack: this.enemyAttack,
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
        shieldHeld: this.phase === 'playing' && this.shieldHeldInput,
        thrust,
      },
      enemy,
    };
  }
}
