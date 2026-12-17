/**
 * 刀盾狗 · 暗夜拼刀 —— 微信小游戏入口。
 * 玩法逻辑复用主项目 src/game（240Hz 判定引擎 / 时间线 / 难度时长），渲染复用 three r160 场景与 Canvas UI，
 * 平台能力走微信小游戏 wx API（分享 / 广告 / 本地存档 / 触摸 / 生命周期）。
 */
import './platform/env';
import * as THREE from 'three';
import { DEFAULT_CONFIG, type GameConfig } from '../../game/src/config';
import { GameEngine } from '../../game/src/game/engine';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DURATION_OPTIONS,
  DIFFICULTY_ORDER,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
  type DifficultyId,
  type DurationSec,
} from '../../game/src/game/difficulty';
import { createRng, randomSeed } from '../../game/src/game/rng';
import { generateTimeline } from '../../game/src/game/timeline';
import type { AttackEvent, AttackType, EngineEvent, GameSnapshot, LossReason, Phase } from '../../game/src/game/types';
import { shouldRequestInterstitial } from '../../game/src/platform/ads';
import { WxAudioPlayer } from './audio/audio';
import { WechatAds, readAdConfig } from './platform/ads';
import { adaptQuality, createQualityState, type QualityState } from './platform/perf';
import { getGlobal, getMainCanvas, getViewport, refreshViewport } from './platform/env';
import { locale, t } from './platform/i18n';
import { buildShareQuery, parseShareQuery, registerShare } from './platform/share';
import { GameStore, createWxStorage, type BestRecord } from './platform/storage';
import {
  bindLifecycle,
  bindTouches,
  getLaunchQuery,
  getSafeSnapshot,
  setKeepScreenOn,
  snapshotToSafeLayout,
  vibrateShort,
  type RawRect,
  type SafeLayout,
} from './platform/wx';
import { GameRenderer } from './render/GameRenderer';
import { LAYOUT } from './render/layout';
import { Feedback } from './ui/feedback';
import { HudRenderer, hitCircle, hitUiRect, type ResultView, type UiState } from './ui/draw';
import { computeLayout, type UiLayout } from './ui/layout';

declare const __WX_APP_ID__: string;

const wxLike: any = (() => {
  try {
    return getGlobal().wx;
  } catch {
    return undefined;
  }
})();

const canvas = getMainCanvas();
const renderer = new GameRenderer(canvas);
const hud = new HudRenderer();
const audio = new WxAudioPlayer(wxLike);
const store = new GameStore(createWxStorage(wxLike));
const ads = new WechatAds(wxLike, readAdConfig());
const feedback = new Feedback();

const config: GameConfig = applyRoundOptions(DEFAULT_CONFIG, DEFAULT_DIFFICULTY, DEFAULT_DURATION_SEC);
const engine = new GameEngine(config);

let currentDifficulty: DifficultyId = store.loadDifficultyPref();
let currentDurationSec: DurationSec = store.loadDurationPref();

const DIFF_IDS: readonly DifficultyId[] = DIFFICULTY_ORDER;
const DURATIONS: readonly DurationSec[] = DURATION_OPTIONS;

function applyRuntimeConfig(): void {
  const next = applyRoundOptions(DEFAULT_CONFIG, currentDifficulty, currentDurationSec);
  Object.assign(config, next, { enemy: next.enemy, player: { ...next.player } });
}

// ------------------------------------------------------------ 安全区与布局（胶囊 + banner 避让）

