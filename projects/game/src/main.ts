import './style.css';
import * as THREE from 'three';
import { DEFAULT_CONFIG, type GameConfig } from './config';
import { Sfx } from './audio/sfx';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DEFAULT_MODE,
  DIFFICULTY_ORDER,
  DURATION_OPTIONS,
  GAME_MODES,
  SWORDPLAY_HP_TIERS,
  applyDifficulty,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
  isGameMode,
  swordplayEnemyHpFor,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from './game/difficulty';
import {
  bestKey,
  isBetterBest,
  parseBestRecord,
  readBestFor,
  type BestMap,
  type BestRecord,
} from './game/best';
import { GameEngine } from './game/engine';
import { createRng, randomSeed } from './game/rng';
import { SwordplayEngine } from './game/swordplay';
import { extendSwordplayTimeline, generateFrenzyTimeline, generateSwordplayTimeline, generateTimeline } from './game/timeline';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from './game/types';
import type { AttackEvent, AttackType, EngineEvent, GameSnapshot, HitReason, LossReason, Phase, SwordDirection, SwordplayWeapon } from './game/types';
import { getLocaleConfig, loadLocaleConfig, t, type I18nKey } from './platform/i18n';
import {
  canShowInterstitialAd,
  canShowRewardedAd,
  getPlatformId,
  initPlatform,
  isPlatformHostEnv,
  isPlayablesEnv,
  logHealthError,
  notifyFirstFrameReady,
  notifyGameReady,
  notifyGameplayStart,
  notifyGameplayStop,
  registerPlatformLifecycle,
  requestCommercialBreak,
  setPlatformAdHooks,
  showInterstitialAd,
  showRewardedAd,
} from './platform/adapter';
import { shouldRequestInterstitial } from './platform/ads';
import { GameRenderer } from './render/GameRenderer';
import { LAYOUT } from './render/layout';

// 运行时配置：引擎持有同一个对象引用，切换难度时只更新它的字段
const config: GameConfig = applyDifficulty(DEFAULT_CONFIG, DEFAULT_DIFFICULTY);
let currentDifficulty: DifficultyId = DEFAULT_DIFFICULTY;
let currentDurationSec: DurationSec = DEFAULT_DURATION_SEC;
let currentMode: GameMode = DEFAULT_MODE;

function el<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const canvas = el<HTMLCanvasElement>('stage');
const pauseBtn = el<HTMLButtonElement>('btn-pause');
const btnResume = el<HTMLButtonElement>('btn-resume');
const btnPauseRestart = el<HTMLButtonElement>('btn-pause-restart');
const btnPauseHome = el<HTMLButtonElement>('btn-pause-home');
const hudEl = el('hud');
const hudTimer = hudEl.querySelector<HTMLElement>('.hud__timer')!;
const timerValue = el('timer-value');
const timerFill = el('timer-fill');
const hudBlocks = el('hud-blocks');
const hudCounters = el('hud-counters');
const hudDifficultyChip = el('hud-difficulty-chip');
const hudDifficulty = el('hud-difficulty');
const diffButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.diff[data-difficulty]'));
const durationButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.time-opt[data-duration]'));
const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.mode-opt[data-mode]'));
const durationGroup = el('duration-group');
const durationLabel = el('duration-label');
const hudHint = el('hud-hint');
const calloutsEl = el('callouts');
const countdownEl = el('countdown');
const countdownNumber = el('countdown-number');
const controlsEl = el('controls');
const strikeBtn = el<HTMLButtonElement>('btn-strike');
const blockBtn = el<HTMLButtonElement>('btn-block');
const flashEl = el('fx-flash');
const damageEl = el('fx-damage');
const screenLoading = el('screen-loading');
const screenMenu = el('screen-menu');
const btnStart = el<HTMLButtonElement>('btn-start');
const screenResult = el('screen-result');
const resultCard = el('result-card');
const resultEyebrow = el('result-eyebrow');
const resultTitle = el('result-title');
const resultSub = el('result-sub');
const resultBlocks = el('result-blocks');
const resultCounters = el('result-counters');
const resultSurvived = el('result-survived');
const resultSurvivedUnit = resultSurvived.parentElement?.querySelector<HTMLElement>('small') ?? null;
const resultTimeStat = resultSurvived.closest<HTMLElement>('.stat');
const resultBest = el('result-best');
const btnRetry = el<HTMLButtonElement>('btn-retry');
const btnHome = el<HTMLButtonElement>('btn-home');
const btnRevive = el<HTMLButtonElement>('btn-revive');
const btnReviveLabel = el('btn-revive-label');
const reviveNote = el('revive-note');
const screenPause = el('screen-pause');
const btnMusic = el<HTMLButtonElement>('btn-music');
const musicState = el('music-state');
// 剑斗 SWORDPLAY HUD
const swordHud = el('sword-hud');
const swordHpNum = el('sword-hp-num');
const swordHpBar = el('sword-hpbar');
const swordHpFill = el('sword-hp-fill');
const swordHeartsEl = el('sword-hearts');
const swordCue = el('sword-cue');
const swordCueArrow = el('sword-cue-arrow');
const swordCueWeaponText = el('sword-cue-weapon-text');
const swordCueWeaponUse = document.getElementById('sword-cue-weapon-use') as Element;
const swordCombo = el('sword-combo');
const swordComboCount = el('sword-combo-count');
const swordComboFill = el('sword-combo-fill');
const menuRoundRule = el('menu-round-rule');
const resultBlocksLabel = el('result-blocks-label');
const resultCountersLabel = el('result-counters-label');
const resultSurvivedLabel = el('result-survived-label');

const classicEngine = new GameEngine(config);
const swordEngine = new SwordplayEngine(config);
let engine: GameEngine | SwordplayEngine = classicEngine;
const sfx = new Sfx();
const renderer = new GameRenderer(canvas);

function isSwordplay(): boolean {
  return currentMode === 'swordplay';
}

function syncEngineForMode(): void {
  engine = isSwordplay() ? swordEngine : classicEngine;
}

// ------------------------------------------------------------ 语言与文案

function applyI18n(): void {
  const locale = getLocaleConfig();
  document.documentElement.lang = locale.lang;
  document.title = t('pageTitle');
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('pageDescription'));
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((node) => {
    const key = node.dataset.i18n as I18nKey | undefined;
    if (key) node.textContent = t(key);
  });
  strikeBtn.setAttribute('aria-label', t('controlsStrikeAria'));
  blockBtn.setAttribute('aria-label', t('controlsBlockAria'));
  canvas.setAttribute('aria-label', t('canvasAria'));
  controlsEl.setAttribute('aria-label', t('controlsAria'));
  document.querySelector('.rules')?.setAttribute('aria-label', t('rulesAria'));
  hudEl.querySelector('.hud__bar')?.setAttribute('aria-label', t('timeBarAria'));
  pauseBtn.setAttribute('aria-label', t('pauseAria'));
  syncDifficultyUi();
  syncDurationUi();
  syncModeUi();
  syncMusicUi();
}

function defeatKey(reason: LossReason): I18nKey {
  switch (reason) {
    case 'impaled':
      return 'defeatImpaled';
    case 'shield_broken':
      return 'defeatShieldBroken';
    case 'sliced':
      return 'defeatSliced';
    case 'timeout':
      return 'defeatTimeout';
  }
}

function hitCalloutKey(reason: HitReason): I18nKey {
  switch (reason) {
    case 'impaled':
      return 'calloutImpaled';
    case 'shield_broken':
      return 'calloutShieldBroken';
    case 'sliced':
      return 'calloutSliced';
  }
}

// ------------------------------------------------------------ 最佳记录（本地存储；Playables 环境只保留本次会话）

const BEST_KEY = 'daodun-dog.best.v3';
// 最佳记录分桶键见 game/best.ts：三种模式都按「模式 + 难度 + 时长」分桶（经典 normal-30s 保持旧键兼容；
// 狂暴 frenzy-<难度>-<时长>s；剑斗 swordplay-<难度>-<时长>s，旧版无时长的 swordplay-<难度> 作为回退兼容）。
const sessionBest: BestMap = {};

function loadBestMap(): BestMap {
  const out: BestMap = { ...sessionBest };
  if (isPlayablesEnv()) return out;
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return out;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed && typeof parsed === 'object') {
      for (const [key, value] of Object.entries(parsed)) {
        const rec = parseBestRecord(value);
        if (rec) out[key] = rec;
      }
    }
  } catch {
    /* 隐私模式 / 沙箱可能禁用 localStorage */
  }
  return out;
}

function loadBest(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode = DEFAULT_MODE): BestRecord | null {
  return readBestFor(loadBestMap(), difficulty, durationSec, mode);
}

