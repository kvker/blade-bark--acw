import type { GameConfig } from '../config';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from './types';
import type {
  AttackEvent,
  AttackType,
  AttackVariant,
  EnemyResult,
  HitReason,
  EnemySnapshot,
  EnemyStateKind,
  EngineEvent,
  GameSnapshot,
  LossReason,
  Outcome,
  Phase,
  PlayerSnapshot,
  RoundResult,
  Score,
  SwordDirection,
  SwordplayWeapon,
  SwordplayDefenseSnapshot,
  SwordplayResultExtra,
  SwordplaySnapshot,
  SwordplayStrikeSnapshot,
} from './types';

interface DefenseAction {
  kind: 'parry' | 'block';
  weapon: SwordplayWeapon;
  direction: SwordDirection;
  startedAt: number;
  total: number;
  grade: 'perfect' | 'normal' | 'miss';
}

interface StrikeAction {
  kind: 'slash' | 'bash';
  startedAt: number;
  total: number;
}

/** 模拟固定步长：240Hz，与经典引擎一致。 */
const FIXED_DT = 1 / 240;
const EPS = 1e-9;

/** 化解/连斩动作表现时长（秒，纯表现，不影响判定）。 */
const DEFENSE_ANIM_SEC = 0.26;
const SLASH_ANIM_SEC = 0.24;
const BASH_ANIM_SEC = 0.3;

/**
 * 剑斗模式（SWORDPLAY）纯逻辑引擎，不依赖 DOM / three.js，可单元测试。
 *
 * 规则（阶段 1，单难度）：
 * - 敌人 5 种招式按武器分两类：剑招（竖劈 ↑、左斜劈 ↖、右斜劈 ↗，用短刀）与盾招（刺击 →、横扫 ↓，用盾）；
 *   随机出招时先 50/50 抽剑招 / 盾招（config.swordplay.bladeChance），再在类内等概率抽方向。
 *   化解方向（SWORD_ATTACK_DIRECTION，HUD 箭头指向它）+ 所需武器（SWORD_ATTACK_WEAPON）：
 *   玩家必须从正确一侧键区起手（左侧 = 短刀 / blade，右侧 = 盾 / shield）并朝该方向拖动
 *   （朝攻击来向滑，不做逆向）。以命中时刻 hitAt 为基准：
 *   - 精准窗口 [hitAt - perfectWindowMs, hitAt + graceMs] 内「武器 + 方向」都对 → 精准化解 → 敌人硬直 staggerMs；
 *   - 普通窗口 [hitAt - blockWindowMs, hitAt - perfectWindowMs) 内「武器 + 方向」都对 → 普通化解（挡下但不硬直）；
 *   - 太早 / 方向错 / 武器（起手键区）错 → 空挥，不化解；到 hitAt + graceMs 仍未化解 → 被击中掉 1 心（有短暂无敌 invulnMs）；
 * - 只有敌人处于硬直（staggered）时，点击左键（slash）/右键（bash）才会造成伤害：
 *   每次硬直只允许攻击 1 次、掉 strikeDamage 格血；命中后硬直立即结束（敌人短收招后恢复并进入下一招），
 *   同一次硬直内的后续点击无效；
 * - 敌人血量 enemyHp 归零获胜；玩家 maxHearts 颗心掉光失败；**不计时、至死方休**（无倒计时、无超时判负）；
 *   本阶段不支持激励复活。
 * - 敌人血量不随难度变化，而由所选「时长」档位决定（见 difficulty.ts 的 SWORDPLAY_HP_TIERS：30s→10 / 60s→20 / 120s→40 / 300s→100，
 *   由 applyRoundOptions 写入 config.swordplay.enemyHp）。
 * - 出招节奏（前摇 / 收招 / 收招间隔 / 硬直）与判定窗口（精准 / 普通 / grace）使用 config.swordplay 中已按难度缩放的数值。
 * - 时间线不再按 roundDurationMs 截断：startRound 可传入 extend 回调，招式池用尽时由它从上一招之后续接补招（不会打一半没招）。
 */