function bannerRawRect(): RawRect | null {
  const r = ads.getBannerRect();
  if (!r) return null;
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

let safeLayout: SafeLayout = snapshotToSafeLayout(getSafeSnapshot(wxLike, bannerRawRect()));
let currentLayout: UiLayout = computeLayout(safeLayout);

function rebuildLayout(): void {
  safeLayout = snapshotToSafeLayout(getSafeSnapshot(wxLike, bannerRawRect()));
  currentLayout = computeLayout(safeLayout);
}

ads.onBannerChange = () => rebuildLayout();

// ------------------------------------------------------------ 运行时状态

let lastPhase: Phase = 'menu';
let lastCountdownNumber = 0;
let countdownNumber = 3;
let countdownAge = 0;
let countdownGo = false;
let goAge = 0;
let countdownGoTimer = 0;
let lastTimerInt = 0;
let shownBlocks = 0;
let shownCounters = 0;
let hintTimer = 0;
let hitStop = 0;
let resultShown = false;
let resultTimer = 0;
let resultAge = 0;
let defeatStingTimer = 0;
let result: ResultView | null = null;
let resultVisible = false;

let paused = false;
let pauseNeedsGesture = false;
let debugFreeze = false;
let visible = true;

let adPlaying = false;
let completedRounds = 0;
let lastInterstitialAt: number | null = null;
/** 激励视频复活：同一局只允许复活一次；失败结算页仅在可复活时显示按钮。 */
let revivedThisRound = false;
let reviveAvailable = false;
let reviveLoading = false;
let reviveNote: string | null = null;

let debugSeedOverride: number | null = null;

// ------------------------------------------------------------ 输入状态（多指触控）

const strikePointers = new Set<number>();
const blockPointers = new Set<number>();
let strikePressed = false;
let blockPressed = false;

function updateShieldInput(): void {
  const active = blockPointers.size > 0;
  engine.setShieldHeld(active);
  blockPressed = active;
}

function releaseInputs(): void {
  strikePointers.clear();
  blockPointers.clear();
  strikePressed = false;
  blockPressed = false;
  engine.setShieldHeld(false);
}

// ------------------------------------------------------------ 难度 / 时长选择

function selectDifficulty(id: DifficultyId, opts: { silent?: boolean; persist?: boolean } = {}): void {
  if (!isDifficultyId(id)) return;
  if (currentDifficulty !== id) {
    currentDifficulty = id;
    applyRuntimeConfig();
    if (opts.persist !== false) store.saveDifficultyPref(id);
  }
  if (!opts.silent) {
    audio.unlock();
    audio.click();
  }
}

function selectDuration(sec: DurationSec, opts: { silent?: boolean; persist?: boolean } = {}): void {
  if (!isDurationOption(sec)) return;
  if (currentDurationSec !== sec) {
    currentDurationSec = sec;
    applyRuntimeConfig();
    if (opts.persist !== false) store.saveDurationPref(sec);
  }
  if (!opts.silent) {
    audio.unlock();
    audio.click();
  }
}

// ------------------------------------------------------------ 流程控制

function clearRoundUi(): void {
  feedback.clear();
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
  countdownGoTimer = 0;
  goAge = 0;
  hintTimer = 0;
  shownBlocks = 0;
  shownCounters = 0;
  reviveAvailable = false;
  reviveLoading = false;
  reviveNote = null;
}

function startRound(customTimeline?: AttackEvent[]): void {
  if (adPlaying) return;
  audio.unlock();
  audio.click();
  releaseInputs();
  clearRoundUi();
  revivedThisRound = false;
  paused = false;
  pauseNeedsGesture = false;
  lastTimerInt = Math.ceil(config.roundDurationMs / 1000);

  const seed = debugSeedOverride ?? randomSeed();
  const timeline = customTimeline ?? generateTimeline(config, createRng(seed));
  renderer.resetRound();
  engine.startRound(timeline);
  lastPhase = 'countdown';
  ads.hideBanner();
}

function goHome(): void {
  if (adPlaying) return;
  audio.unlock();
  audio.click();
  releaseInputs();
  clearRoundUi();
  revivedThisRound = false;
  engine.resetToMenu();
  renderer.resetRound();
  paused = false;
  pauseNeedsGesture = false;
  lastPhase = 'menu';
}

function pauseGame(needsGesture: boolean): void {
  if (paused || adPlaying) return;
  const phase = engine.getSnapshot().phase;
  if (phase !== 'playing' && phase !== 'countdown') return;
  paused = true;
  pauseNeedsGesture = needsGesture;
  releaseInputs();
  audio.setPaused(true);
}

function resumeGame(): void {
  if (!paused) return;
  paused = false;
  pauseNeedsGesture = false;
  audio.setPaused(false);
  lastFrame = performance.now();
}

// ------------------------------------------------------------ 事件反馈

const CALLOUT_KEY: Record<LossReason, 'calloutImpaled' | 'calloutShieldBroken' | 'calloutSliced'> = {
  impaled: 'calloutImpaled',
  shield_broken: 'calloutShieldBroken',
  sliced: 'calloutSliced',
};

function spawnCallout(kind: 'block' | 'counter' | 'hit', textValue: string, world: [number, number, number]): void {
  const p = renderer.project(new THREE.Vector3(world[0], world[1], world[2]));
  const x = (p.x / 100) * 720;
  const y = (p.y / 100) * 1560;
  feedback.spawnCallout(kind, textValue, x, y);
}

function handleEvents(events: EngineEvent[]): void {
  const snapshot = engine.getSnapshot();
  for (const ev of events) {
    renderer.handleEvent(ev, snapshot);
    switch (ev.type) {
      case 'round_start':
        audio.start();
        break;
      case 'enemy_windup':
        audio.enemyWindup(ev.attack, currentDifficulty);
        break;
      case 'enemy_strike':
        if (!ev.blocked) audio.enemyStrike(ev.attack);
        break;
      case 'player_thrust_start':
        audio.playerThrust();
        break;
      case 'player_thrust_swing':
        if (ev.counter) hitStop = Math.max(hitStop, 0.05);
        else audio.whiff();
        break;
      case 'block_success':
        hitStop = Math.max(hitStop, 0.046);
        audio.block();
        feedback.flash('cyan');
        spawnCallout('block', t('calloutBlock'), [0.22, 1.48, LAYOUT.clashZ - 0.25]);
        vibrateShort(wxLike);
        hintTimer = 999;
        break;
      case 'counter_success':
        hitStop = Math.max(hitStop, 0.058);
        audio.counter();
        feedback.flash('gold');
        spawnCallout('counter', t('calloutCounter'), [0, 1.62, LAYOUT.enemyZ + 0.3]);
        vibrateShort(wxLike);
        hintTimer = 999;
        break;
      case 'player_hit':
        audio.hit(ev.reason);
        feedback.flash('red');
        feedback.damage();
        spawnCallout('hit', t(CALLOUT_KEY[ev.reason] ?? 'calloutImpaled'), [0, 1.25, LAYOUT.playerZ - 0.15]);
        vibrateShort(wxLike);
        break;
      case 'defeat':
        defeatStingTimer = 0.14;
        break;
      case 'victory':
        audio.victory();
        break;
      default:
        break;
    }
  }
}

// ------------------------------------------------------------ 结算 / 广告

function showResult(): void {
  const r = engine.getResult();
  if (!r) return;
  resultShown = true;
  resultVisible = true;
  resultAge = 0;
  const victory = r.outcome === 'victory';
  const { best, improved } = store.recordResult(currentDifficulty, currentDurationSec, {
    blocks: r.score.blocks,
    counters: r.score.counters,
    survivedMs: r.survivedMs,
    victory,
  });
  result = {
    victory,
    outcome: r.outcome,
    lossReason: r.lossReason,
    blocks: r.score.blocks,
    counters: r.score.counters,
    survivedMs: r.survivedMs,
    best: best as BestRecord,
    improved,
    difficulty: currentDifficulty,
    durationSec: currentDurationSec,
    age: 0,
  };
  reviveAvailable = !victory && !revivedThisRound && ads.canShowRewarded();
  reviveLoading = false;
  reviveNote = null;
  releaseInputs();
  audio.resultReveal(victory);
  maybeShowInterstitial();
}

/** 广告播放期间冻结引擎、输入与音效；结束恢复。 */
function enterAdFreeze(): void {
  adPlaying = true;
  releaseInputs();
  audio.setPaused(true);
  ads.hideBanner();
}

function leaveAdFreeze(): void {
  adPlaying = false;
  lastFrame = performance.now();
  audio.setPaused(paused);
}

/**
 * 失败结算后请求激励视频复活：只有完整观看（isEnded === true）才继续本局。
 * 中途关闭 / 加载失败 / 无广告位时保持结算页并提示，不阻塞主流程。
 */
async function requestRevive(): Promise<void> {
  if (adPlaying || revivedThisRound || !ads.canShowRewarded()) return;
  const before = engine.getSnapshot();
  if (before.phase !== 'result' || before.outcome !== 'defeat') return;
  reviveLoading = true;
  reviveNote = null;
  enterAdFreeze();
  let rewarded = false;
  try {
    rewarded = await ads.showRewarded();
  } catch {
    rewarded = false;
  }
  const after = engine.getSnapshot();
  if (!rewarded || after.phase !== 'result' || after.outcome !== 'defeat') {
    reviveLoading = false;
    if (!rewarded) {
      reviveNote = t('reviveFailed');
      reviveAvailable = true;
    }
    leaveAdFreeze();
    return;
  }
  revivedThisRound = true;
  reviveAvailable = false;
  reviveLoading = false;
  reviveNote = null;
  if (!engine.reviveFromDefeat()) {
    leaveAdFreeze();
    return;
  }
  // 画面与 HUD 从结算状态切回对局中（保留已坚持时间与得分）
  renderer.resetRound();
  leaveAdFreeze();
  paused = false;
  pauseNeedsGesture = false;
  resultVisible = false;
  resultShown = false;
  result = null;
  resultTimer = 0;
  resultAge = 0;
  defeatStingTimer = 0;
  countdownGoTimer = 0;
  countdownGo = false;
  lastPhase = 'playing';
  const snap = engine.getSnapshot();
  lastTimerInt = Math.ceil(snap.duration);
  shownBlocks = snap.score.blocks;
  shownCounters = snap.score.counters;
  hintTimer = 0;
  feedback.flash('gold');
}

/** 结算后按频率请求一次插屏广告：每 2 局一次且间隔 ≥ 30 秒（复用主项目策略）。 */
function maybeShowInterstitial(): void {
  completedRounds += 1;
  const now = Date.now();
  if (!shouldRequestInterstitial({ roundsCompleted: completedRounds, lastShownAt: lastInterstitialAt, now })) return;
  if (!ads.canShowInterstitial()) return;
  lastInterstitialAt = now;
  enterAdFreeze();
  void ads.showInterstitial().finally(() => leaveAdFreeze());
}

// ------------------------------------------------------------ 每帧 UI 状态

function updateUi(rawDt: number, snapshot: GameSnapshot): void {
  const phase = snapshot.phase;

  if (phase === 'countdown') {
    const total = config.countdownMs / 1000;
    const remaining = Math.max(0, total - snapshot.phaseTime);
    const n = Math.max(1, Math.min(3, Math.ceil(remaining / (total / 3) - 0.0001)));
    if (n !== lastCountdownNumber) {
      lastCountdownNumber = n;
      countdownNumber = n;
      countdownAge = snapshot.phaseTime;
      audio.countdownTick(false);
    }
  } else if (phase === 'playing') {
    if (lastPhase === 'countdown') {
      lastCountdownNumber = 0;
      countdownGo = true;
      goAge = 0;
      countdownGoTimer = 0.72;
      shownBlocks = snapshot.score.blocks;
      shownCounters = snapshot.score.counters;
      hintTimer = 0;
      lastTimerInt = Math.ceil(snapshot.duration);
    }
    const remaining = Math.max(0, snapshot.remaining);
    const seconds = Math.max(0, Math.ceil(remaining - 0.0001));
    if (seconds !== lastTimerInt) {
      if (lastPhase === 'playing' && seconds < lastTimerInt && seconds <= 5 && seconds > 0) audio.urgentTick();
      lastTimerInt = seconds;
    }
    if (snapshot.score.blocks !== shownBlocks) {
      shownBlocks = snapshot.score.blocks;
      vibrateShort(wxLike);
    }
    if (snapshot.score.counters !== shownCounters) {
      shownCounters = snapshot.score.counters;
      vibrateShort(wxLike);
    }
    hintTimer += rawDt;
  } else if (phase === 'result') {
    if (lastPhase !== 'result') {
      resultTimer = snapshot.outcome === 'victory' ? 1.2 : 1.08;
      resultShown = false;
      resultVisible = false;
      result = null;
      resultAge = 0;
      countdownGoTimer = 0;
      countdownGo = false;
      releaseInputs();
    }
    if (!resultShown) {
      resultTimer -= rawDt;
      if (resultTimer <= 0) showResult();
    }
  }

  if (countdownGoTimer > 0 && phase === 'playing') {
    countdownGoTimer -= rawDt;
    goAge += rawDt;
    if (countdownGoTimer <= 0) {
      countdownGo = false;
      countdownGoTimer = 0;
    }
  }
  lastPhase = phase;
}

const uiState: UiState = {
  phase: 'menu',
  layout: currentLayout,
  difficulty: currentDifficulty,
  durationSec: currentDurationSec,
  snapshot: engine.getSnapshot(),
  countdownNumber: 3,
  countdownAge: 0,
  countdownGo: false,
  goAge: 0,
  resultVisible: false,
  result: null,
  callouts: [],
  flash: null,
  damageAge: null,
  hintAge: 0,
  strikePressed: false,
  blockPressed: false,
  paused: false,
  revive: { available: false, loading: false, note: null },
  timeNow: 0,
  perfText: null,
};

function buildUi(now: number): UiState {
  const snapshot = engine.getSnapshot();
  uiState.phase = snapshot.phase;
  uiState.layout = currentLayout;
  uiState.difficulty = currentDifficulty;
  uiState.durationSec = currentDurationSec;
  uiState.snapshot = snapshot;
  uiState.countdownNumber = countdownNumber;
  uiState.countdownAge = countdownAge;
  uiState.countdownGo = countdownGo;
  uiState.goAge = goAge;
  uiState.resultVisible = resultVisible;
  uiState.result = result;
  uiState.callouts = feedback.callouts;
  uiState.flash = feedback.flashState;
  uiState.damageAge = feedback.damageAge;
  uiState.hintAge = hintTimer;
  uiState.strikePressed = strikePressed;
  uiState.blockPressed = blockPressed;
  uiState.paused = paused;
  uiState.revive = { available: reviveAvailable, loading: reviveLoading, note: reviveNote };
  uiState.timeNow = now;
  uiState.perfText = perfShow ? perfLastText || `-- FPS · ${renderer.getDpr().toFixed(2)}x` : null;
  return uiState;
}

// ------------------------------------------------------------ 输入处理（720×1560 设计坐标）

function pointerDown(x: number, y: number, id: number): void {
  if (!visible || adPlaying) return;
  audio.unlock();
  if (paused) {
    resumeGame();
    return;
  }
  const snapshot = engine.getSnapshot();
  if (snapshot.phase === 'menu') {
    const menu = currentLayout.menu;
    for (let i = 0; i < DIFF_IDS.length; i++) {
      if (hitUiRect(menu.diffButtons[i], x, y)) {
        selectDifficulty(DIFF_IDS[i]);
        return;
      }
    }
    for (let i = 0; i < DURATIONS.length; i++) {
      if (hitUiRect(menu.timeButtons[i], x, y)) {
        selectDuration(DURATIONS[i]);
        return;
      }
    }
    if (hitUiRect(menu.start, x, y)) startRound();
    return;
  }
  if (snapshot.phase === 'result' && resultVisible) {
    if (reviveAvailable && !reviveLoading && hitUiRect(currentLayout.result.revive, x, y)) {
      void requestRevive();
      return;
    }
    if (hitUiRect(currentLayout.result.retry, x, y)) {
      startRound();
      return;
    }
    if (hitUiRect(currentLayout.result.home, x, y)) {
      goHome();
      return;
    }
    return;
  }
  if (snapshot.phase !== 'playing') return;
  const g = currentLayout.gameplay;
  if (hitCircle(g.strike, x, y)) {
    strikePointers.add(id);
    strikePressed = true;
    engine.pressThrust();
    return;
  }
  if (hitCircle(g.block, x, y)) {
    blockPointers.add(id);
    blockPressed = true;
    updateShieldInput();
  }
}

function pointerUp(_x: number, _y: number, id: number): void {
  if (strikePointers.delete(id)) strikePressed = strikePointers.size > 0;
  if (blockPointers.delete(id)) {
    blockPressed = blockPointers.size > 0;
    updateShieldInput();
  }
}

function pointerCancel(id: number): void {
  strikePointers.delete(id);
  blockPointers.delete(id);
  strikePressed = strikePointers.size > 0;
  if (blockPointers.size === 0) updateShieldInput();
  else blockPressed = true;
}

// ------------------------------------------------------------ Banner 显隐（仅菜单 / 结算页）

let bannerWanted = false;

function syncBanner(): void {
  const snapshot = engine.getSnapshot();
  const want =
    visible &&
    !paused &&
    !adPlaying &&
    !debugFreeze &&
    (snapshot.phase === 'menu' || (snapshot.phase === 'result' && resultVisible));
  if (want === bannerWanted) return;
  bannerWanted = want;
  if (want) ads.showBanner();
  else ads.hideBanner();
}

// ------------------------------------------------------------ 帧率自适应（保持流畅优先于极限清晰度）

/** 启动参数带 fps=1 时在左上角显示帧率/像素比浮层，并在 console 每 5 秒打印一次。 */
let perfShow = false;
let perfFps = 0;
let perfLastText = '';
let perfFrames = 0;
let perfStart = 0;
let perfLogAt = 0;
let perfWarmupUntil = 0;
let perfCoolUntil = 0;
let quality: QualityState = createQualityState(2);

/** 每秒统计一次实际渲染帧率，交给 perf.adaptQuality 决定是否升降 3D 像素比（降分辨率保流畅优先）。 */
function trackPerf(now: number): void {
  if (perfStart === 0) {
    perfStart = now;
    perfFrames = 0;
  }
  perfFrames++;
  const elapsed = now - perfStart;
  if (elapsed < 1000) return;
  const fps = (perfFrames * 1000) / elapsed;
  perfFrames = 0;
  perfStart = now;
  perfFps = fps;
  perfLastText = `${Math.round(fps)} FPS · ${renderer.getDpr().toFixed(2)}x`;
  if (perfShow && now - perfLogAt >= 4900) {
    perfLogAt = now;
    console.log(`[perf] fps=${fps.toFixed(1)} dpr=${renderer.getDpr().toFixed(2)} max=${renderer.getMaxDpr().toFixed(2)} hud=${hud.getScale().toFixed(2)}`);
  }
  if (now < perfWarmupUntil || now < perfCoolUntil) return;
  const next = adaptQuality({ ...quality, dpr: renderer.getDpr() }, fps, true);
  quality = next.state;
  if (next.changed) {
    renderer.setDpr(quality.dpr);
    perfCoolUntil = now + 1500;
  }
}

function resetQualityForViewport(): void {
  quality = createQualityState(renderer.getMaxDpr(), renderer.getDpr());
  perfStart = 0;
  perfFrames = 0;
  perfWarmupUntil = performance.now() + 1200;
}

// ------------------------------------------------------------ 帧循环

let lastFrame = performance.now();
let rafId: number | null = null;

function startLoop(): void {
  if (rafId !== null || !visible) return;
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
}

function stopLoop(): void {
  if (rafId !== null) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function frame(now: number): void {
  rafId = null;
  if (!visible) return;
  rafId = requestAnimationFrame(frame);

  const rawDt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;

  syncBanner();

  if (paused || debugFreeze || adPlaying) {
    // 暂停/广告冻结期间不计入帧率统计，恢复后重新开窗
    perfStart = 0;
    perfFrames = 0;
    renderer.renderOnly();
    const frozenUi = buildUi(now);
    hud.draw(frozenUi);
    hud.composite(renderer.renderer);
    return;
  }

  feedback.update(rawDt);
  if (defeatStingTimer > 0) {
    defeatStingTimer -= rawDt;
    if (defeatStingTimer <= 0) audio.defeat();
  }

  let simDt = rawDt;
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - rawDt);
    simDt = 0;
  }

  engine.step(simDt);
  const events = engine.drainEvents();
  if (events.length > 0) handleEvents(events);

  const snapshot = engine.getSnapshot();
  renderer.update(simDt, snapshot);
  updateUi(rawDt, snapshot);
  if (resultVisible && result) {
    resultAge += rawDt;
    result.age = resultAge;
  }
  trackPerf(now);
  const ui = buildUi(now);
  hud.draw(ui);
  hud.composite(renderer.renderer);
}

