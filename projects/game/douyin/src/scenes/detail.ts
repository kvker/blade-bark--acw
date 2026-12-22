/**
 * 详情页场景：完整拼刀玩法（三模式 CLASSIC / FRENZY / SWORDPLAY + 四档难度 + 时长/BOSS 血量档 +
 * 对局 / 结算 / 重试 / 暂停继续 / 剑斗方向化解），复用根项目 src/game 纯逻辑与本地 Three.js 场景。
 */
import * as THREE from 'three';
import type { AttackEvent, EngineEvent, GameSnapshot, HitReason, Phase, SwordDirection, SwordplayWeapon } from '../../../src/game/types';
import {
  DIFFICULTY_ORDER,
  DURATION_OPTIONS,
  GAME_MODES,
  isDifficultyId,
  isDurationOption,
  isGameMode,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from '../../../src/game/difficulty';
import { createRng, randomSeed } from '../../../src/game/rng';
import { extendSwordplayTimeline, generateFrenzyTimeline, generateSwordplayTimeline, generateTimeline } from '../../../src/game/timeline';
import { DEFAULT_CONFIG } from '../../../src/config';
import { DESIGN_H, DESIGN_W, vibrateShort } from '../platform/dy';
import type { ResultView } from '../ui/draw';
import type { Runtime, Scene } from '../runtime';
import { hitCircle, hitUiRect } from '../ui/draw';
import { LAYOUT } from '../render/layout';
import type { UiState } from '../ui/draw';
import { t } from '../ui/zh';
import { LOCKED_MODE } from '../variant';

const CALLOUT_TEXT: Record<HitReason, string> = {
  impaled: t('calloutImpaled'),
  shield_broken: t('calloutShieldBroken'),
  sliced: t('calloutSliced'),
};

/** 剑斗滑动手势的最小位移（720×1560 设计坐标，约屏宽 7.5%） */
const SWIPE_MIN_DESIGN = 54;

/** 屏幕坐标位移 → 8 方向（屏幕 y 向下），与主项目 classifySwipe 一致。 */
function classifySwipe(dx: number, dy: number): SwordDirection {
  const angle = Math.atan2(dy, dx); // 0 = 右, +90° = 下
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return (['right', 'downRight', 'down', 'downLeft', 'left', 'upLeft', 'up', 'upRight'] as const)[index] as SwordDirection;
}

export function createScene(ctx: Runtime): Scene {
  let lastPhase: Phase = 'menu';
  let lastCountdownNumber = 0;
  let countdownGoTimer = 0;
  let lastTimerInt = 0;
  let shownBlocks = 0;
  let shownCounters = 0;
  let hintTimer = 0;
  let hitStop = 0;
  let resultShown = false;
  let resultTimer = 0;
  let defeatStingTimer = 0;
  let result: ResultView | null = null;
  let resultVisible = false;
  let resultAge = 0;
  let countdownNumber = 3;
  let countdownAge = 0;
  let countdownGo = false;
  let goAge = 0;

  // 暂停 / 继续倒计时（冻结引擎与计时）
  let paused = false;
  let resumeCountdown = 0;
  let resumeCountdownShown = 0;
  let resumeCountdownNumber = 3;
  let resumeCountdownAge = 0;

  const strikePointers = new Set<number>();
  const blockPointers = new Set<number>();
  let strikePressed = false;
  let blockPressed = false;
  let swipePointer: { id: number; x: number; y: number; weapon: SwordplayWeapon; fired: boolean } | null = null;

  function isSwordplay(): boolean {
    return ctx.mode === 'swordplay';
  }

  function releaseInputs(): void {
    strikePointers.clear();
    blockPointers.clear();
    strikePressed = false;
    blockPressed = false;
    swipePointer = null;
  }

  function startRound(customTimeline?: AttackEvent[]): void {
    ctx.audio.unlock();
    ctx.audio.click();
    releaseInputs();
    ctx.feedback.clear();
    resultVisible = false;
    resultShown = false;
    result = null;
    resultTimer = 0;
    resultAge = 0;
    defeatStingTimer = 0;
    hitStop = 0;
    lastCountdownNumber = 0;
    countdownNumber = 3;
    countdownAge = 0;
    countdownGo = false;
    goAge = 0;
    countdownGoTimer = 0;
    hintTimer = 0;
    shownBlocks = 0;
    shownCounters = 0;
    paused = false;
    resumeCountdown = 0;
    resumeCountdownShown = 0;
    ctx.audio.setPaused(false);
    lastTimerInt = Math.ceil(ctx.config.roundDurationMs / 1000);

    const seed = randomSeed();
    const rng = createRng(seed);
    const mode: GameMode = ctx.mode;
    const timeline =
      customTimeline ??
      (mode === 'swordplay'
        ? generateSwordplayTimeline(ctx.config, rng)
        : mode === 'frenzy'
          ? generateFrenzyTimeline(ctx.config, rng)
          : generateTimeline(ctx.config, rng));
    ctx.renderer.resetRound();
    if (mode === 'swordplay') {
      if (customTimeline === undefined) {
        // 剑斗不计时、至死方休：招式池用尽时按同一 RNG 续接补招（100 血档也不会打一半没招）
        ctx.swordEngine.startRound(timeline, (prev) => extendSwordplayTimeline(ctx.config, rng, prev, 50));
      } else {
        ctx.swordEngine.startRound(timeline);
      }
    } else {
      ctx.classicEngine.startRound(timeline);
    }
    lastPhase = 'countdown';
  }

  function goHome(): void {
    ctx.audio.unlock();
    ctx.audio.click();
    releaseInputs();
    ctx.feedback.clear();
    paused = false;
    resumeCountdown = 0;
    resumeCountdownShown = 0;
    ctx.audio.setPaused(false);
    ctx.classicEngine.resetToMenu();
    ctx.swordEngine.resetToMenu();
    ctx.renderer.resetRound();
    resultVisible = false;
    resultShown = false;
    result = null;
    resultTimer = 0;
    countdownGo = false;
    goAge = 0;
    countdownGoTimer = 0;
    hintTimer = 0;
    lastPhase = 'menu';
  }

  function selectMode(mode: GameMode): void {
    if (LOCKED_MODE) return; // 单模式版锁定模式
    if (!isGameMode(mode) || ctx.mode === mode) return;
    ctx.setMode(mode);
    ctx.archive.setPrefs(ctx.difficulty, ctx.durationSec, ctx.mode);
    ctx.audio.unlock();
    ctx.audio.click();
  }

  function selectDifficulty(id: DifficultyId): void {
    if (!isDifficultyId(id) || ctx.difficulty === id) return;
    ctx.difficulty = id;
    ctx.applyRuntimeConfig();
    ctx.archive.setPrefs(ctx.difficulty, ctx.durationSec, ctx.mode);
    ctx.audio.unlock();
    ctx.audio.click();
  }

  function selectDuration(sec: DurationSec): void {
    if (!isDurationOption(sec) || ctx.durationSec === sec) return;
    ctx.durationSec = sec;
    ctx.applyRuntimeConfig();
    ctx.archive.setPrefs(ctx.difficulty, ctx.durationSec, ctx.mode);
    ctx.audio.unlock();
    ctx.audio.click();
  }

  // ---------------- 暂停 / 继续 ----------------

  function pauseGame(): void {
    if (paused) return;
    const phase = ctx.engine.getSnapshot().phase;
    if (phase !== 'playing' && phase !== 'countdown') return;
    paused = true;
    resumeCountdown = 0;
    resumeCountdownShown = 0;
    releaseInputs();
    ctx.audio.setPaused(true);
  }

  function dismissPause(): void {
    paused = false;
    resumeCountdown = 0;
    resumeCountdownShown = 0;
    releaseInputs();
    ctx.audio.setPaused(false);
    ctx.audio.unlock();
  }

  function resumeGame(): void {
    if (!paused) return;
    dismissPause();
    const phase = ctx.engine.getSnapshot().phase;
    if (phase === 'playing' || phase === 'countdown') {
      // 继续时给 3-2-1 短暂准备倒计时（与开局同一个 countdownMs），期间对局 / 计时 / 出招 / 输入全部冻结
      resumeCountdown = ctx.config.countdownMs / 1000;
      resumeCountdownShown = 0;
      resumeCountdownAge = 0;
      resumeCountdownNumber = 3;
    }
  }

  function restartFromPause(): void {
    dismissPause();
    startRound();
  }

  function backToMenuFromPause(): void {
    dismissPause();
    goHome();
  }

  // ---------------- 反馈 ----------------

  function spawnCallout(kind: 'block' | 'counter' | 'perfect' | 'slash' | 'hit', text: string, world: [number, number, number] | null): void {
    let x = DESIGN_W * 0.5;
    let y = DESIGN_H * 0.44;
    if (world) {
      const p = ctx.renderer.project(new THREE.Vector3(world[0], world[1], world[2]));
      x = (p.x / 100) * DESIGN_W;
      y = (p.y / 100) * DESIGN_H;
    }
    ctx.feedback.spawnCallout(kind, text, x, y);
  }

  // ---------------- 事件处理 ----------------

  function handleEvents(events: EngineEvent[]): void {
    const snapshot = ctx.engine.getSnapshot();
    for (const ev of events) {
      ctx.renderer.handleEvent(ev, snapshot);
      switch (ev.type) {
        case 'round_start':
          ctx.audio.start();
          break;
        case 'enemy_windup': {
          // 蓄力音档位按实际前摇相对基准缩放（经典/狂暴 = 难度 × 提速 × 快慢刀；剑斗按主项目口径）
          const baseWindupMs = isSwordplay()
            ? ctx.config.swordplay.windupMs
            : ev.attack === 'thrust'
              ? DEFAULT_CONFIG.enemy.thrustWindupMs
              : DEFAULT_CONFIG.enemy.chopWindupMs;
          ctx.audio.enemyWindup(ev.attack, ev.hitIn / (baseWindupMs / 1000));
          break;
        }
        case 'enemy_strike':
          if (!ev.blocked) ctx.audio.enemyStrike(ev.attack);
          break;
        case 'player_thrust_start':
          ctx.audio.playerThrust();
          break;
        case 'player_thrust_swing':
          if (ev.counter) hitStop = Math.max(hitStop, 0.05);
          else ctx.audio.whiff();
          break;
        case 'block_success':
          hitStop = Math.max(hitStop, 0.046);
          ctx.audio.block();
          ctx.feedback.flash('cyan');
          spawnCallout('block', t('calloutBlock'), [0.22, 1.48, LAYOUT.clashZ - 0.25]);
          vibrateShort();
          hintTimer = 999;
          break;
        case 'counter_success':
          hitStop = Math.max(hitStop, 0.058);
          ctx.audio.counter();
          ctx.feedback.flash('gold');
          spawnCallout('counter', t('calloutCounter'), [0, 1.62, LAYOUT.enemyZ + 0.3]);
          vibrateShort();
          hintTimer = 999;
          break;
        case 'sword_parry':
          if (ev.grade === 'perfect') {
            hitStop = Math.max(hitStop, 0.07);
            ctx.audio.counter();
            ctx.feedback.flash('gold');
            spawnCallout('perfect', t('calloutPerfect'), [0, 1.55, LAYOUT.clashZ - 0.25]);
          } else {
            hitStop = Math.max(hitStop, 0.04);
            ctx.audio.block();
            ctx.feedback.flash('cyan');
            spawnCallout('block', t('calloutBlock'), [0.22, 1.48, LAYOUT.clashZ - 0.25]);
          }
          vibrateShort();
          break;
        case 'sword_swipe_whiff':
          if (ev.wrong) ctx.audio.whiff();
          break;
        case 'enemy_staggered':
          // 硬直开启提示音由 sword_parry(perfect) 的 counter 音效承担
          break;
        case 'enemy_stagger_end':
          break;
        case 'sword_combo_hit':
          hitStop = Math.max(hitStop, ev.kind === 'bash' ? 0.05 : 0.034);
          ctx.audio.playerThrust();
          ctx.feedback.flash('gold');
          spawnCallout('slash', `+${ev.damage}`, [0, 1.25, LAYOUT.enemyZ + 0.35]);
          vibrateShort();
          break;
        case 'sword_damage':
          ctx.audio.hit(ev.reason);
          ctx.feedback.flash('red');
          ctx.feedback.damage();
          spawnCallout('hit', t('calloutHit'), [0, 1.25, LAYOUT.playerZ - 0.15]);
          vibrateShort();
          break;
        case 'player_hit':
          ctx.audio.hit(ev.reason);
          ctx.feedback.flash('red');
          ctx.feedback.damage();
          spawnCallout('hit', CALLOUT_TEXT[ev.reason] ?? t('calloutHit'), [0, 1.25, LAYOUT.playerZ - 0.15]);
          vibrateShort();
          break;
        case 'defeat':
          defeatStingTimer = 0.14;
          break;
        case 'victory':
          ctx.audio.victory();
          break;
        default:
          break;
      }
    }
  }

  // ---------------- 结算 ----------------

  function showResult(): void {
    const r = ctx.engine.getResult();
    if (!r) return;
    resultShown = true;
    resultVisible = true;
    resultAge = 0;
    const victory = r.outcome === 'victory';
    const mode = ctx.mode;
    const diff = ctx.difficulty;
    const dur = ctx.durationSec;
    const score = r.score.blocks + r.score.counters;
    const rec = {
      blocks: r.score.blocks,
      counters: r.score.counters,
      survivedMs: r.survivedMs,
      victory,
      score,
    };
    const better = ctx.archive.isBetterFor(diff, dur, mode, { score, survivedMs: r.survivedMs });
    const prev = ctx.archive.getBestFor(diff, dur, mode);
    if (better) ctx.archive.saveBestFor(diff, dur, mode, rec);
    const best = better ? rec : (prev as typeof rec);
    result = {
      victory,
      outcome: r.outcome,
      lossReason: r.lossReason,
      blocks: r.score.blocks,
      counters: r.score.counters,
      survivedMs: r.survivedMs,
      best,
      improved: better,
      difficulty: diff,
      durationSec: dur,
      mode,
      swordplay:
        mode === 'swordplay' && r.swordplay
          ? {
              enemyHp: r.swordplay.enemyHp,
              enemyMaxHp: r.swordplay.enemyMaxHp,
              hearts: r.swordplay.hearts,
              maxHearts: r.swordplay.maxHearts,
              parries: r.swordplay.parries,
              blocks: r.swordplay.blocks,
              strikes: r.swordplay.strikes,
              damageDealt: r.swordplay.damageDealt,
            }
          : null,
      age: 0,
    };
    releaseInputs();
    ctx.audio.resultReveal(victory);
  }

  // ---------------- 每帧 UI 状态 ----------------

  function updateUi(dt: number, snapshot: GameSnapshot): void {
    const phase = snapshot.phase;
    if (phase === 'countdown') {
      const total = ctx.config.countdownMs / 1000;
      const remaining = Math.max(0, total - snapshot.phaseTime);
      const n = Math.max(1, Math.min(3, Math.ceil(remaining / (total / 3) - 0.0001)));
      if (n !== lastCountdownNumber) {
        lastCountdownNumber = n;
        countdownNumber = n;
        countdownAge = snapshot.phaseTime;
        ctx.audio.countdownTick(false);
      }
    } else if (phase === 'playing') {
      if (lastPhase === 'countdown') {
        lastCountdownNumber = 0;
        countdownGo = true;
        goAge = 0;
        countdownGoTimer = 0.72;
        shownBlocks = 0;
        shownCounters = 0;
        hintTimer = 0;
        lastTimerInt = Math.ceil(snapshot.duration);
      }
      if (!isSwordplay()) {
        const remaining = Math.max(0, snapshot.remaining);
        const seconds = Math.max(0, Math.ceil(remaining - 0.0001));
        if (seconds !== lastTimerInt) {
          if (lastPhase === 'playing' && seconds < lastTimerInt && seconds <= 5 && seconds > 0) {
            ctx.audio.urgentTick();
          }
          lastTimerInt = seconds;
        }
        if (snapshot.score.blocks !== shownBlocks) {
          shownBlocks = snapshot.score.blocks;
          vibrateShort();
        }
        if (snapshot.score.counters !== shownCounters) {
          shownCounters = snapshot.score.counters;
          vibrateShort();
        }
      }
      hintTimer += dt;
    } else if (phase === 'result') {
      if (lastPhase !== 'result') {
        resultTimer = snapshot.outcome === 'victory' ? 1.2 : 1.08;
        resultShown = false;
        resultVisible = false;
        result = null;
        countdownGo = false;
        countdownGoTimer = 0;
        releaseInputs();
      }
      if (!resultShown) {
        resultTimer -= dt;
        if (resultTimer <= 0) showResult();
      }
    }
    if (countdownGoTimer > 0 && phase === 'playing') {
      countdownGoTimer -= dt;
      goAge += dt;
      if (countdownGoTimer <= 0) {
        countdownGo = false;
        countdownGoTimer = 0;
      }
    }
    lastPhase = phase;
  }

  function update(dt: number, now: number): number {
    void now;
    if (paused) return 0; // 暂停：冻结引擎、计时与渲染步进
    ctx.feedback.update(dt);
    if (resultVisible && result) {
      resultAge += dt;
      result.age = resultAge;
    }

    // 继续 / 准备倒计时：只推进倒计时数字，不推进引擎与回合计时
    if (resumeCountdown > 0) {
      resumeCountdown = Math.max(0, resumeCountdown - dt);
      const total = ctx.config.countdownMs / 1000;
      const n = Math.max(1, Math.min(3, Math.ceil(resumeCountdown / (total / 3) - 0.0001)));
      if (n !== resumeCountdownShown && resumeCountdown > 0) {
        resumeCountdownShown = n;
        resumeCountdownNumber = n;
        resumeCountdownAge = 0;
        ctx.audio.countdownTick(false);
      }
      resumeCountdownAge += dt;
      if (resumeCountdown > 0) return 0;
      resumeCountdownShown = 0;
      resumeCountdownNumber = 0;
      lastCountdownNumber = 0;
      if (ctx.engine.getSnapshot().phase === 'playing') {
        countdownGo = true;
        goAge = 0;
        countdownGoTimer = 0.72;
      }
    }

    let simDt = dt;
    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - dt);
      simDt = 0;
    }
    if (defeatStingTimer > 0) {
      defeatStingTimer -= dt;
      if (defeatStingTimer <= 0) ctx.audio.defeat();
    }
    const phaseBefore = ctx.engine.getSnapshot().phase;
    if (phaseBefore !== 'menu') {
      ctx.engine.step(simDt);
      const events = ctx.engine.drainEvents();
      if (events.length > 0) handleEvents(events);
    }
    const snapshot = ctx.engine.getSnapshot();
    updateUi(dt, snapshot);
    return simDt;
  }

  // ---------------- 触摸输入 ----------------

  function pointerDown(x: number, y: number, id: number): void {
    const layout = ctx.getLayout();
    const snapshot = ctx.engine.getSnapshot();
    if (snapshot.phase === 'menu') {
      const menu = layout.menu;
      const modes: GameMode[] = [...GAME_MODES];
      for (let i = 0; i < menu.modeButtons.length; i++) {
        if (hitUiRect(menu.modeButtons[i], x, y)) {
          selectMode(modes[i]);
          return;
        }
      }
      const diffs: DifficultyId[] = [...DIFFICULTY_ORDER];
      for (let i = 0; i < menu.diffButtons.length; i++) {
        if (hitUiRect(menu.diffButtons[i], x, y)) {
          selectDifficulty(diffs[i]);
          return;
        }
      }
      const times: DurationSec[] = [...DURATION_OPTIONS];
      for (let i = 0; i < menu.timeButtons.length; i++) {
        if (hitUiRect(menu.timeButtons[i], x, y)) {
          selectDuration(times[i]);
          return;
        }
      }
      if (hitUiRect(menu.start, x, y)) startRound();
      return;
    }

    if (snapshot.phase === 'result' && resultVisible) {
      if (hitUiRect(layout.result.retry, x, y)) {
        startRound();
        return;
      }
      if (hitUiRect(layout.result.home, x, y)) {
        goHome();
        return;
      }
      return;
    }

    if (paused) {
      const p = layout.pause;
      if (hitUiRect(p.resume, x, y)) resumeGame();
      else if (hitUiRect(p.restart, x, y)) restartFromPause();
      else if (hitUiRect(p.home, x, y)) backToMenuFromPause();
      return;
    }

    // 对局内暂停按钮（倒计时 / 对局中均可点）
    if ((snapshot.phase === 'playing' || snapshot.phase === 'countdown') && hitCircle(layout.gameplay.pause, x, y)) {
      if (resumeCountdown <= 0) pauseGame();
      return;
    }
    if (snapshot.phase !== 'playing' || resumeCountdown > 0) return;

    const g = layout.gameplay;
    if (isSwordplay()) {
      // 左右两键 = 短刀 / 盾牌键区：硬直期间点按出手（左 = 连斩 slash，右 = 盾击 bash）；同时可作为滑动起手点
      if (hitCircle(g.strike, x, y)) {
        strikePointers.add(id);
        strikePressed = true;
        ctx.swordEngine.pressThrust();
      } else if (hitCircle(g.block, x, y)) {
        blockPointers.add(id);
        blockPressed = true;
        ctx.swordEngine.pressShield();
      }
      // 起手键区决定武器：屏幕左半 = blade 短刀（剑招），右半 = shield 盾牌（盾招）
      const weapon: SwordplayWeapon = x < DESIGN_W / 2 ? 'blade' : 'shield';
      swipePointer = { id, x, y, weapon, fired: false };
      return;
    }

    if (hitCircle(g.strike, x, y)) {
      strikePointers.add(id);
      strikePressed = true;
      ctx.engine.pressThrust();
      return;
    }
    if (hitCircle(g.block, x, y)) {
      // 点按触发一次举盾动作（前摇 → 判定窗 → 收招），按住也只算一次
      blockPointers.add(id);
      blockPressed = true;
      ctx.engine.pressShield();
    }
  }

  function pointerMove(x: number, y: number, id: number): void {
    if (!swipePointer || swipePointer.id !== id || swipePointer.fired) return;
    if (!isSwordplay() || paused || resumeCountdown > 0) {
      swipePointer = null;
      return;
    }
    const snap = ctx.engine.getSnapshot();
    if (snap.phase !== 'playing') {
      swipePointer = null;
      return;
    }
    const dx = x - swipePointer.x;
    const dy = y - swipePointer.y;
    if (Math.hypot(dx, dy) < SWIPE_MIN_DESIGN) return;
    swipePointer.fired = true;
    const weapon = swipePointer.weapon;
    ctx.audio.unlock();
    ctx.swordEngine.swipe(classifySwipe(dx, dy), weapon);
  }

  function pointerUp(x: number, y: number, id: number): void {
    void x;
    void y;
    if (strikePointers.delete(id)) strikePressed = strikePointers.size > 0;
    if (blockPointers.delete(id)) blockPressed = blockPointers.size > 0;
    if (swipePointer && swipePointer.id === id) swipePointer = null;
  }

  function pointerCancel(id: number): void {
    strikePointers.delete(id);
    blockPointers.delete(id);
    strikePressed = strikePointers.size > 0;
    blockPressed = blockPointers.size > 0;
    if (swipePointer && swipePointer.id === id) swipePointer = null;
  }

  function fillUi(ui: UiState): void {
    const snapshot = ctx.engine.getSnapshot();
    ui.phase = snapshot.phase;
    ui.snapshot = snapshot;
    ui.mode = ctx.mode;
    ui.difficulty = ctx.difficulty;
    ui.durationSec = ctx.durationSec;
    ui.countdownNumber = countdownNumber;
    ui.countdownAge = countdownAge;
    ui.countdownGo = countdownGo;
    ui.goAge = goAge;
    ui.paused = paused;
    ui.resumeCountdown = resumeCountdown;
    ui.resumeCountdownNumber = resumeCountdownNumber;
    ui.resumeCountdownAge = resumeCountdownAge;
    ui.resultVisible = resultVisible;
    ui.result = result;
    ui.callouts = ctx.feedback.callouts;
    ui.flash = ctx.feedback.flashState;
    ui.damageAge = ctx.feedback.damageAge;
    ui.hintAge = hintTimer;
    ui.strikePressed = strikePressed;
    ui.blockPressed = blockPressed;
  }

  return {
    mount() {
      // 切换回详情时保留进度与当前场景
    },
    unmount() {
      releaseInputs();
    },
    update,
    pointerDown,
    pointerMove,
    pointerUp,
    pointerCancel,
    releaseInputs,
    fillUi,
  };
}