export class SwordplayEngine {
  readonly config: GameConfig;

  private phase: Phase = 'menu';
  private phaseTime = 0;
  private elapsed = 0;
  private accumulator = 0;

  private timeline: AttackEvent[] = [];
  private nextEventIndex = 0;
  /** 招式池用尽时续接新招的回调（可选；不传则打完池子即不再出招，测试用）。 */
  private timelineExtender: ((prev: readonly AttackEvent[]) => AttackEvent[]) | null = null;

  private outcome: Outcome | null = null;
  private lossReason: LossReason | null = null;

  private enemyState: EnemyStateKind = 'idle';
  private enemyStateStart = 0;
  private enemyUntil = 0;
  private enemyHitAt = 0;
  private enemyAttack: AttackType | null = null;
  private enemyVariant: AttackVariant = 'normal';
  private enemyResult: EnemyResult = 'none';

  private enemyHp: number;
  private hearts: number;

  private comboHits = 0;
  /** 精准化解时记下的「当前招 endAt → 下一招 startAt」原始间隔（秒）；硬直提前结束时按它把下一招提前。 */
  private staggerGapSec = 0;
  private invulnUntil = 0;
  private swipeCooldownUntil = 0;

  private defenseAction: DefenseAction | null = null;
  private strikeAction: StrikeAction | null = null;

  private swipeQueued: { direction: SwordDirection; weapon: SwordplayWeapon } | null = null;
  private attackQueued: 'slash' | 'bash' | null = null;

  private parries = 0;
  private blocks = 0;
  private strikes = 0;
  private damageDealt = 0;

  private events: EngineEvent[] = [];

  constructor(config: GameConfig) {
    this.config = config;
    this.enemyHp = config.swordplay.enemyHp;
    this.hearts = config.swordplay.maxHearts;
  }

  // ---------------------------------------------------------------- 控制接口

  startRound(timeline: AttackEvent[], extend?: (prev: readonly AttackEvent[]) => AttackEvent[]): void {
    this.timeline = timeline.map((ev) => ({ ...ev }));
    this.nextEventIndex = 0;
    this.timelineExtender = extend ?? null;
    this.phase = 'countdown';
    this.phaseTime = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.outcome = null;
    this.lossReason = null;
    this.enemyHp = this.config.swordplay.enemyHp;
    this.hearts = this.config.swordplay.maxHearts;
    this.comboHits = 0;
    this.staggerGapSec = 0;
    this.invulnUntil = 0;
    this.swipeCooldownUntil = 0;
    this.defenseAction = null;
    this.strikeAction = null;
    this.swipeQueued = null;
    this.attackQueued = null;
    this.parries = 0;
    this.blocks = 0;
    this.strikes = 0;
    this.damageDealt = 0;
    this.resetEnemy(0);
    this.events = [];
  }

  /** 本阶段剑斗模式不提供激励复活。 */
  reviveFromDefeat(): boolean {
    return false;
  }

  resetToMenu(): void {
    this.phase = 'menu';
    this.phaseTime = 0;
    this.elapsed = 0;
    this.accumulator = 0;
    this.timeline = [];
    this.nextEventIndex = 0;
    this.timelineExtender = null;
    this.outcome = null;
    this.lossReason = null;
    this.enemyHp = this.config.swordplay.enemyHp;
    this.hearts = this.config.swordplay.maxHearts;
    this.comboHits = 0;
    this.staggerGapSec = 0;
    this.invulnUntil = 0;
    this.swipeCooldownUntil = 0;
    this.defenseAction = null;
    this.strikeAction = null;
    this.swipeQueued = null;
    this.attackQueued = null;
    this.parries = 0;
    this.blocks = 0;
    this.strikes = 0;
    this.damageDealt = 0;
    this.resetEnemy(0);
    this.events = [];
  }