// ------------------------------------------------------------ 调试 / 自动化测试入口

function buildTimeline(spec: Array<{ type: AttackType; startAt: number }>): AttackEvent[] {
  return spec.map((item, index) => {
    const windup = (item.type === 'thrust' ? config.enemy.thrustWindupMs : config.enemy.chopWindupMs) / 1000;
    const recovery = (item.type === 'thrust' ? config.enemy.thrustRecoveryMs : config.enemy.chopRecoveryMs) / 1000;
    const hitAt = item.startAt + windup;
    return { index, type: item.type, startAt: item.startAt, hitAt, endAt: hitAt + recovery, windup, recovery };
  });
}

function attachDebug(): void {
  const api = {
    engine,
    renderer,
    ads,
    audio,
    config,
    startRound: (timeline?: AttackEvent[]) => startRound(timeline),
    debugPlay: (spec: Array<{ type: AttackType; startAt: number }>) => startRound(buildTimeline(spec)),
    setFreeze: (freeze: boolean) => {
      debugFreeze = freeze;
      lastFrame = performance.now();
    },
    getDifficulty: () => currentDifficulty,
    getDurationSec: () => currentDurationSec,
    selectDifficulty: (id: DifficultyId, silent = true) => selectDifficulty(id, { silent, persist: false }),
    selectDuration: (sec: DurationSec, silent = true) => selectDuration(sec, { silent, persist: false }),
    goHome: () => goHome(),
    pauseGame: (needsGesture = true) => pauseGame(needsGesture),
    resumeGame: () => resumeGame(),
    getSnapshot: () => engine.getSnapshot(),
    getTimeline: () => engine.getTimeline(),
    getLayout: () => currentLayout,
    isPaused: () => paused,
    getAdState: () => ({
      adPlaying,
      completedRounds,
      lastInterstitialAt,
      revivedThisRound,
      reviveAvailable,
      reviveLoading,
      reviveNote,
      bannerWanted,
      bannerShowing: ads.isBannerShowing,
    }),
    getPerf: () => ({
      fps: perfFps,
      dpr: renderer.getDpr(),
      maxDpr: renderer.getMaxDpr(),
      ceiling: quality.ceiling,
      hudScale: hud.getScale(),
      overlay: perfShow,
    }),
    getPlatformInfo: () => ({
      platform: 'wechat',
      locale,
      appId: typeof __WX_APP_ID__ !== 'undefined' ? __WX_APP_ID__ : '',
      adsConfigured: {
        banner: ads.bannerConfigured,
        interstitial: ads.interstitialConfigured,
        rewarded: ads.rewardedConfigured,
      },
    }),
    getStore: () => store,
    requestRevive: () => requestRevive(),
    buildShareQuery: () => buildShareQuery(currentDifficulty, currentDurationSec),
  };
  try {
    (getGlobal() as any).__daodun = api;
  } catch {
    /* ignore */
  }
  try {
    if (typeof window !== 'undefined') (window as any).__daodun = api;
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------ 启动

function boot(): void {
  // 分享卡片 query：打开即套用分享者当时的难度/时长（不覆盖本地偏好）
  const launch = getLaunchQuery(wxLike);
  const query = parseShareQuery(launch);
  if (query.difficulty) currentDifficulty = query.difficulty;
  if (query.durationSec) currentDurationSec = query.durationSec;
  if (query.seed !== undefined) debugSeedOverride = query.seed;
  perfShow = launch.fps === '1';
  applyRuntimeConfig();
  rebuildLayout();

  bindTouches(wxLike, { down: pointerDown, up: pointerUp, cancel: pointerCancel }, () => getViewport());
  bindLifecycle(wxLike, {
    onHide: () => {
      visible = false;
      const phase = engine.getSnapshot().phase;
      if (!paused && !adPlaying && (phase === 'playing' || phase === 'countdown')) pauseGame(true);
      audio.setPaused(true);
      stopLoop();
    },
    onShow: () => {
      visible = true;
      refreshViewport(wxLike);
      renderer.resize();
      hud.resize();
      rebuildLayout();
      audio.setPaused(paused || adPlaying);
      // 回到前台重新开始帧率统计（窗口尺寸可能变化，像素比上限也可能变了）
      resetQualityForViewport();
      startLoop();
    },
    onResize: () => {
      refreshViewport(wxLike);
      renderer.resize();
      hud.resize();
      rebuildLayout();
      resetQualityForViewport();
    },
    onAudioInterruptionBegin: () => audio.setPaused(true),
    onAudioInterruptionEnd: () => audio.setPaused(paused || adPlaying),
  });

  console.log('[boot] ok locale=' + locale + ' viewport=' + JSON.stringify(getViewport()));
  setKeepScreenOn(wxLike);
  registerShare(wxLike, () => ({ difficulty: currentDifficulty, durationSec: currentDurationSec }));
  resetQualityForViewport();
  perfWarmupUntil = performance.now() + 1500;
  attachDebug();
  startLoop();
}

try {
  boot();
} catch (error) {
  try {
    (getGlobal() as any).__bootError = String((error as any)?.stack || error);
  } catch {
    /* ignore */
  }
  console.error('[boot error]', (error as any)?.stack || error);
}

void pauseNeedsGesture;