function saveBest(
  difficulty: DifficultyId,
  durationSec: DurationSec,
  record: BestRecord,
  mode: GameMode = DEFAULT_MODE,
): void {
  const key = bestKey(difficulty, durationSec, mode);
  sessionBest[key] = record;
  if (isPlayablesEnv()) return;
  try {
    const map = loadBestMap();
    map[key] = record;
    window.localStorage.setItem(BEST_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

// ------------------------------------------------------------ 难度选择

const DIFF_NAME_KEY: Record<DifficultyId, I18nKey> = {
  easy: 'diffEasy',
  normal: 'diffNormal',
  hard: 'diffHard',
  hell: 'diffHell',
};
const DIFF_PREF_KEY = 'daodun-dog.difficulty';

function loadDifficultyPref(): DifficultyId {
  try {
    const saved = window.localStorage.getItem(DIFF_PREF_KEY);
    if (isDifficultyId(saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_DIFFICULTY;
}

function saveDifficultyPref(id: DifficultyId): void {
  try {
    window.localStorage.setItem(DIFF_PREF_KEY, id);
  } catch {
    /* ignore */
  }
}

/** 把当前玩法模式 + 难度 + 对局时长组合写入运行时配置（保持 config 对象引用不变，引擎立即生效）。 */
function applyRuntimeConfig(): void {
  const next = applyRoundOptions(DEFAULT_CONFIG, currentDifficulty, currentDurationSec, currentMode);
  Object.assign(config, next, {
    enemy: next.enemy,
    player: { ...next.player },
    frenzy: next.frenzy,
    swordplay: { ...next.swordplay },
  });
}

function syncDifficultyUi(): void {
  for (const btn of diffButtons) {
    const id = btn.dataset.difficulty;
    const active = id === currentDifficulty;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
  }
  hudDifficultyChip.dataset.difficulty = currentDifficulty;
  const diffName = t(DIFF_NAME_KEY[currentDifficulty]);
  hudDifficulty.textContent = currentMode === 'frenzy' ? `${t('modeFrenzyShort')} · ${diffName}` : diffName;
}

// ------------------------------------------------------------ 玩法模式选择（经典 / 狂暴 / 剑斗）

const MODE_PREF_KEY = 'daodun-dog.mode';

function loadModePref(): GameMode {
  try {
    const saved = window.localStorage.getItem(MODE_PREF_KEY);
    if (isGameMode(saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_MODE;
}

function saveModePref(mode: GameMode): void {
  try {
    window.localStorage.setItem(MODE_PREF_KEY, mode);
  } catch {
    /* ignore */
  }
}

function syncModeUi(): void {
  for (const btn of modeButtons) {
    const mode = btn.dataset.mode;
    const active = mode === currentMode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
  }
  // 三种模式（经典 / 狂暴 / 剑斗）都显示并生效难度与第二行选择（默认普通 + 30s 档）：
  // 经典 / 狂暴第二行是回合时长（30/60/120/300s）；剑斗第二行直接是 BOSS 血量（10/20/40/100 滴，内部分桶仍映射到对应时长档）
  durationGroup.classList.remove('is-hidden');
  durationGroup.setAttribute('aria-hidden', 'false');
  screenMenu.dataset.mode = currentMode;
  controlsEl.classList.toggle('controls--swordplay', isSwordplay());
  syncDifficultyUi();
  syncDurationUi();
}

function selectMode(mode: GameMode, opts: { silent?: boolean; persist?: boolean } = {}): void {
  currentMode = mode;
  applyRuntimeConfig();
  syncEngineForMode();
  syncModeUi();
  if (!opts.silent) {
    sfx.unlock();
    sfx.click();
  }
  if (opts.persist !== false) saveModePref(mode);
}

function selectDifficulty(id: DifficultyId, opts: { silent?: boolean; persist?: boolean } = {}): void {
  currentDifficulty = id;
  applyRuntimeConfig();
  syncDifficultyUi();
  if (!opts.silent) {
    sfx.unlock();
    sfx.click();
  }
  if (opts.persist !== false) saveDifficultyPref(id);
}

// ------------------------------------------------------------ 背景音乐开关（持久化）

const MUSIC_PREF_KEY = 'daodun-dog.music';
let musicEnabled = true;

function loadMusicPref(): boolean {
  try {
    const saved = window.localStorage.getItem(MUSIC_PREF_KEY);
    if (saved === '0') return false;
    if (saved === '1') return true;
  } catch {
    /* ignore */
  }
  return true;
}

function saveMusicPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(MUSIC_PREF_KEY, enabled ? '1' : '0');
  } catch {
    /* ignore */
  }
}

function syncMusicUi(): void {
  btnMusic.setAttribute('aria-pressed', musicEnabled ? 'true' : 'false');
  btnMusic.setAttribute('aria-label', t('bgmAria'));
  musicState.textContent = t(musicEnabled ? 'bgmOn' : 'bgmOff');
}

function toggleMusic(): void {
  musicEnabled = !musicEnabled;
  sfx.unlock();
  sfx.setMusicEnabled(musicEnabled);
  sfx.click();
  saveMusicPref(musicEnabled);
  syncMusicUi();
}

// ------------------------------------------------------------ 对局时长选择

const DURATION_PREF_KEY = 'daodun-dog.duration';

function loadDurationPref(): DurationSec {
  try {
    const saved = Number(window.localStorage.getItem(DURATION_PREF_KEY));
    if (isDurationOption(saved)) return saved;
  } catch {
    /* ignore */
  }
  return DEFAULT_DURATION_SEC;
}

function saveDurationPref(sec: DurationSec): void {
  try {
    window.localStorage.setItem(DURATION_PREF_KEY, String(sec));
  } catch {
    /* ignore */
  }
}

/** 菜单规则文案：经典 / 狂暴为回合规则；剑斗写明当前 BOSS 血量与「不计时、至死方休」。 */
function syncMenuRule(): void {
  if (isSwordplay()) {
    menuRoundRule.textContent = t('roundRuleSwordplay').replaceAll('{hp}', String(config.swordplay.enemyHp));
  } else {
    menuRoundRule.textContent = t('roundRule');
  }
}

/**
 * 第二行选择器的文案与选中态：
 * - 经典 / 狂暴：标签「回合时长 / ROUND TIME」，选项 30s / 60s / 120s / 300s（下附 0:30 … 5:00）；
 * - 剑斗：标签「BOSS 血量 / BOSS HP」，选项直接显示 10 / 20 / 40 / 100 滴血（数值相同、内部仍按 30/60/120/300s 档存取）。
 */
function syncDurationUi(): void {
  const sword = isSwordplay();
  durationLabel.textContent = t(sword ? 'durationLabelSwordplay' : 'durationLabel');
  for (const btn of durationButtons) {
    const sec = Number(btn.dataset.duration) as DurationSec;
    const active = sec === currentDurationSec;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-checked', active ? 'true' : 'false');
    btn.tabIndex = active ? 0 : -1;
    const nameEl = btn.querySelector<HTMLElement>('.diff__name');
    const subEl = btn.querySelector<HTMLElement>('.diff__sub');
    if (sword) {
      if (nameEl) nameEl.textContent = String(swordplayEnemyHpFor(sec));
      if (subEl) subEl.textContent = t('hpUnit');
    } else {
      if (nameEl) nameEl.textContent = t(`time${sec}` as I18nKey);
      if (subEl) subEl.textContent = t(`time${sec}Sub` as I18nKey);
    }
  }
  syncMenuRule();
}

function selectDuration(sec: DurationSec, opts: { silent?: boolean; persist?: boolean } = {}): void {
  currentDurationSec = sec;
  applyRuntimeConfig();
  syncDurationUi();
  if (!opts.silent) {
    sfx.unlock();
    sfx.click();
  }
  if (opts.persist !== false) saveDurationPref(sec);
}

// ------------------------------------------------------------ 运行时状态

let lastPhase: Phase = 'menu';
let lastCountdownNumber = 0;
let countdownGoTimer = -1;
let lastTimerInt = 0;
let shownBlocks = 0;
let shownCounters = 0;
let hudHintTimer = 0;
let hitStop = 0;
let resultShown = false;
let resultTimer = -1;
let defeatStingTimer = -1;

let paused = false;
// 玩家主动点暂停（区别于切后台/失焦自动暂停）：平台 onResume 时保持暂停，需玩家点继续 / 按 P/Esc
let pauseByUser = false;
// 继续对局前的短暂 3-2-1 准备倒计时（秒；0 = 无）：期间引擎与计时冻结，避免一解除暂停就挨招
let resumeCountdown = 0;
let resumeCountdownShown = 0;
let debugFreeze = false;

// 广告播放期间冻结引擎与音效，结束后按当前暂停状态恢复
let adPlaying = false;
let completedRounds = 0;
let lastInterstitialAt: number | null = null;
// 激励视频复活：同一局只允许复活一次（仅在 TapTap H5 宿主 / GameDistribution 且广告可用时提供）
let revivedThisRound = false;
// GameDistribution：pre-roll 只在本次页面加载后的首局从菜单开始时展示一次
let gdPrerollShown = false;

let debugSeedOverride: number | null = null;
const seedParam = new URLSearchParams(window.location.search).get('seed');
if (seedParam && /^\d+$/.test(seedParam)) debugSeedOverride = Number(seedParam) >>> 0;

// ------------------------------------------------------------ 输入状态

const KEY_STRIKE = new Set(['a', 'A', 'j', 'J', 'ArrowLeft']);
const KEY_BLOCK = new Set(['d', 'D', 'k', 'K', 'ArrowRight', 'ArrowDown', ' ']);
let blockPointerId: number | null = null;
let strikePointerId: number | null = null;

function releaseInputs(): void {
  blockPointerId = null;
  strikePointerId = null;
  swipePointer = null;
  strikeBtn.classList.remove('is-pressed');
  blockBtn.classList.remove('is-pressed');
}

function retrigger(el: HTMLElement, cls: string): void {
  el.classList.remove(cls);
  void el.offsetWidth;
  el.classList.add(cls);
}

function pulsePad(btn: HTMLElement): void {
  btn.classList.remove('is-tapped');
  void btn.offsetWidth;
  btn.classList.add('is-tapped');
}

function setHidden(node: HTMLElement, hidden: boolean): void {
  node.classList.toggle('is-hidden', hidden);
}

// ------------------------------------------------------------ 流程控制

function clearTransientUi(): void {
  calloutsEl.replaceChildren();
  countdownEl.classList.add('is-hidden');
  countdownNumber.classList.remove('is-pop', 'is-go');
  flashEl.className = 'fx-flash';
  damageEl.classList.remove('is-active');
}

function startRound(customTimeline?: AttackEvent[]): void {
  if (adPlaying) return;
  // Poki：玩家从结算/菜单再次点击开始时，先请求 commercialBreak，再进入 gameplayStart
  if (getPlatformId() === 'poki' && completedRounds > 0) {
    sfx.unlock();
    adPlaying = true;
    releaseInputs();
    sfx.setPaused(true);
    void requestCommercialBreak().finally(() => {
      adPlaying = false;
      lastFrame = performance.now();
      sfx.setPaused(paused);
      startRoundNow(customTimeline);
    });
    return;
  }
  // GameDistribution：pre-roll（首局从菜单开始）/ mid-roll（结算页再来一局）必须在用户手势中调用 gdsdk.showAd()
  if (getPlatformId() === 'gamedistribution' && canShowInterstitialAd()) {
    const phase = engine.getSnapshot().phase;
    const isPreroll = phase === 'menu' && !gdPrerollShown;
    const isMidroll = phase === 'result';
    if (isPreroll || isMidroll) {
      if (isPreroll) gdPrerollShown = true;
      sfx.unlock();
      enterAdFreeze();
      void showInterstitialAd().finally(() => {
        leaveAdFreeze();
        lastFrame = performance.now();
        startRoundNow(customTimeline);
      });
      return;
    }
  }
  startRoundNow(customTimeline);
}

function startRoundNow(customTimeline?: AttackEvent[]): void {
  if (adPlaying) return;
  sfx.unlock();
  sfx.click();
  releaseInputs();
  clearTransientUi();

  const seed = debugSeedOverride ?? randomSeed();
  const rng = createRng(seed);
  const timeline =
    customTimeline ??
    (currentMode === 'swordplay'
      ? generateSwordplayTimeline(config, rng)
      : currentMode === 'frenzy'
        ? generateFrenzyTimeline(config, rng)
        : generateTimeline(config, rng));

  renderer.resetRound();
  if (currentMode === 'swordplay' && customTimeline === undefined) {
    // 剑斗不计时、至死方休：招式池用尽时按同一 RNG 续接补招（100 血档也不会打一半没招）
    swordEngine.startRound(timeline, (prev) => extendSwordplayTimeline(config, rng, prev, 50));
  } else {
    engine.startRound(timeline);
  }
  notifyGameplayStart();

  paused = false;
  pauseByUser = false;
  resumeCountdown = 0;
  resumeCountdownShown = 0;
  setHidden(screenPause, true);
  setHidden(pauseBtn, true);
  setHidden(screenMenu, true);
  setHidden(screenResult, true);
  screenResult.classList.remove('is-shown');
  setHidden(screenLoading, true);
  setHidden(hudEl, true);
  setHidden(swordHud, true);
  setHidden(swordCue, true);
  setHidden(swordCombo, true);
  setHidden(controlsEl, true);
  setHidden(countdownEl, false);
  resetSwordHudDom();

  resultShown = false;
  resultTimer = -1;
  defeatStingTimer = -1;
  revivedThisRound = false;
  lastCountdownNumber = 0;
  lastPhase = 'countdown';
  countdownGoTimer = -1;
  shownBlocks = 0;
  shownCounters = 0;
  hudBlocks.textContent = '0';
  hudCounters.textContent = '0';
  hudHintTimer = 0;
  hudHint.classList.remove('is-faded');
  hudTimer.classList.remove('is-urgent');
  hitStop = 0;
  countdownNumber.textContent = '3';

  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function goHome(): void {
  if (adPlaying) return;
  // GameDistribution：结算页点「回主菜单」属于用户手势，可展示 mid-roll；广告结束后再回菜单
  if (getPlatformId() === 'gamedistribution' && engine.getSnapshot().phase === 'result' && canShowInterstitialAd()) {
    sfx.unlock();
    enterAdFreeze();
    void showInterstitialAd().finally(() => {
      leaveAdFreeze();
      lastFrame = performance.now();
      goHomeNow();
    });
    return;
  }
  goHomeNow();
}

function goHomeNow(): void {
  if (adPlaying) return;
  sfx.unlock();
  sfx.click();
  releaseInputs();
  clearTransientUi();
  notifyGameplayStop();
  engine.resetToMenu();
  renderer.resetRound();
  paused = false;
  pauseByUser = false;
  resumeCountdown = 0;
  resumeCountdownShown = 0;
  setHidden(screenPause, true);
  setHidden(pauseBtn, true);
  setHidden(screenResult, true);
  screenResult.classList.remove('is-shown');
  setHidden(hudEl, true);
  setHidden(swordHud, true);
  setHidden(swordCue, true);
  setHidden(swordCombo, true);
  setHidden(controlsEl, true);
  setHidden(countdownEl, true);
  setHidden(screenMenu, false);
  lastPhase = 'menu';
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

// 第二个参数 byUser 标记「玩家主动暂停」；第一个参数保留以兼容既有调用（自动暂停 / 平台 onPause）
function pauseGame(_needsGesture: boolean, byUser = false): void {
  if (paused || adPlaying) return;
  paused = true;
  pauseByUser = byUser;
  resumeCountdown = 0;
  resumeCountdownShown = 0;
  releaseInputs();
  notifyGameplayStop();
  sfx.setPaused(true);
  setHidden(pauseBtn, true);
  setHidden(countdownEl, true);
  setHidden(screenPause, false);
}

/** 解除暂停冻结（不启动继续倒计时）：继续 / 重新开始 / 回主菜单共用。 */
function dismissPause(): void {
  paused = false;
  pauseByUser = false;
  resumeCountdown = 0;
  resumeCountdownShown = 0;
  releaseInputs();
  setHidden(screenPause, true);
  sfx.setPaused(false);
  sfx.unlock();
  lastFrame = performance.now();
}

function resumeGame(): void {
  if (!paused) return;
  dismissPause();
  const phase = engine.getSnapshot().phase;
  if (phase === 'playing' || phase === 'countdown') {
    // 继续时给 3-2-1 短暂准备倒计时（与开局同一个 countdownMs），期间对局/计时/出招/输入全部冻结
    resumeCountdown = config.countdownMs / 1000;
    resumeCountdownShown = 0;
    setHidden(countdownEl, false);
  }
  notifyGameplayStart();
}

/** 暂停遮罩里「重新开始」：直接重开本局，不走平台插屏广告（暂停中不触发广告）。 */
function restartFromPause(): void {
  if (adPlaying) return;
  dismissPause();
  startRoundNow();
}

/** 暂停遮罩里「回主菜单」：先解除暂停冻结（含音效暂停），再走既有回菜单流程。 */
function backToMenuFromPause(): void {
  if (adPlaying) return;
  dismissPause();
  goHome();
}

// ------------------------------------------------------------ 反馈：闪光、飘字、震动

function triggerFlash(kind: 'white' | 'cyan' | 'gold' | 'red'): void {
  flashEl.className = `fx-flash fx-flash--${kind}`;
  void flashEl.offsetWidth;
  flashEl.classList.add('is-active');
}

function triggerDamage(): void {
  damageEl.classList.remove('is-active');
  void damageEl.offsetWidth;
  damageEl.classList.add('is-active');
}

function clampPct(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function spawnCallout(kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash', reason?: HitReason, text?: string): void {
  let world: THREE.Vector3;
  let mainKey: I18nKey | null;
  if (kind === 'block') {
    world = new THREE.Vector3(0.22, 1.48, LAYOUT.clashZ - 0.25);
    mainKey = 'calloutBlock';
  } else if (kind === 'counter') {
    world = new THREE.Vector3(0, 1.62, LAYOUT.enemyZ + 0.3);
    mainKey = 'calloutCounter';
  } else if (kind === 'perfect') {
    world = new THREE.Vector3(0, 1.55, LAYOUT.clashZ - 0.25);
    mainKey = 'calloutPerfect';
  } else if (kind === 'slash') {
    world = new THREE.Vector3(0, 1.25, LAYOUT.enemyZ + 0.35);
    mainKey = null;
  } else {
    world = new THREE.Vector3(0, 1.25, LAYOUT.playerZ - 0.15);
    mainKey = hitCalloutKey(reason ?? 'impaled');
  }
  const p = renderer.project(world);
  const node = document.createElement('div');
  node.className = `callout callout--${kind}`;
  const main = document.createElement('span');
  main.className = 'callout__main';
  main.textContent = text ?? (mainKey ? t(mainKey) : '');
  node.append(main);
  node.style.left = `${clampPct(p.x, 18, 82)}%`;
  node.style.top = `${clampPct(p.y, 18, 72)}%`;
  calloutsEl.appendChild(node);
  const remove = (): void => node.remove();
  node.addEventListener('animationend', remove, { once: true });
  window.setTimeout(remove, 1400);
}

function bumpHud(which: 'block' | 'counter'): void {
  const chip = (which === 'block' ? hudBlocks : hudCounters).parentElement;
  if (chip) retrigger(chip, 'is-bump');
}

// ------------------------------------------------------------ 剑斗 HUD 辅助

const SWORD_CUE_ROTATION: Record<SwordDirection, number> = {
  up: -90,
  upRight: -45,
  right: 0,
  downRight: 45,
  down: 90,
  downLeft: 135,
  left: 180,
  upLeft: -135,
};
let shownSwordHearts = -1;
let shownSwordHp = -1;
let shownSwordCombo = -1;
let shownSwordStagger = false;

function hideSwordCue(): void {
  swordCue.classList.add('is-hidden');
  swordCue.classList.remove('is-urgent', 'sword-cue--blade', 'sword-cue--shield');
  strikeBtn.classList.remove('is-cue');
  blockBtn.classList.remove('is-cue');
}

function resetSwordHudDom(): void {
  const sp = config.swordplay;
  swordHeartsEl.replaceChildren();
  for (let i = 0; i < sp.maxHearts; i++) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'icon heart is-full');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', '#ico-heart');
    svg.appendChild(use);
    swordHeartsEl.appendChild(svg);
  }
  swordHeartsEl.setAttribute('aria-label', t('swordHeartsAria'));
  swordHpNum.textContent = `${sp.enemyHp} / ${sp.enemyHp}`;
  swordHpFill.style.width = '100%';
  swordHpBar.setAttribute('aria-valuemax', String(sp.enemyHp));
  swordHpBar.setAttribute('aria-valuenow', String(sp.enemyHp));
  hideSwordCue();
  swordCombo.classList.add('is-hidden');
  shownSwordHearts = sp.maxHearts;
  shownSwordHp = sp.enemyHp;
  shownSwordCombo = 0;
  shownSwordStagger = false;
}

function updateSwordHud(snapshot: GameSnapshot, rawDt: number): void {
  const sw = snapshot.swordplay;
  if (!sw) return;
  if (sw.enemyHp !== shownSwordHp) {
    const lost = sw.enemyHp < shownSwordHp;
    shownSwordHp = sw.enemyHp;
    swordHpNum.textContent = `${sw.enemyHp} / ${sw.enemyMaxHp}`;
    swordHpFill.style.width = `${(sw.enemyHp / Math.max(1, sw.enemyMaxHp)) * 100}%`;
    swordHpBar.setAttribute('aria-valuenow', String(sw.enemyHp));
    if (lost) retrigger(swordHpBar, 'is-bump');
  }
  if (sw.hearts !== shownSwordHearts) {
    const lost = sw.hearts < shownSwordHearts;
    shownSwordHearts = sw.hearts;
    const hearts = swordHeartsEl.querySelectorAll('.heart');
    hearts.forEach((node, i) => {
      node.classList.toggle('is-empty', i >= sw.hearts);
      node.classList.toggle('is-full', i < sw.hearts);
      if (lost && i === sw.hearts) retrigger(node as HTMLElement, 'is-bump');
    });
  }
  // 敌人出招前摇：显示方向箭头（朝向 = 需要拖动的方向）+ 该用剑还是盾的提示，并高亮对应一侧键位
  const enemy = snapshot.enemy;
  if (snapshot.phase === 'playing' && enemy.state === 'windup' && enemy.attack) {
    const dir = SWORD_ATTACK_DIRECTION[enemy.attack];
    const weapon = SWORD_ATTACK_WEAPON[enemy.attack];
    swordCueArrow.style.transform = `rotate(${SWORD_CUE_ROTATION[dir]}deg)`;
    swordCue.classList.remove('is-hidden');
    swordCue.classList.toggle('sword-cue--blade', weapon === 'blade');
    swordCue.classList.toggle('sword-cue--shield', weapon === 'shield');
    const cueLabel = t(weapon === 'blade' ? 'swordCueBlade' : 'swordCueShield');
    if (swordCueWeaponText.textContent !== cueLabel) swordCueWeaponText.textContent = cueLabel;
    const cueIcon = weapon === 'blade' ? '#ico-dagger' : '#ico-shield';
    if (swordCueWeaponUse.getAttribute('href') !== cueIcon) swordCueWeaponUse.setAttribute('href', cueIcon);
    strikeBtn.classList.toggle('is-cue', weapon === 'blade');
    blockBtn.classList.toggle('is-cue', weapon === 'shield');
    const timeToHit = enemy.hitAt - snapshot.elapsed;
    swordCue.classList.toggle('is-urgent', timeToHit <= config.swordplay.perfectWindowMs / 1000);
  } else {
    hideSwordCue();
  }
  // 硬直窗口：每次硬直只能攻击 1 次（HIT ×1），显示硬直剩余时间条
  const staggered = snapshot.phase === 'playing' && enemy.state === 'staggered';
  if (staggered) {
    swordCombo.classList.remove('is-hidden');
    if (!shownSwordStagger) {
      shownSwordStagger = true;
      shownSwordCombo = 1;
      swordComboCount.textContent = '×1';
    }
    const ratio = sw.staggerTotal > 0 ? Math.min(1, Math.max(0, sw.staggerRemaining / sw.staggerTotal)) : 0;
    swordComboFill.style.width = `${(ratio * 100).toFixed(1)}%`;
  } else {
    swordCombo.classList.add('is-hidden');
    if (shownSwordStagger) {
      shownSwordStagger = false;
      shownSwordCombo = 0;
      swordComboCount.textContent = '×0';
    }
  }
  void rawDt;
}

// ------------------------------------------------------------ 事件处理

function handleEvents(events: EngineEvent[]): void {
  for (const ev of events) {
    renderer.handleEvent(ev, engine.getSnapshot());
    switch (ev.type) {
      case 'round_start':
        sfx.start();
        break;
      case 'enemy_windup': {
        // 蓄力音时长按实际前摇相对基准缩放（经典=难度倍率；狂暴=难度×提速×快慢刀；剑斗=难度倍率）
        const baseWindupMs = isSwordplay()
          ? config.swordplay.windupMs
          : ev.attack === 'thrust'
            ? DEFAULT_CONFIG.enemy.thrustWindupMs
            : DEFAULT_CONFIG.enemy.chopWindupMs;
        sfx.enemyWindup(ev.attack, ev.hitIn / (baseWindupMs / 1000));
        break;
      }
      case 'enemy_strike':
        if (!ev.blocked) sfx.enemyStrike(ev.attack);
        break;
      case 'player_thrust_start':
        sfx.playerThrust();
        break;
      case 'player_thrust_swing':
        if (ev.counter) {
          hitStop = Math.max(hitStop, 0.05);
        } else {
          sfx.whiff();
        }
        break;
      case 'block_success':
        hitStop = Math.max(hitStop, 0.046);
        sfx.block();
        triggerFlash('cyan');
        spawnCallout('block');
        bumpHud('block');
        hudHint.classList.add('is-faded');
        break;
      case 'counter_success':
        hitStop = Math.max(hitStop, 0.058);
        sfx.counter();
        triggerFlash('gold');
        spawnCallout('counter');
        bumpHud('counter');
        hudHint.classList.add('is-faded');
        break;
      case 'sword_parry':
        if (ev.grade === 'perfect') {
          hitStop = Math.max(hitStop, 0.07);
          sfx.counter();
          triggerFlash('gold');
          spawnCallout('perfect');
        } else {
          hitStop = Math.max(hitStop, 0.04);
          sfx.block();
          triggerFlash('cyan');
          spawnCallout('block');
        }
        break;
      case 'sword_swipe_whiff':
        if (ev.wrong) sfx.whiff();
        break;
      case 'enemy_staggered':
        // 硬直开启提示音由 sword_parry(perfect) 的 sfx.counter() 承担
        break;
      case 'sword_combo_hit':
        // 玩家主动出击命中：顿帧 + 金色命中闪光 + 敌人头顶伤害飘字（不触发红屏/受击震动）
        hitStop = Math.max(hitStop, ev.kind === 'bash' ? 0.05 : 0.034);
        sfx.playerThrust();
        triggerFlash('gold');
        spawnCallout('slash', undefined, `+${ev.damage}`);
        break;
      case 'sword_damage':
        sfx.hit(ev.reason);
        triggerFlash('red');
        triggerDamage();
        spawnCallout('hit', ev.reason, t('calloutHit'));
        break;
      case 'player_hit':
        sfx.hit(ev.reason);
        triggerFlash('red');
        triggerDamage();
        spawnCallout('hit', ev.reason);
        setHidden(controlsEl, true);
        break;
      case 'defeat':
        defeatStingTimer = 0.14;
        break;
      case 'victory':
        sfx.victory();
        setHidden(controlsEl, true);
        break;
      default:
        break;
    }
  }
}

// ------------------------------------------------------------ 结算

function showResult(): void {
  const result = engine.getResult();
  if (!result) return;
  resultShown = true;
  const victory = result.outcome === 'victory';
  const score = result.score.blocks + result.score.counters;
  const diffAtResult = currentDifficulty;
  const modeAtResult = currentMode;
  // 三种模式都按所选时长分桶（默认 30s）
  const durationAtResult = currentDurationSec;
  const prevBest = loadBest(diffAtResult, durationAtResult, modeAtResult);
  const better = isBetterBest(prevBest, { score, survivedMs: result.survivedMs });
  const best: BestRecord = better
    ? {
        blocks: result.score.blocks,
        counters: result.score.counters,
        survivedMs: result.survivedMs,
        victory,
        score,
      }
    : (prevBest as BestRecord);
  if (better) saveBest(diffAtResult, durationAtResult, best, modeAtResult);

  const swordplayResult = modeAtResult === 'swordplay';
  // 剑斗至死方休（不计时、无超时判负）：只有打空 BOSS 血获胜 / 3 心耗尽落败
  const swordExtra = result.swordplay;
  const swordMaxHp = swordExtra ? swordExtra.enemyMaxHp : SWORDPLAY_HP_TIERS[durationAtResult];
  const swordDealt = swordExtra ? swordExtra.damageDealt : 0;
  resultCard.classList.toggle('result-card--victory', victory);
  resultCard.classList.toggle('result-card--defeat', !victory);
  resultEyebrow.textContent = swordplayResult
    ? t(victory ? 'swordVictoryEyebrow' : 'resultDefeatEyebrow')
    : victory
      ? t('resultVictoryEyebrow')
      : t('resultDefeatEyebrow');
  resultTitle.textContent = swordplayResult
    ? t(victory ? 'swordVictoryTitle' : 'swordDefeatTitle')
    : victory
      ? t('resultVictoryTitle')
      : t('resultDefeatTitle');
  resultSub.textContent = swordplayResult
    ? victory
      ? t('swordVictorySub')
      : t('swordDefeatSub')
    : victory
      ? t('resultVictorySub')
      : t(defeatKey(result.lossReason ?? 'impaled'));
  resultBlocksLabel.textContent = t(swordplayResult ? 'resultParries' : 'resultBlocks');
  resultCountersLabel.textContent = t(swordplayResult ? 'resultStrikes' : 'resultCounters');
  resultBlocks.textContent = String(result.score.blocks);
  resultCounters.textContent = String(result.score.counters);
  // 第三格：经典 / 狂暴显示存活时间；剑斗不计时，改为展示「打掉血量 / BOSS 总血量」（如 100/100）
  resultTimeStat?.classList.toggle('stat--blood', swordplayResult);
  if (swordplayResult) {
    resultSurvivedLabel.textContent = t('resultBloodDealt');
    resultSurvived.textContent = String(swordDealt);
    if (resultSurvivedUnit) {
      resultSurvivedUnit.textContent = `/${swordMaxHp}`;
      resultSurvivedUnit.hidden = false;
    }
  } else {
    resultSurvivedLabel.textContent = t('resultSurvived');
    resultSurvived.textContent = (result.survivedMs / 1000).toFixed(1);
    if (resultSurvivedUnit) {
      resultSurvivedUnit.textContent = t('resultSeconds');
      resultSurvivedUnit.hidden = false;
    }
  }

  resultBest.replaceChildren();
  const bestTitle = document.createElement('span');
  bestTitle.className = 'result__best-title';
  const diffName = t(DIFF_NAME_KEY[diffAtResult]);
  const durationLabel = `${durationAtResult}${t('resultSeconds')}`;
  // 剑斗的「时长」在界面上就是 BOSS 血量档位（内部分桶仍按对应时长档位存取，旧记录不丢）
  const swordHpLabel = `${SWORDPLAY_HP_TIERS[durationAtResult]} ${t('hpUnit')}`;
  // 首行只放「最佳记录 + 模式/难度/时长（剑斗为血量）」；破了纪录时上面的三格数据就是最佳本身，不再复述
  bestTitle.textContent =
    modeAtResult === 'swordplay'
      ? `${t('best')} · ${t('modeSwordplay')} · ${diffName} · ${swordHpLabel}`
      : modeAtResult === 'frenzy'
        ? `${t('best')} · ${t('modeFrenzy')} · ${diffName} · ${durationLabel}`
        : `${t('best')} · ${diffName} · ${durationLabel}`;
  resultBest.appendChild(bestTitle);
  if (better) {
    const badge = document.createElement('span');
    badge.className = 'new-best';
    badge.textContent = t('newBest');
    resultBest.appendChild(badge);
  } else {
    // 本局没破纪录：第二行给出旧最佳的数据，便于对比（剑斗按精准化解 / 连斩命中展示，不显示存活时间）
    const bestStats = document.createElement('span');
    bestStats.className = 'result__best-stats';
    const bestSeconds = (best.survivedMs / 1000).toFixed(1);
    const survivedLabel = `${bestSeconds}${t('resultSeconds')}`;
    bestStats.textContent = swordplayResult
      ? `${t('resultParries')} ${best.blocks} · ${t('resultStrikes')} ${best.counters}`
      : `${t('resultBlocks')} ${best.blocks} · ${t('resultCounters')} ${best.counters} · ${t('resultSurvived')} ${survivedLabel}`;
    resultBest.appendChild(bestStats);
  }

  setHidden(controlsEl, true);
  setHidden(hudEl, true);
  setHidden(swordHud, true);
  setHidden(swordCue, true);
  setHidden(swordCombo, true);
  setHidden(screenResult, false);
  screenResult.classList.remove('is-shown');
  void screenResult.offsetWidth;
  screenResult.classList.add('is-shown');
  // 失败结算时：仅当当前宿主支持激励视频且本局尚未复活过，才提供“看视频复活”（剑斗模式不接复活，含超时判负）
  const canRevive = !victory && !revivedThisRound && canShowRewardedAd() && !swordplayResult;
  setHidden(btnRevive, !canRevive);
  btnRevive.disabled = false;
  btnReviveLabel.textContent = t('reviveAd');
  setHidden(reviveNote, true);
  reviveNote.textContent = '';
  sfx.resultReveal(victory);
  maybeShowInterstitial();
}

/**
 * 失败结算后主动请求激励视频复活：只有完整观看（isEnded === true）才继续本局。
 * 中途关闭、加载失败或无填充时保持结算页并提示，不阻塞主流程。
 */
async function requestRevive(): Promise<void> {
  if (adPlaying || revivedThisRound || !canShowRewardedAd()) return;
  const before = engine.getSnapshot();
  if (before.phase !== 'result' || before.outcome !== 'defeat') return;
  btnRevive.disabled = true;
  btnReviveLabel.textContent = t('reviveAdLoading');
  setHidden(reviveNote, true);
  enterAdFreeze();
  let rewarded = false;
  try {
    rewarded = await showRewardedAd('revive');
  } catch {
    rewarded = false;
  }
  const after = engine.getSnapshot();
  if (!rewarded || after.phase !== 'result' || after.outcome !== 'defeat') {
    leaveAdFreeze();
    btnRevive.disabled = false;
    btnReviveLabel.textContent = t('reviveAd');
    if (!rewarded) {
      reviveNote.textContent = t('reviveFailed');
      setHidden(reviveNote, false);
    }
    return;
  }
  revivedThisRound = true;
  if (!engine.reviveFromDefeat()) {
    leaveAdFreeze();
    return;
  }
  // 画面与 HUD 从结算状态切回对局中（保留已坚持时间与得分）
  renderer.resetRound();
  leaveAdFreeze();
  paused = false;
  setHidden(screenResult, true);
  screenResult.classList.remove('is-shown');
  resultShown = false;
  resultTimer = -1;
  defeatStingTimer = -1;
  countdownGoTimer = 0;
  setHidden(countdownEl, true);
  setHidden(hudEl, false);
  setHidden(controlsEl, false);
  const snap = engine.getSnapshot();
  lastPhase = 'playing';
  lastTimerInt = Math.ceil(snap.duration);
  shownBlocks = snap.score.blocks;
  shownCounters = snap.score.counters;
  hudBlocks.textContent = String(shownBlocks);
  hudCounters.textContent = String(shownCounters);
  hudHintTimer = 0;
  hudHint.classList.remove('is-faded');
  hudTimer.classList.remove('is-urgent');
  updateTimerDom(snap);
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  triggerFlash('gold');
  notifyGameplayStart();
}

/** 广告播放期间冻结引擎、输入与音效；结束恢复。 */
function enterAdFreeze(): void {
  adPlaying = true;
  releaseInputs();
  sfx.setPaused(true);
}

function leaveAdFreeze(): void {
  adPlaying = false;
  lastFrame = performance.now();
  sfx.setPaused(paused);
}

/**
 * 结算后按频率请求一次插屏广告：每 2 局一次且间隔不少于 30 秒。
 * 广告展示期间冻结引擎与音效；请求失败、无库存或非平台环境时静默跳过。
 */
function maybeShowInterstitial(): void {
  completedRounds += 1;
  // GameDistribution：插屏（pre-roll / mid-roll）必须在用户手势里调用，改由开始 / 再来一局 / 回主菜单按钮触发
  if (getPlatformId() === 'gamedistribution') return;
  const now = Date.now();
  if (!shouldRequestInterstitial({ roundsCompleted: completedRounds, lastShownAt: lastInterstitialAt, now })) return;
  if (!canShowInterstitialAd()) return;
  lastInterstitialAt = now;
  if (getPlatformId() === 'y8' || getPlatformId() === 'gamemonetize') {
    // Y8 / GameMonetize：暂停与静音只能在 SDK 的 beforeAd / SDK_GAME_PAUSE 回调中执行（跳过广告时回调不触发）
    void showInterstitialAd({ onBeforeAd: enterAdFreeze, onAfterAd: leaveAdFreeze });
    return;
  }
  adPlaying = true;
  releaseInputs();
  sfx.setPaused(true);
  void showInterstitialAd().finally(leaveAdFreeze);
}

// ------------------------------------------------------------ 每帧 UI 更新

/** 把快照中的倒计时渲染到指定一组 DOM（经典 HUD 与剑斗 HUD 共用同一套时长/进度/最后 5 秒急促提示逻辑）。 */
function renderTimerInto(
  snapshot: GameSnapshot,
  valueEl: HTMLElement,
  fillEl: HTMLElement,
  timerEl: HTMLElement,
  barEl: HTMLElement | null,
): void {
  const remaining = Math.max(0, snapshot.remaining);
  const seconds = Math.max(0, Math.ceil(remaining - 0.0001));
  if (seconds !== lastTimerInt) {
    if (lastPhase === 'playing' && seconds < lastTimerInt && seconds <= 5 && seconds > 0) {
      sfx.urgentTick();
    }
    lastTimerInt = seconds;
  }
  valueEl.textContent = String(seconds);
  const progress = snapshot.duration > 0 ? Math.min(1, Math.max(0, remaining / snapshot.duration)) : 0;
  fillEl.style.width = `${(progress * 100).toFixed(2)}%`;
  timerEl.classList.toggle('is-urgent', snapshot.phase === 'playing' && remaining <= 5.0);
  barEl?.setAttribute('aria-valuemax', String(Math.round(snapshot.duration)));
  barEl?.setAttribute('aria-valuenow', String(seconds));
}

function updateTimerDom(snapshot: GameSnapshot): void {
  renderTimerInto(snapshot, timerValue, timerFill, hudTimer, hudTimer.querySelector<HTMLElement>('.hud__bar'));
}

function updateUi(rawDt: number, snapshot: GameSnapshot): void {
  const phase = snapshot.phase;
  // 对局内暂停按钮：仅倒计时 / 对局中显示（菜单、结算、暂停遮罩时隐藏）
  setHidden(pauseBtn, !(phase === 'playing' || phase === 'countdown'));

  if (phase === 'countdown') {
    const total = config.countdownMs / 1000;
    const remaining = Math.max(0, total - snapshot.phaseTime);
    const n = Math.max(1, Math.min(3, Math.ceil(remaining / (total / 3) - 0.0001)));
    if (n !== lastCountdownNumber) {
      lastCountdownNumber = n;
      countdownNumber.textContent = String(n);
      countdownNumber.classList.remove('is-go');
      retrigger(countdownNumber, 'is-pop');
      sfx.countdownTick(false);
    }
  } else if (phase === 'playing') {
    const sw = isSwordplay();
    if (lastPhase === 'countdown') {
      lastCountdownNumber = 0;
      countdownNumber.textContent = t('go');
      countdownNumber.classList.add('is-go');
      retrigger(countdownNumber, 'is-pop');
      countdownGoTimer = 0.72;
      setHidden(countdownEl, false);
      setHidden(hudEl, sw);
      setHidden(swordHud, !sw);
      setHidden(controlsEl, false);
      shownBlocks = 0;
      shownCounters = 0;
      hudBlocks.textContent = '0';
      hudCounters.textContent = '0';
      if (!sw) lastTimerInt = Math.ceil(snapshot.duration);
      hudHintTimer = 0;
      hudHint.classList.remove('is-faded');
      if (!sw) updateTimerDom(snapshot);
    }
    if (sw) {
      // 剑斗不计时、不显示倒计时：HUD 只显示 BOSS 血量与心数
      updateSwordHud(snapshot, rawDt);
    } else {
      updateTimerDom(snapshot);
      if (snapshot.score.blocks !== shownBlocks) {
        shownBlocks = snapshot.score.blocks;
        hudBlocks.textContent = String(shownBlocks);
        bumpHud('block');
      }
      if (snapshot.score.counters !== shownCounters) {
        shownCounters = snapshot.score.counters;
        hudCounters.textContent = String(shownCounters);
        bumpHud('counter');
      }
      hudHintTimer += rawDt;
      if (hudHintTimer > 5.5) hudHint.classList.add('is-faded');
    }
  } else if (phase === 'result') {
    if (lastPhase !== 'result') {
      notifyGameplayStop();
      resultTimer = snapshot.outcome === 'victory' ? 1.2 : 1.08;
      resultShown = false;
      countdownGoTimer = -1;
      setHidden(countdownEl, true);
      setHidden(controlsEl, true);
      setHidden(swordHud, true);
      setHidden(swordCue, true);
      setHidden(swordCombo, true);
      timerValue.textContent = '0';
      timerFill.style.width = '0%';
      hudTimer.classList.remove('is-urgent');
      releaseInputs();
    }
    if (!resultShown) {
      resultTimer -= rawDt;
      if (resultTimer <= 0) showResult();
    }
  }

  if (countdownGoTimer > 0 && phase === 'playing') {
    countdownGoTimer -= rawDt;
    if (countdownGoTimer <= 0) {
      setHidden(countdownEl, true);
      countdownNumber.classList.remove('is-pop');
    }
  }

  lastPhase = phase;
}

// ------------------------------------------------------------ 帧循环

let lastFrame = performance.now();
let rafId = 0;

function frame(now: number): void {
  rafId = requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;

  if (paused || debugFreeze || adPlaying) {
    renderer.renderOnly();
    return;
  }

  // 继续对局前的 3-2-1 准备倒计时：只播倒计时提示，不推进引擎 / 不扣计时
  if (resumeCountdown > 0) {
    resumeCountdown = Math.max(0, resumeCountdown - rawDt);
    const total = config.countdownMs / 1000;
    const n = Math.max(1, Math.min(3, Math.ceil(resumeCountdown / (total / 3) - 0.0001)));
    if (n !== resumeCountdownShown) {
      resumeCountdownShown = n;
      countdownNumber.textContent = String(n);
      countdownNumber.classList.remove('is-go');
      retrigger(countdownNumber, 'is-pop');
      sfx.countdownTick(false);
    }
    if (resumeCountdown > 0) {
      renderer.renderOnly();
      return;
    }
    // 准备倒计时结束：让 updateUi 按引擎当前阶段重新写入数字（开局 countdown 中暂停→继续时不会沿用旧数字）
    lastCountdownNumber = 0;
    if (engine.getSnapshot().phase === 'playing') {
      countdownNumber.textContent = t('go');
      countdownNumber.classList.add('is-go');
      retrigger(countdownNumber, 'is-pop');
      countdownGoTimer = 0.72;
    }
  }

  let simDt = rawDt;
  if (hitStop > 0) {
    hitStop = Math.max(0, hitStop - rawDt);
    simDt = 0;
  }

  if (defeatStingTimer > 0) {
    defeatStingTimer -= rawDt;
    if (defeatStingTimer <= 0) sfx.defeat();
  }

  engine.step(simDt);
  const events = engine.drainEvents();
  if (events.length > 0) handleEvents(events);

  const snapshot = engine.getSnapshot();
  renderer.update(simDt, snapshot);
  updateUi(rawDt, snapshot);
}

// ------------------------------------------------------------ 输入绑定

strikeBtn.addEventListener('pointerdown', (e) => {
  if (adPlaying) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  sfx.unlock();
  strikePointerId = e.pointerId;
  strikeBtn.classList.add('is-pressed');
  try {
    strikeBtn.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  if (engine.getSnapshot().phase === 'playing' && resumeCountdown === 0) {
    engine.pressThrust();
  } else {
    pulsePad(strikeBtn);
  }
});
const endStrike = (e: PointerEvent): void => {
  if (strikePointerId !== null && e.pointerId !== strikePointerId) return;
  strikePointerId = null;
  strikeBtn.classList.remove('is-pressed');
};
strikeBtn.addEventListener('pointerup', endStrike);
strikeBtn.addEventListener('pointercancel', endStrike);
strikeBtn.addEventListener('lostpointercapture', endStrike);
strikeBtn.addEventListener('click', (e) => {
  // 键盘 / 读屏器触发的 click（detail === 0）不会经过 pointerdown
  if (!adPlaying && e.detail === 0 && engine.getSnapshot().phase === 'playing' && resumeCountdown === 0) {
    engine.pressThrust();
    pulsePad(strikeBtn);
  }
});

blockBtn.addEventListener('pointerdown', (e) => {
  if (adPlaying) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  sfx.unlock();
  blockPointerId = e.pointerId;
  blockBtn.classList.add('is-pressed');
  try {
    blockBtn.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  if (engine.getSnapshot().phase === 'playing' && resumeCountdown === 0) {
    engine.pressShield();
  } else {
    pulsePad(blockBtn);
  }
});
const endBlock = (e: PointerEvent): void => {
  if (blockPointerId !== null && e.pointerId !== blockPointerId) return;
  blockPointerId = null;
  blockBtn.classList.remove('is-pressed');
};
blockBtn.addEventListener('pointerup', endBlock);
blockBtn.addEventListener('pointercancel', endBlock);
blockBtn.addEventListener('lostpointercapture', endBlock);
blockBtn.addEventListener('click', (e) => {
  // 键盘 / 读屏器触发的 click（detail === 0）不会经过 pointerdown
  if (!adPlaying && e.detail === 0 && engine.getSnapshot().phase === 'playing' && resumeCountdown === 0) {
    engine.pressShield();
    pulsePad(blockBtn);
  }
});

// ------------------------------------------------------------ 剑斗滑动输入（同向拖动化解）

const SWIPE_MIN_PX = 28;
// 起手键区决定用哪把武器：屏幕左半（短刀按钮一侧）= blade，右半（盾按钮一侧）= shield（键中心在 25% / 75%）
let swipePointer: { id: number; x: number; y: number; weapon: SwordplayWeapon; fired: boolean } | null = null;

/** 屏幕坐标位移 → 8 方向（屏幕 y 向下）。 */
function classifySwipe(dx: number, dy: number): SwordDirection {
  const angle = Math.atan2(dy, dx); // 0 = 右, +90° = 下
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return (['right', 'downRight', 'down', 'downLeft', 'left', 'upLeft', 'up', 'upRight'] as const)[index] as SwordDirection;
}

function swordInputActive(): boolean {
  // 暂停中与继续前的 3-2-1 准备倒计时期间都不接受滑窗输入（避免预输入换取免费化解）
  if (!isSwordplay() || paused || adPlaying || debugFreeze || resumeCountdown > 0) return false;
  return engine.getSnapshot().phase === 'playing';
}

window.addEventListener(
  'pointerdown',
  (e) => {
    if (!swordInputActive()) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target && target.closest('.screen, .music-btn, .pause-btn')) return;
    const weapon: SwordplayWeapon = e.clientX < window.innerWidth / 2 ? 'blade' : 'shield';
    swipePointer = { id: e.pointerId, x: e.clientX, y: e.clientY, weapon, fired: false };
  },
  { passive: true },
);
window.addEventListener(
  'pointermove',
  (e) => {
    if (!swipePointer || e.pointerId !== swipePointer.id || swipePointer.fired) return;
    if (!swordInputActive()) {
      swipePointer = null;
      return;
    }
    const dx = e.clientX - swipePointer.x;
    const dy = e.clientY - swipePointer.y;
    if (Math.hypot(dx, dy) < SWIPE_MIN_PX) return;
    swipePointer.fired = true;
    const weapon = swipePointer.weapon;
    sfx.unlock();
    swordEngine.swipe(classifySwipe(dx, dy), weapon);
  },
  { passive: true },
);
const endSwipePointer = (e: PointerEvent): void => {
  if (swipePointer && e.pointerId === swipePointer.id) swipePointer = null;
};
window.addEventListener('pointerup', endSwipePointer);
window.addEventListener('pointercancel', endSwipePointer);

/** 剑斗模式键盘化解（仅作调试 / 可访问性 / 自动化回退，不在界面展示）：左手 Q/W/E = 短刀（剑招），右手方向键 = 盾牌（盾招）。 */
const SWORD_KEY_SWIPE: Record<string, { direction: SwordDirection; weapon: SwordplayWeapon }> = {
  q: { direction: 'upLeft', weapon: 'blade' },
  Q: { direction: 'upLeft', weapon: 'blade' },
  w: { direction: 'up', weapon: 'blade' },
  W: { direction: 'up', weapon: 'blade' },
  e: { direction: 'upRight', weapon: 'blade' },
  E: { direction: 'upRight', weapon: 'blade' },
  ArrowLeft: { direction: 'left', weapon: 'shield' },
  ArrowRight: { direction: 'right', weapon: 'shield' },
  ArrowDown: { direction: 'down', weapon: 'shield' },
};

controlsEl.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

btnStart.addEventListener('click', () => startRound());
btnMusic.addEventListener('click', () => toggleMusic());
btnRetry.addEventListener('click', () => startRound());
btnHome.addEventListener('click', () => goHome());
btnRevive.addEventListener('click', () => void requestRevive());
// 暂停遮罩只响应明确按钮（点背景不再恢复，避免误触）
pauseBtn.addEventListener('click', () => {
  const phase = engine.getSnapshot().phase;
  if (adPlaying || paused || (phase !== 'playing' && phase !== 'countdown')) return;
  sfx.unlock();
  sfx.click();
  pauseGame(true, true);
});
btnResume.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  sfx.click();
  resumeGame();
});
btnPauseRestart.addEventListener('click', (e) => {
  e.stopPropagation();
  sfx.unlock();
  sfx.click();
  restartFromPause();
});
btnPauseHome.addEventListener('click', (e) => {
  e.stopPropagation();
  backToMenuFromPause();
});

for (const btn of diffButtons) {
  btn.addEventListener('click', () => {
    const id = btn.dataset.difficulty;
    if (!isDifficultyId(id)) return;
    selectDifficulty(id);
    // 选完难度后移走焦点，下一次按 Enter 就直接开始守夜
    btn.blur();
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const idx = DIFFICULTY_ORDER.indexOf(currentDifficulty);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const nextId = DIFFICULTY_ORDER[(idx + delta + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length];
    selectDifficulty(nextId);
    diffButtons.find((b) => b.dataset.difficulty === nextId)?.focus();
  });
}

for (const btn of durationButtons) {
  btn.addEventListener('click', () => {
    const sec = Number(btn.dataset.duration);
    if (!isDurationOption(sec)) return;
    selectDuration(sec);
    // 选完时长后移走焦点，下一次按 Enter 就直接开始守夜
    btn.blur();
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const idx = DURATION_OPTIONS.indexOf(currentDurationSec);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const nextSec = DURATION_OPTIONS[(idx + delta + DURATION_OPTIONS.length) % DURATION_OPTIONS.length];
    selectDuration(nextSec);
    durationButtons.find((b) => Number(b.dataset.duration) === nextSec)?.focus();
  });
}

for (const btn of modeButtons) {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode;
    if (!isGameMode(mode)) return;
    selectMode(mode);
    // 选完模式后移走焦点，下一次按 Enter 就直接开始守夜
    btn.blur();
  });
  btn.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    const idx = GAME_MODES.indexOf(currentMode);
    const delta = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : -1;
    const nextMode = GAME_MODES[(idx + delta + GAME_MODES.length) % GAME_MODES.length];
    selectMode(nextMode);
    modeButtons.find((b) => b.dataset.mode === nextMode)?.focus();
  });
}

window.addEventListener('keydown', (e) => {
  if (adPlaying) return;
  const phase = engine.getSnapshot().phase;

  if (paused) {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      e.preventDefault();
      resumeGame();
    }
    return;
  }

  // 键盘 P 暂停 / Esc 暂停（暂停后 P 或 Esc 继续；Enter / 空格也可继续）
  if ((phase === 'playing' || phase === 'countdown') && (e.key === 'p' || e.key === 'P' || e.key === 'Escape')) {
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    pauseGame(true, true);
    return;
  }

  if (phase === 'menu') {
    if (e.key === 'Enter' || e.key === ' ') {
      // 如果焦点正好在可见按钮上，交给浏览器原生 click 激活（例如 Tab 到开始按钮）
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && screenMenu.contains(active)) return;
      e.preventDefault();
      startRound();
    }
    return;
  }

  if (phase === 'result') {
    if (e.key === 'Escape') {
      if (resultShown) goHome();
      return;
    }
    if (resultShown && (e.key === 'Enter' || e.key === ' ')) {
      const active = document.activeElement;
      if (active instanceof HTMLButtonElement && screenResult.contains(active)) return;
      e.preventDefault();
      startRound();
    }
    return;
  }

  if (phase !== 'playing') return;

  // 继续前的 3-2-1 准备倒计时期间不接受攻击/化解按键（P/Esc 暂停已在上面处理）
  if (resumeCountdown > 0) return;

  if (isSwordplay()) {
    const keySwipe = SWORD_KEY_SWIPE[e.key];
    if (keySwipe) {
      e.preventDefault();
      if (e.repeat) return;
      sfx.unlock();
      swordEngine.swipe(keySwipe.direction, keySwipe.weapon);
      return;
    }
    if (e.key === 'j' || e.key === 'J') {
      e.preventDefault();
      if (e.repeat) return;
      sfx.unlock();
      swordEngine.pressThrust();
      pulsePad(strikeBtn);
      return;
    }
    if (e.key === 'k' || e.key === 'K' || e.key === ' ') {
      e.preventDefault();
      if (e.repeat) return;
      sfx.unlock();
      swordEngine.pressShield();
      pulsePad(blockBtn);
      return;
    }
    return;
  }

  if (KEY_STRIKE.has(e.key)) {
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    engine.pressThrust();
    pulsePad(strikeBtn);
    return;
  }
  if (KEY_BLOCK.has(e.key)) {
    e.preventDefault();
    if (e.repeat) return;
    sfx.unlock();
    engine.pressShield();
    pulsePad(blockBtn);
  }
});

window.addEventListener('blur', () => {
  releaseInputs();
});

// ------------------------------------------------------------ 视口变化

let resizeScheduled = false;
function scheduleResize(): void {
  if (resizeScheduled) return;
  resizeScheduled = true;
  requestAnimationFrame(() => {
    resizeScheduled = false;
    renderer.resize();
  });
}
window.addEventListener('resize', scheduleResize);
window.addEventListener('orientationchange', scheduleResize);
if (typeof ResizeObserver !== 'undefined') {
  const ro = new ResizeObserver(() => scheduleResize());
  ro.observe(document.documentElement);
}

// ------------------------------------------------------------ 平台生命周期 / 静音

function setupPlatformLifecycle(): void {
  registerPlatformLifecycle({
    onPause: () => pauseGame(false),
    onResume: () => {
      // 仅自动暂停（切后台/失焦）在回来时自动恢复；玩家主动点的暂停保持到玩家点继续 / 按 P / Esc
      if (paused && !pauseByUser) resumeGame();
    },
    onAudioChange: (enabled) => sfx.setEnabled(enabled),
  });
  // GameMonetize / GameDistribution 宿主会在广告前派发 SDK_GAME_PAUSE，需要从启动时就注册暂停/恢复钩子
  setPlatformAdHooks({ onBeforeAd: enterAdFreeze, onAfterAd: leaveAdFreeze });

  const pauseOnLeave = (): void => {
    const phase = engine.getSnapshot().phase;
    if (!paused && !adPlaying && (phase === 'playing' || phase === 'countdown')) pauseGame(true);
  };
  // Y8 / CrazyGames 没有平台暂停回调（或门户内仍会失焦），统一监听标签页隐藏与窗口失焦
  const manualFocusPause =
    getPlatformId() === 'y8' ||
    getPlatformId() === 'crazygames' ||
    !isPlatformHostEnv();
  if (manualFocusPause) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseOnLeave();
      else sfx.unlock();
    });
    window.addEventListener('blur', pauseOnLeave);
  }
}