  /**
   * 从指定一侧键区朝指定方向拖动化解。
   * weapon：起手键区（左侧 = blade 短刀，右侧 = shield 盾牌）；weapon 或方向与招式不符都算空挥（拦截失败）。
   */
  swipe(direction: SwordDirection, weapon: SwordplayWeapon): void {
    if (this.phase !== 'playing') return;
    this.swipeQueued = { direction, weapon };
  }

  /** 点按左键：硬直期间 = 短刀连斩。 */
  pressThrust(): void {
    if (this.phase !== 'playing') return;
    this.attackQueued = 'slash';
  }

  /** 点按右键：硬直期间 = 盾击。 */
  pressShield(): void {
    if (this.phase !== 'playing') return;
    this.attackQueued = 'bash';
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
    const sp = this.config.swordplay;

    // 1. 先处理玩家输入（滑动化解优先，其次硬直连斩）
    if (this.swipeQueued !== null) {
      const { direction: dir, weapon } = this.swipeQueued;
      this.swipeQueued = null;
      this.applySwipe(dir, weapon);
      if (this.phase !== 'playing') return;
    }
    if (this.attackQueued !== null) {
      const kind = this.attackQueued;
      this.attackQueued = null;
      this.applyAttack(kind);
      if (this.phase !== 'playing') return;
    }

    // 2. 敌人收招 / 硬直结束 → 待机
    if ((this.enemyState === 'recover' || this.enemyState === 'staggered') && this.elapsed + EPS >= this.enemyUntil) {
      const wasStaggered = this.enemyState === 'staggered';
      this.enemyState = 'idle';
      this.enemyStateStart = this.enemyUntil;
      this.enemyHitAt = this.enemyUntil;
      this.enemyAttack = null;
      this.enemyVariant = 'normal';
      this.enemyResult = 'none';
      this.comboHits = 0;
      if (wasStaggered) this.events.push({ type: 'enemy_stagger_end' });
    }

    // 3. 到点触发下一招（招式池用尽时先续接补招：至死方休，100 血档也不能打一半没招）
    if (this.nextEventIndex >= this.timeline.length && this.timelineExtender !== null) {
      const more = this.timelineExtender(this.timeline);
      if (more.length > 0) {
        this.timeline.push(...more);
      } else {
        this.timelineExtender = null;
      }
    }
    if (this.enemyState === 'idle' && this.nextEventIndex < this.timeline.length) {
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
          direction: SWORD_ATTACK_DIRECTION[next.type],
          weapon: SWORD_ATTACK_WEAPON[next.type],
        });
      }
    }

    // 4. 命中帧（含宽限 graceMs）：未化解则玩家掉 1 心
    if (this.enemyState === 'windup' && this.enemyAttack !== null && this.elapsed + EPS >= this.enemyHitAt + sp.graceMs / 1000) {
      const type = this.enemyAttack;
      this.events.push({ type: 'enemy_strike', attack: type, blocked: false });
      this.hearts = Math.max(0, this.hearts - 1);
      const reason: HitReason = type === 'thrust' ? 'impaled' : 'sliced';
      this.invulnUntil = this.elapsed + sp.invulnMs / 1000;
      this.enemyState = 'recover';
      this.enemyStateStart = this.elapsed;
      this.enemyUntil = this.elapsed + sp.postHitRecoveryMs / 1000;
      this.enemyResult = 'hit';
      this.events.push({ type: 'sword_damage', hearts: this.hearts, attack: type, reason });
      if (this.hearts <= 0) {
        this.finishRound('defeat', reason);
        return;
      }
      this.scheduleNextAfter(this.enemyUntil);
    }

    // 5. 推进时间并清理已结束的动作表现
    this.elapsed += dt;
    if (this.defenseAction && this.elapsed + EPS >= this.defenseAction.startedAt + this.defenseAction.total) {
      this.defenseAction = null;
    }
    if (this.strikeAction && this.elapsed + EPS >= this.strikeAction.startedAt + this.strikeAction.total) {
      this.strikeAction = null;
    }
  }

  private applySwipe(dir: SwordDirection, weapon: SwordplayWeapon): void {
    const sp = this.config.swordplay;
    if (this.elapsed + EPS < this.swipeCooldownUntil) return;
    this.swipeCooldownUntil = this.elapsed + sp.swipeCooldownMs / 1000;

    // 动作表现按玩家起手的武器（左 = 短刀拼刀，右 = 盾格挡），是否算化解由下方「武器 + 方向」共同决定。
    const kind: 'parry' | 'block' = weapon === 'shield' ? 'block' : 'parry';
    const action: DefenseAction = {
      kind,
      weapon,
      direction: dir,
      startedAt: this.elapsed,
      total: DEFENSE_ANIM_SEC,
      grade: 'miss',
    };
    this.defenseAction = action;

    if (this.enemyState !== 'windup' || this.enemyAttack === null) return;

    const type = this.enemyAttack;
    const requiredDir = SWORD_ATTACK_DIRECTION[type];
    const requiredWeapon = SWORD_ATTACK_WEAPON[type];
    const timeToHit = this.enemyHitAt - this.elapsed;

    // 用错手（起手键区 / 武器不对）或方向不对都算拦截失败：空挥，不化解
    if (weapon !== requiredWeapon) {
      this.events.push({ type: 'sword_swipe_whiff', direction: dir, weapon, wrong: true, reason: 'weapon' });
      return;
    }
    if (dir !== requiredDir) {
      this.events.push({ type: 'sword_swipe_whiff', direction: dir, weapon, wrong: true, reason: 'direction' });
      return;
    }
    if (timeToHit <= sp.perfectWindowMs / 1000 + EPS && timeToHit >= -sp.graceMs / 1000 - EPS) {
      action.grade = 'perfect';
      this.resolvePerfect(type, requiredDir, requiredWeapon);
      return;
    }
    if (timeToHit > sp.perfectWindowMs / 1000 && timeToHit <= sp.blockWindowMs / 1000 + EPS) {
      action.grade = 'normal';
      this.resolveNormal(type, requiredDir, requiredWeapon);
      return;
    }
    // 太早（还没进普通窗口）→ 空挥，不化解
    this.events.push({ type: 'sword_swipe_whiff', direction: dir, weapon, wrong: false, reason: 'early' });
  }

  private resolvePerfect(type: AttackType, direction: SwordDirection, weapon: SwordplayWeapon): void {
    const sp = this.config.swordplay;
    this.parries += 1;
    this.enemyState = 'staggered';
    this.enemyStateStart = this.elapsed;
    this.enemyUntil = this.elapsed + sp.staggerMs / 1000;
    this.enemyResult = 'countered';
    this.comboHits = 0;
    this.strikeAction = null;
    // 记下这一刀与下一招之间的原始间隔（顺延前），硬直内若提前攻击结束硬直要按它把下一招提前
    const nextUp = this.timeline[this.nextEventIndex];
    const active = this.timeline[this.nextEventIndex - 1];
    this.staggerGapSec = nextUp
      ? active
        ? Math.max(0, nextUp.startAt - active.endAt)
        : sp.gapMinMs / 1000
      : 0;
    this.events.push({ type: 'sword_parry', grade: 'perfect', attack: type, direction, weapon });
    this.events.push({ type: 'enemy_staggered', durationMs: sp.staggerMs });
    this.scheduleNextAfter(this.enemyUntil);
  }

  private resolveNormal(type: AttackType, direction: SwordDirection, weapon: SwordplayWeapon): void {
    const sp = this.config.swordplay;
    this.blocks += 1;
    this.enemyState = 'recover';
    this.enemyStateStart = this.elapsed;
    this.enemyUntil = this.elapsed + sp.postBlockRecoveryMs / 1000;
    this.enemyResult = 'blocked';
    this.events.push({ type: 'sword_parry', grade: 'normal', attack: type, direction, weapon });
    this.scheduleNextAfter(this.enemyUntil);
  }

  private applyAttack(kind: 'slash' | 'bash'): void {
    const sp = this.config.swordplay;
    // 每次硬直只允许攻击 1 次：只在 staggered 状态下第一次点击生效，命中后硬直立即结束
    if (this.enemyState !== 'staggered') return;

    const damage = Math.max(0, sp.strikeDamage);
    this.comboHits = 1;
    this.strikes += 1;
    this.damageDealt += damage;
    this.enemyHp = Math.max(0, this.enemyHp - damage);
    this.strikeAction = {
      kind,
      startedAt: this.elapsed,
      total: kind === 'slash' ? SLASH_ANIM_SEC : BASH_ANIM_SEC,
    };
    this.events.push({ type: 'sword_combo_hit', hits: 1, kind, enemyHp: this.enemyHp, damage });
    if (this.enemyHp <= 0) {
      this.finishRound('victory', null);
      return;
    }
    // 硬直立即结束：敌人短收招（postBlockRecoveryMs）后恢复，下一招按「硬直结束 + 原间隔」提前；
    // 同一次硬直里后续点击因状态已不是 staggered 而无效。
    this.enemyState = 'recover';
    this.enemyStateStart = this.elapsed;
    this.enemyUntil = this.elapsed + sp.postBlockRecoveryMs / 1000;
    this.enemyResult = 'countered';
    // 被打断的招式不再延续：清掉 attack/variant，表现层据此渲染「敌人受击后仰」而不是出招收势
    this.enemyAttack = null;
    this.enemyVariant = 'normal';
    this.comboHits = 0;
    this.events.push({ type: 'enemy_stagger_end' });
    this.scheduleNextAfter(this.enemyUntil, this.staggerGapSec);
  }

  /**
   * 当前招式被化解/打断后，把后续时间线的起手时刻调整到：
   * 下一招起手 = 敌人恢复空闲时刻 enemyFreeAt + 间隔（默认取当前时间线上「下一招 startAt − 当前招 endAt」的原始间隔，
   * 硬直提前结束时由 explicitGap 传入化解时记下的原始间隔），后续招式保持彼此间隔整体平移。
   */
  private scheduleNextAfter(enemyFreeAt: number, explicitGap?: number): void {
    const nextUp = this.timeline[this.nextEventIndex];
    if (!nextUp) return;
    const active = this.timeline[this.nextEventIndex - 1];
    const gap = explicitGap ?? (active ? Math.max(0, nextUp.startAt - active.endAt) : this.config.swordplay.gapMinMs / 1000);
    const desired = enemyFreeAt + gap;
    const delta = desired - nextUp.startAt;
    if (delta > EPS || delta < -EPS) {
      for (let i = this.nextEventIndex; i < this.timeline.length; i++) {
        const ev = this.timeline[i];
        this.timeline[i] = {
          ...ev,
          startAt: ev.startAt + delta,
          hitAt: ev.hitAt + delta,
          endAt: ev.endAt + delta,
        };
      }
    }
  }

  private finishRound(outcome: Outcome, reason: HitReason | null): void {
    this.phase = 'result';
    this.phaseTime = 0;
    this.outcome = outcome;
    this.lossReason = reason;
    this.accumulator = 0;
    this.swipeQueued = null;
    this.attackQueued = null;
    this.defenseAction = null;
    this.strikeAction = null;
    if (outcome === 'defeat') {
      const hitReason: HitReason = reason ?? 'impaled';
      this.events.push({ type: 'player_hit', reason: hitReason });
      this.events.push({ type: 'defeat', reason: hitReason });
    } else {
      this.events.push({ type: 'victory' });
    }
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

  // ---------------------------------------------------------------- 只读快照

  getResult(): RoundResult | null {
    if (this.phase !== 'result' || this.outcome === null) return null;
    const extra: SwordplayResultExtra = {
      enemyHp: this.enemyHp,
      enemyMaxHp: this.config.swordplay.enemyHp,
      hearts: this.hearts,
      maxHearts: this.config.swordplay.maxHearts,
      parries: this.parries,
      blocks: this.blocks,
      strikes: this.strikes,
      damageDealt: this.damageDealt,
    };
    return {
      outcome: this.outcome,
      lossReason: this.lossReason,
      survivedMs: this.elapsed * 1000,
      score: { blocks: this.parries, counters: this.strikes },
      swordplay: extra,
    };
  }

  getTimeline(): readonly AttackEvent[] {
    return this.timeline;
  }

  getSnapshot(): GameSnapshot {
    const sp = this.config.swordplay;
    const playing = this.phase === 'playing';

    let mode: PlayerSnapshot['mode'] = 'idle';
    let blocking = false;
    let shield: PlayerSnapshot['shield'] = null;
    let thrust: PlayerSnapshot['thrust'] = null;
    let defense: SwordplayDefenseSnapshot | null = null;
    let strike: SwordplayStrikeSnapshot | null = null;

    if (playing && this.strikeAction) {
      const st = this.strikeAction;
      const elapsed = Math.max(0, this.elapsed - st.startedAt);
      if (st.kind === 'slash') {
        mode = 'thrust';
        thrust = {
          elapsed,
          startup: 0.02,
          activeEnd: 0.16,
          total: st.total,
          active: elapsed >= 0.02 && elapsed < 0.16,
          resolved: true,
        };
        strike = { elapsed, total: st.total, kind: 'slash' };
      } else {
        mode = 'shield';
        blocking = true;
        shield = {
          elapsed,
          startup: 0.02,
          activeEnd: st.total,
          total: st.total,
          active: true,
        };
        strike = { elapsed, total: st.total, kind: 'bash' };
      }
    } else if (playing && this.defenseAction) {
      const da = this.defenseAction;
      const elapsed = Math.max(0, this.elapsed - da.startedAt);
      defense = {
        kind: da.kind,
        weapon: da.weapon,
        direction: da.direction,
        elapsed,
        total: da.total,
        grade: da.grade,
      };
      if (da.kind === 'block') {
        mode = 'shield';
        blocking = true;
        shield = {
          elapsed,
          startup: 0.02,
          activeEnd: da.total,
          total: da.total,
          active: true,
        };
      }
    }

    const staggerRemaining = playing && this.enemyState === 'staggered' ? Math.max(0, this.enemyUntil - this.elapsed) : 0;

    const swordplay: SwordplaySnapshot = {
      enemyHp: this.enemyHp,
      enemyMaxHp: sp.enemyHp,
      hearts: this.hearts,
      maxHearts: sp.maxHearts,
      comboHits: this.enemyState === 'staggered' ? this.comboHits : 0,
      comboMax: 1,
      staggerRemaining,
      staggerTotal: sp.staggerMs / 1000,
      defense,
      strike,
      parries: this.parries,
      blocks: this.blocks,
      strikes: this.strikes,
      damageDealt: this.damageDealt,
    };

    const enemy: EnemySnapshot = {
      state: this.enemyState,
      attack: this.enemyAttack,
      variant: this.enemyVariant,
      stateStart: this.enemyStateStart,
      until: this.enemyUntil,
      hitAt: this.enemyHitAt,
      result: this.enemyResult,
    };

    const score: Score = { blocks: this.parries, counters: this.strikes };

    // 剑斗不计时：没有倒计时（duration / remaining 恒为 0），elapsed 仅作已用时间统计
    return {
      phase: this.phase,
      phaseTime: playing ? this.elapsed : this.phaseTime,
      elapsed: this.elapsed,
      remaining: 0,
      duration: 0,
      outcome: this.outcome,
      lossReason: this.lossReason,
      score,
      survivedMs: this.elapsed * 1000,
      player: {
        mode,
        blocking,
        shield,
        thrust,
      },
      enemy,
      swordplay,
    };
  }
}
