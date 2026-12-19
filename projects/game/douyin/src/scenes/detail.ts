/** 详情页场景：完整拼刀玩法（菜单/难度/时长/对局/结算/重试），使用原 GameEngine 与 Three.js 场景。 */
import * as THREE from 'three';
import type { AttackEvent, EngineEvent, GameSnapshot, LossReason, Phase } from '../../../src/game/types';
import { DIFFICULTY_ORDER, DURATION_OPTIONS, isDifficultyId, isDurationOption, type DifficultyId, type DurationSec } from '../../../src/game/difficulty';
import { createRng, randomSeed } from '../../../src/game/rng';
import { generateTimeline } from '../../../src/game/timeline';
import { DESIGN_H, DESIGN_W, vibrateShort } from '../platform/dy';
import type { ResultView } from '../ui/draw';
import type { Runtime, Scene } from '../runtime';
import { hitCircle, hitUiRect } from '../ui/draw';
import { LAYOUT } from '../render/layout';
import type { UiState } from '../ui/draw';

const CALLOUT_TEXT: Record<LossReason, string> = {
  impaled: 'IMPALED!',
  shield_broken: 'GUARD BROKEN!',
  sliced: 'CLEAVED!',
};

export function createScene(ctx: Runtime): Scene {
  let lastPhase: Phase = 'menu';
  let lastCountdownNumber = 0;
  let countdownGoTimer = 0;
  let nextGoAge = 0;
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
  let hintAge = 0;
  let simDtForRender = 0;

  const strikePointers = new Set<number>();
  const blockPointers = new Set<number>();
  let strikePressed = false;
  let blockPressed = false;

  function updateShieldInput(): void {
    const active = blockPointers.size > 0;
    ctx.engine.setShieldHeld(active);
    blockPressed = active;
  }

  function releaseInputs(): void {
    strikePointers.clear();
    blockPointers.clear();
    strikePressed = false;
    blockPressed = false;
    ctx.engine.setShieldHeld(false);
  }

  function bestKey(difficulty: DifficultyId, durationSec: DurationSec): string {
    return `${difficulty}-${durationSec}s`;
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
    hintTimer = 0;
    hintAge = 0;
    shownBlocks = 0;
    shownCounters = 0;
    lastTimerInt = Math.ceil(ctx.config.roundDurationMs / 1000);

    const seed = randomSeed();
    const timeline = customTimeline ?? generateTimeline(ctx.config, createRng(seed));
    ctx.renderer.resetRound();
    ctx.engine.startRound(timeline);
    lastPhase = 'countdown';
  }

  function goHome(): void {
    ctx.audio.unlock();
    ctx.audio.click();
    releaseInputs();
    ctx.feedback.clear();
    ctx.engine.resetToMenu();
    ctx.renderer.resetRound();
    resultVisible = false;
    resultShown = false;
    result = null;
    resultTimer = 0;
    removeOverlayTimers();
    lastPhase = 'menu';
    countdownGo = false;
    goAge = 0;
    hintAge = 0;
  }

  function removeOverlayTimers(): void {
    countdownGoTimer = 0;
    countdownGo = false;
  }

  function selectDifficulty(id: DifficultyId): void {
    if (!isDifficultyId(id) || ctx.difficulty === id) return;
    ctx.difficulty = id;
    ctx.applyRuntimeConfig();
    ctx.archive.setPrefs(ctx.difficulty, ctx.durationSec);
    ctx.audio.unlock();
    ctx.audio.click();
  }

  function selectDuration(sec: DurationSec): void {
    if (!isDurationOption(sec) || ctx.durationSec === sec) return;
    ctx.durationSec = sec;
    ctx.applyRuntimeConfig();
    ctx.archive.setPrefs(ctx.difficulty, ctx.durationSec);
    ctx.audio.unlock();
    ctx.audio.click();
  }

  function spawnCallout(kind: 'block' | 'counter' | 'hit', text: string, world: [number, number, number] | null): void {
    let x = DESIGN_W * 0.5;
    let y = DESIGN_H * 0.44;
    if (world) {
      const p = ctx.renderer.project(new THREE.Vector3(world[0], world[1], world[2]));
      x = (p.x / 100) * DESIGN_W;
      y = (p.y / 100) * DESIGN_H;
    }
    ctx.feedback.spawnCallout(kind, text, x, y);
  }

  function handleEvents(events: EngineEvent[]): void {
    const snapshot = ctx.engine.getSnapshot();
    for (const ev of events) {
      ctx.renderer.handleEvent(ev, snapshot);
      switch (ev.type) {
        case 'round_start':
          ctx.audio.start();
          break;
        case 'enemy_windup':
          ctx.audio.enemyWindup(ev.attack, ctx.difficulty);
          break;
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
          spawnCallout('block', 'BLOCK!', [0.22, 1.48, LAYOUT.clashZ - 0.25]);
          vibrateShort();
          hintTimer = 999;
          break;
        case 'counter_success':
          hitStop = Math.max(hitStop, 0.058);
          ctx.audio.counter();
          ctx.feedback.flash('gold');
          spawnCallout('counter', 'COUNTER!', [0, 1.62, LAYOUT.enemyZ + 0.3]);
          vibrateShort();
          hintTimer = 999;
          break;
        case 'player_hit':
          ctx.audio.hit(ev.reason);
          ctx.feedback.flash('red');
          ctx.feedback.damage();
          spawnCallout('hit', CALLOUT_TEXT[ev.reason] ?? 'HIT!', [0, 1.25, LAYOUT.playerZ - 0.15]);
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

  function showResult(): void {
    const r = ctx.engine.getResult();
    if (!r) return;
    resultShown = true;
    resultVisible = true;
    resultAge = 0;
    const victory = r.outcome === 'victory';
    const score = r.score.blocks + r.score.counters;
    const key = bestKey(ctx.difficulty, ctx.durationSec);
    const rec = {
      blocks: r.score.blocks,
      counters: r.score.counters,
      survivedMs: r.survivedMs,
      victory,
      score,
    };
    const { best, improved } = ctx.archive.recordBest(key, rec);
    result = {
      victory,
      outcome: r.outcome,
      lossReason: r.lossReason,
      blocks: r.score.blocks,
      counters: r.score.counters,
      survivedMs: r.survivedMs,
      best,
      improved,
      difficulty: ctx.difficulty,
      durationSec: ctx.durationSec,
      age: 0,
    };
    releaseInputs();
    ctx.audio.resultReveal(victory);
  }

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
        hintAge = 0;
        lastTimerInt = Math.ceil(snapshot.duration);
      }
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
      hintTimer += dt;
      hintAge = hintTimer;
    } else if (phase === 'result') {
      if (lastPhase !== 'result') {
        resultTimer = snapshot.outcome === 'victory' ? 1.2 : 1.08;
        resultShown = false;
        resultVisible = false;
        result = null;
        removeOverlayTimers();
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
    ctx.feedback.update(dt);
    if (resultVisible && result) {
      resultAge += dt;
      result.age = resultAge;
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
    const phase = ctx.engine.getSnapshot().phase;
    if (phase !== 'menu') {
      ctx.engine.step(simDt);
      const events = ctx.engine.drainEvents();
      if (events.length > 0) handleEvents(events);
    }
    const snapshot = ctx.engine.getSnapshot();
    updateUi(dt, snapshot);
    simDtForRender = simDt;
    void now;
    return simDtForRender;
  }

  function pointerDown(x: number, y: number, id: number): void {
    const layout = ctx.getLayout();
    const snapshot = ctx.engine.getSnapshot();
    if (snapshot.phase === 'menu') {
      const menu = layout.menu;
      const diffs: DifficultyId[] = ['easy', 'normal', 'hard', 'hell'];
      for (let i = 0; i < menu.diffButtons.length; i++) {
        if (hitUiRect(menu.diffButtons[i], x, y)) {
          selectDifficulty(diffs[i]);
          return;
        }
      }
      const times: DurationSec[] = [30, 60, 120, 300];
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
    if (snapshot.phase !== 'playing') return;
    const g = layout.gameplay;
    if (hitCircle(g.strike, x, y)) {
      strikePointers.add(id);
      strikePressed = true;
      ctx.engine.pressThrust();
      return;
    }
    if (hitCircle(g.block, x, y)) {
      blockPointers.add(id);
      blockPressed = true;
      updateShieldInput();
    }
  }

  function pointerUp(x: number, y: number, id: number): void {
    void x;
    void y;
    if (strikePointers.delete(id)) {
      strikePressed = strikePointers.size > 0;
    }
    if (blockPointers.delete(id)) {
      blockPressed = blockPointers.size > 0;
      updateShieldInput();
    }
  }

  function pointerCancel(id: number): void {
    strikePointers.delete(id);
    blockPointers.delete(id);
    strikePressed = strikePointers.size > 0;
    blockPressed = blockPointers.size > 0;
    updateShieldInput();
  }

  function fillUi(ui: UiState): void {
    const snapshot = ctx.engine.getSnapshot();
    ui.phase = snapshot.phase;
    ui.snapshot = snapshot;
    ui.difficulty = ctx.difficulty;
    ui.durationSec = ctx.durationSec;
    ui.countdownNumber = countdownNumber;
    ui.countdownAge = countdownAge;
    ui.countdownGo = countdownGo;
    ui.goAge = goAge;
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
    pointerUp,
    pointerCancel,
    releaseInputs,
    fillUi,
  };
}