window.addEventListener('error', () => logHealthError());

// ------------------------------------------------------------ 启动

async function boot(): Promise<void> {
  await initPlatform();
  setupPlatformLifecycle();

  // 加载屏已经可见：先通知平台首帧
  notifyFirstFrameReady();

  // 从 ./i18n.json 加载当前打包方式的文本配置（缺失时回退英文）
  await loadLocaleConfig();

  currentDifficulty = loadDifficultyPref();
  currentDurationSec = loadDurationPref();
  currentMode = loadModePref();
  syncEngineForMode();
  musicEnabled = loadMusicPref();
  sfx.setMusicEnabled(musicEnabled);
  applyRuntimeConfig();
  applyI18n();

  // 等两帧，确保加载屏与首帧场景都真正画出来
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      setHidden(screenLoading, true);
      setHidden(screenMenu, false);
      void notifyGameReady();
    });
  });
}

// 调试 / 自动化测试入口
function buildTimeline(spec: Array<{ type: AttackType; startAt: number }>): AttackEvent[] {
  return spec.map((item, index) => {
    const sword = isSwordplay();
    const windup = (sword
      ? config.swordplay.windupMs
      : item.type === 'thrust'
        ? config.enemy.thrustWindupMs
        : config.enemy.chopWindupMs) / 1000;
    const recovery = (sword
      ? config.swordplay.recoveryMs
      : item.type === 'thrust'
        ? config.enemy.thrustRecoveryMs
        : config.enemy.chopRecoveryMs) / 1000;
    const hitAt = item.startAt + windup;
    return { index, type: item.type, startAt: item.startAt, hitAt, endAt: hitAt + recovery, windup, recovery };
  });
}

window.__daodun = {
  get engine() {
    return engine;
  },
  renderer,
  sfx,
  config,
  startRound: () => startRound(),
  debugPlay: (spec) => startRound(buildTimeline(spec)),
  setFreeze: (freeze: boolean) => {
    debugFreeze = freeze;
    lastFrame = performance.now();
  },
  getDifficulty: () => currentDifficulty,
  selectDifficulty: (id: DifficultyId, silent = true) => selectDifficulty(id, { silent, persist: false }),
  getDuration: () => currentDurationSec,
  selectDuration: (sec: DurationSec, silent = true) => selectDuration(sec, { silent, persist: false }),
  getMode: () => currentMode,
  selectMode: (mode: GameMode, silent = true) => selectMode(mode, { silent, persist: false }),
  swipe: (dir: SwordDirection, weapon: SwordplayWeapon = 'blade') => swordEngine.swipe(dir, weapon),
  swordTap: (kind: 'slash' | 'bash') => {
    if (kind === 'slash') swordEngine.pressThrust();
    else swordEngine.pressShield();
  },
  getPauseState: () => ({ paused, pauseByUser, resumeCountdown, overlayVisible: !screenPause.classList.contains('is-hidden') }),
  getMusicEnabled: () => musicEnabled,
  getAudioState: () => ({ state: sfx.contextState, bars: sfx.scheduledBars, unlocked: sfx.isUnlocked, music: sfx.isMusicRunning }),
  goHome,
  pauseGame,
  resumeGame,
  getSnapshot: () => engine.getSnapshot(),
  getTimeline: () => engine.getTimeline(),
  getAdState: () => ({ adPlaying, completedRounds, lastInterstitialAt, revivedThisRound }),
  getPlatformInfo: () => ({
    platform: getPlatformId(),
    adsConfigured: canShowInterstitialAd(),
    rewardedConfigured: canShowRewardedAd(),
  }),
};

requestAnimationFrame(frame);
void boot();
