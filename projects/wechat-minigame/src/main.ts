/**
 * 刀盾狗 · 暗夜拼刀 —— 微信小游戏入口。
 * 玩法逻辑复用主项目 src/game（240Hz 判定引擎 / 时间线 / 难度时长），渲染复用 three r160 场景与 Canvas UI，
 * 平台能力走微信小游戏 wx API（分享 / 广告 / 本地存档 / 触摸 / 生命周期）。
 */
import './platform/env';
import * as THREE from 'three';
import { DEFAULT_CONFIG, type GameConfig } from '../../game/src/config';
import { GameEngine } from '../../game/src/game/engine';
import { SwordplayEngine } from '../../game/src/game/swordplay';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DURATION_OPTIONS,
  DIFFICULTY_ORDER,
  GAME_MODES,
  SWORDPLAY_HP_TIERS,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
  isGameMode,
  swordplayEnemyHpFor,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from '../../game/src/game/difficulty';
import { createRng, randomSeed } from '../../game/src/game/rng';
import { extendSwordplayTimeline, generateFrenzyTimeline, generateSwordplayTimeline, generateTimeline } from '../../game/src/game/timeline';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from '../../game/src/game/types';
import type { AttackEvent, AttackType, EngineEvent, GameSnapshot, HitReason, LossReason, Phase, SwordDirection, SwordplayWeapon } from '../../game/src/game/types';
import { shouldRequestInterstitial } from '../../game/src/platform/ads';
import { WxAudioPlayer } from './audio/audio';
import { WxBgm } from './audio/bgm';
import { WechatAds, readAdConfig } from './platform/ads';
import { getGlobal, getMainCanvas, getViewport, refreshViewport } from './platform/env';
import {
  PageLinkController,
  RECOMMEND_OPENLINK,
  RECOMMEND_SHOW_DELAY_SEC,
  readUpdateReminderAccepted,
  requestUpdateReminder,
  showToast,
  supportsUpdateReminder,
} from './platform/growth';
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
import { RESUME_COUNTDOWN_SEC, resumeCountdownNumber } from './ui/pause';
import { SWIPE_MIN_DESIGN, classifySwipe, weaponForSide } from './ui/swipe';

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
const bgm = new WxBgm(wxLike);
const store = new GameStore(createWxStorage(wxLike));
const ads = new WechatAds(wxLike, readAdConfig());
const feedback = new Feedback();

// 免费增长小能力（1.0.5）：朋友推荐组件 / 游戏更新提醒（长期订阅）/ 游戏圈入口
const GAME_CLUB_OPENLINK: string = (() => {
  try {
    return typeof __WX_GAME_CLUB_OPENLINK__ === 'string' ? __WX_GAME_CLUB_OPENLINK__.trim() : '';
  } catch {
    return '';
  }
})();
const recommend = new PageLinkController(wxLike, RECOMMEND_OPENLINK);
const gameClub = new PageLinkController(wxLike, GAME_CLUB_OPENLINK);
const updateReminderSupported = supportsUpdateReminder(wxLike);
let updateReminderAccepted = false;
/** 最近一次请求「游戏更新提醒」的结果（诊断 / e2e 用）：accept | reject | ban | unsupported | error | ''（未请求过）。 */
let lastReminderResult = '';
/**
 * 「更新提醒」按钮按下的触点 id：微信「点击行为限制」（官方文档「点击行为限制」）规定
 * wx.requestSubscribeSystemMessage 只能在 wx.onTouchEnd 回调里调用（在 onTouchStart 里调会 fail：
 * require user interaction (only in touchend event)），所以按下只记触点，抬手时仍是同一次点击才调起订阅。
 */
let pendingRemindTouchId: number | null = null;
/** 结算高光时刻（胜利 / 新纪录）待拉起朋友推荐组件；同一局只拉一次。 */
let recommendPending = false;
let recommendShownThisRound = false;

const config: GameConfig = applyRoundOptions(DEFAULT_CONFIG, DEFAULT_DIFFICULTY, DEFAULT_DURATION_SEC);
const classicEngine = new GameEngine(config);
const swordEngine = new SwordplayEngine(config);
let engine: GameEngine | SwordplayEngine = classicEngine;

function isSwordplay(): boolean {
  return currentMode === 'swordplay';
}

function syncEngineForMode(): void {
  engine = isSwordplay() ? swordEngine : classicEngine;
}

let currentMode: GameMode = store.loadModePref();
let currentDifficulty: DifficultyId = store.loadDifficultyPref();
let currentDurationSec: DurationSec = store.loadDurationPref();
let musicEnabled: boolean = store.loadMusicPref();
bgm.setEnabled(musicEnabled);

/** 首次用户手势解锁全部声音：MP3 音效池 + WebAudio 程序化 BGM。 */
function unlockAudio(): void {
  audio.unlock();
  bgm.unlock();
}

/** 暂停/恢复/切后台时音效与 BGM 一起跟随。 */
function setAudioPaused(pausedNow: boolean): void {
  audio.setPaused(pausedNow);
  bgm.setPaused(pausedNow);
}

/** 菜单底部「♪ 配乐 开/关」：切换 BGM 并持久化到 daodun-dog.music。 */
function toggleMusic(): void {
  musicEnabled = !musicEnabled;
  bgm.setEnabled(musicEnabled);
  unlockAudio();
  audio.click();
  store.saveMusicPref(musicEnabled);
}

const MODE_IDS: readonly GameMode[] = GAME_MODES;
const DIFF_IDS: readonly DifficultyId[] = DIFFICULTY_ORDER;
const DURATIONS: readonly DurationSec[] = DURATION_OPTIONS;

function applyRuntimeConfig(): void {
  const next = applyRoundOptions(DEFAULT_CONFIG, currentDifficulty, currentDurationSec, currentMode);
  Object.assign(config, next, { enemy: next.enemy, player: { ...next.player }, frenzy: next.frenzy, swordplay: { ...next.swordplay } });
}

// ------------------------------------------------------------ 安全区与布局（胶囊 + banner 避让）

function bannerRawRect(): RawRect | null {
  const r = ads.getBannerRect();
  if (!r) return null;
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
}

let safeLayout: SafeLayout = snapshotToSafeLayout(getSafeSnapshot(wxLike, bannerRawRect()));
let currentLayout: UiLayout = computeLayout(safeLayout, { remind: updateReminderSupported, club: !!GAME_CLUB_OPENLINK });

function rebuildLayout(): void {
  safeLayout = snapshotToSafeLayout(getSafeSnapshot(wxLike, bannerRawRect()));
  currentLayout = computeLayout(safeLayout, { remind: updateReminderSupported, club: !!GAME_CLUB_OPENLINK });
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
/** 点「继续」后的短暂准备倒计时（秒）：> 0 时仍冻结引擎/音效，归零才真正恢复对局。 */
let resumeCountdown = 0;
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
/** 剑斗滑动化解：当前按下的手指（起手侧决定武器，朝箭头方向拖动超过阈值触发一次化解）。 */
let swipePointer: { id: number; x: number; y: number; weapon: SwordplayWeapon; fired: boolean } | null = null;

function releaseInputs(): void {
  strikePointers.clear();
  blockPointers.clear();
  strikePressed = false;
  blockPressed = false;
  swipePointer = null;
}

// ------------------------------------------------------------ 模式 / 难度 / 时长选择

function selectMode(mode: GameMode, opts: { silent?: boolean; persist?: boolean } = {}): void {
  if (!isGameMode(mode)) return;
  if (currentMode !== mode) {
    currentMode = mode;
    applyRuntimeConfig();
    syncEngineForMode();
    if (opts.persist !== false) store.saveModePref(mode);
  }
  if (!opts.silent) {
    unlockAudio();
    audio.click();
  }
}

function selectDifficulty(id: DifficultyId, opts: { silent?: boolean; persist?: boolean } = {}): void {
  if (!isDifficultyId(id)) return;
  if (currentDifficulty !== id) {
    currentDifficulty = id;
    applyRuntimeConfig();
    if (opts.persist !== false) store.saveDifficultyPref(id);
  }
  if (!opts.silent) {
    unlockAudio();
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
    unlockAudio();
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
  recommendPending = false;
  recommendShownThisRound = false;
}

function startRound(customTimeline?: AttackEvent[]): void {
  if (adPlaying) return;
  // 从暂停页「重新开始」进入时也要恢复被暂停音效（否则整局静音，含被击败音）
  setAudioPaused(false);
  unlockAudio();
  audio.click();
  releaseInputs();
  clearRoundUi();
  revivedThisRound = false;
  paused = false;
  pauseNeedsGesture = false;
  resumeCountdown = 0;
  lastTimerInt = Math.ceil(config.roundDurationMs / 1000);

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
  lastPhase = 'countdown';
  ads.hideBanner();
}

function goHome(): void {
  if (adPlaying) return;
  // 从暂停页「回主菜单」进入时恢复被暂停音效（否则回菜单后点按/下一局都没声）
  setAudioPaused(false);
  unlockAudio();
  audio.click();
  releaseInputs();
  clearRoundUi();
  revivedThisRound = false;
  engine.resetToMenu();
  renderer.resetRound();
  paused = false;
  pauseNeedsGesture = false;
  resumeCountdown = 0;
  lastPhase = 'menu';
}

function pauseGame(needsGesture: boolean): void {
  if (paused || adPlaying) return;
  const phase = engine.getSnapshot().phase;
  if (phase !== 'playing' && phase !== 'countdown') return;
  paused = true;
  pauseNeedsGesture = needsGesture;
  resumeCountdown = 0;
  releaseInputs();
  setAudioPaused(true);
}

function resumeGame(): void {
  if (!paused) return;
  paused = false;
  pauseNeedsGesture = false;
  resumeCountdown = 0;
  setAudioPaused(false);
  lastFrame = performance.now();
}

/** 暂停页点「继续」：先走 1.5s 准备倒计时（3 → 2 → 1），期间对局仍冻结、不计时，结束才恢复。 */
function requestResume(): void {
  if (!paused || resumeCountdown > 0 || adPlaying) return;
  unlockAudio();
  audio.click();
  resumeCountdown = RESUME_COUNTDOWN_SEC;
}

// ------------------------------------------------------------ 事件反馈

const CALLOUT_KEY: Record<HitReason, 'calloutImpaled' | 'calloutShieldBroken' | 'calloutSliced'> = {
  impaled: 'calloutImpaled',
  shield_broken: 'calloutShieldBroken',
  sliced: 'calloutSliced',
};

function spawnCallout(kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash', textValue: string, world: [number, number, number]): void {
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
        // 蓄力音时长跟随当前难度（经典/狂暴按难度倍率；剑斗前摇在 config.swordplay 中已按难度缩放）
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
      case 'sword_parry':
        if (ev.grade === 'perfect') {
          hitStop = Math.max(hitStop, 0.07);
          audio.counter();
          feedback.flash('gold');
          spawnCallout('perfect', t('calloutPerfect'), [0, 1.55, LAYOUT.clashZ - 0.25]);
          vibrateShort(wxLike);
        } else {
          hitStop = Math.max(hitStop, 0.04);
          audio.block();
          feedback.flash('cyan');
          spawnCallout('block', t('calloutBlock'), [0.22, 1.48, LAYOUT.clashZ - 0.25]);
          vibrateShort(wxLike);
        }
        break;
      case 'sword_swipe_whiff':
        if (ev.wrong) audio.whiff();
        break;
      case 'enemy_staggered':
        // 硬直开启提示音由 sword_parry(perfect) 的 counter 音承担
        break;
      case 'sword_combo_hit':
        // 玩家主动出击命中：顿帧 + 金色闪光 + 敌人头顶 +1 飘字（不触发红屏/受击震动）
        hitStop = Math.max(hitStop, ev.kind === 'bash' ? 0.05 : 0.034);
        audio.playerThrust();
        feedback.flash('gold');
        spawnCallout('slash', `+${ev.damage}`, [0, 1.25, LAYOUT.enemyZ + 0.35]);
        vibrateShort(wxLike);
        break;
      case 'sword_damage':
        audio.hit(ev.reason);
        feedback.flash('red');
        feedback.damage();
        spawnCallout('hit', t('calloutHit'), [0, 1.25, LAYOUT.playerZ - 0.15]);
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
  const modeAtResult = currentMode;
  const swordplayResult = modeAtResult === 'swordplay';
  // 剑斗至死方休（不计时、无超时判负）：结算第三格改为「打掉血量 / BOSS 总血量」
  const swordExtra = r.swordplay;
  const bloodDealt = swordExtra ? swordExtra.damageDealt : 0;
  const bloodMax = swordExtra ? swordExtra.enemyMaxHp : SWORDPLAY_HP_TIERS[currentDurationSec];
  const { best, improved } = store.recordResult(
    currentDifficulty,
    currentDurationSec,
    {
      blocks: r.score.blocks,
      counters: r.score.counters,
      survivedMs: r.survivedMs,
      victory,
    },
    modeAtResult,
  );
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
    mode: modeAtResult,
    bloodDealt,
    bloodMax,
    age: 0,
  };
  // 剑斗模式不接激励复活（含超时判负）
  reviveAvailable = !victory && !revivedThisRound && ads.canShowRewarded() && modeAtResult !== 'swordplay';
  reviveLoading = false;
  reviveNote = null;
  releaseInputs();
  audio.resultReveal(victory);
  const interstitialShown = maybeShowInterstitial();
  // 高光时刻（胜利 / 新纪录）待拉起「朋友推荐组件」：同一局只拉一次；本局已弹插屏则不叠加
  recommendPending = (victory || improved) && !interstitialShown && !recommendShownThisRound && recommend.supported && !adPlaying;
}

/** 广告播放期间冻结引擎、输入与音效；结束恢复。 */
function enterAdFreeze(): void {
  adPlaying = true;
  releaseInputs();
  setAudioPaused(true);
  ads.hideBanner();
}

function leaveAdFreeze(): void {
  adPlaying = false;
  lastFrame = performance.now();
  setAudioPaused(paused);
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
  resumeCountdown = 0;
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

/** 结算后按频率请求一次插屏广告：每 2 局一次且间隔 ≥ 30 秒（复用主项目策略）。返回是否触发了插屏。 */
function maybeShowInterstitial(): boolean {
  completedRounds += 1;
  const now = Date.now();
  if (!shouldRequestInterstitial({ roundsCompleted: completedRounds, lastShownAt: lastInterstitialAt, now })) return false;
  if (!ads.canShowInterstitial()) return false;
  lastInterstitialAt = now;
  enterAdFreeze();
  void ads.showInterstitial().finally(() => leaveAdFreeze());
  return true;
}

// ------------------------------------------------------------ 免费增长小能力（1.0.5）

/**
 * 菜单底部「更新提醒」：点击即调起长期订阅（游戏更新提醒）；已订阅时只提示。
 * 必须在 wx.onTouchEnd 回调里调用（见 pendingRemindTouchId 注释）。
 */
function onUpdateReminderTap(): void {
  if (!updateReminderSupported) return;
  unlockAudio();
  audio.click();
  if (updateReminderAccepted) {
    showToast(wxLike, t('remindAlreadyToast'));
    return;
  }
  void requestUpdateReminder(wxLike).then((res) => {
    lastReminderResult = res;
    if (res === 'accept') {
      updateReminderAccepted = true;
      showToast(wxLike, t('remindDoneToast'));
    } else if (res === 'reject') {
      showToast(wxLike, t('remindRejectToast'));
    } else {
      // ban / error / unsupported（含 fail 回调：主开关关闭 20004、无法展示 UI 10005、非 touchend 调用等）也给提示，不再静默无反应
      showToast(wxLike, t('remindFailToast'));
    }
  });
}

/** 抬手时确认这次触摸仍然落在「更新提醒」按钮上（菜单里、未暂停/未播广告）才调起订阅。 */
function tapUpdateReminderAt(x: number, y: number): void {
  if (!visible || adPlaying || paused) return;
  if (engine.getSnapshot().phase !== 'menu') return;
  const menu = currentLayout.menu;
  if (menu.remindVisible && hitUiRect(menu.remind, x, y)) onUpdateReminderTap();
}

/** 菜单底部「游戏圈」：用后台配置的 openlink 拉起游戏圈首页（未配置 openlink 时入口不显示）。 */
function onGameClubTap(): void {
  if (!GAME_CLUB_OPENLINK) return;
  unlockAudio();
  audio.click();
  void gameClub.show();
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
    if (snapshot.duration > 0) {
      const remaining = Math.max(0, snapshot.remaining);
      const seconds = Math.max(0, Math.ceil(remaining - 0.0001));
      if (seconds !== lastTimerInt) {
        if (lastPhase === 'playing' && seconds < lastTimerInt && seconds <= 5 && seconds > 0) audio.urgentTick();
        lastTimerInt = seconds;
      }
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
  mode: currentMode,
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
  musicEnabled: true,
  updateReminderAccepted: false,
  paused: false,
  resumeCountdown: 0,
  revive: { available: false, loading: false, note: null },
  timeNow: 0,
};

function buildUi(now: number): UiState {
  const snapshot = engine.getSnapshot();
  uiState.phase = snapshot.phase;
  uiState.layout = currentLayout;
  uiState.mode = currentMode;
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
  uiState.musicEnabled = musicEnabled;
  uiState.updateReminderAccepted = updateReminderAccepted;
  uiState.paused = paused;
  uiState.resumeCountdown = resumeCountdown;
  uiState.revive = { available: reviveAvailable, loading: reviveLoading, note: reviveNote };
  uiState.timeNow = now;
  return uiState;
}

// ------------------------------------------------------------ 输入处理（720×1560 设计坐标）

function pointerDown(x: number, y: number, id: number): void {
  if (!visible || adPlaying) return;
  unlockAudio();
  if (paused) {
    // 准备倒计时期间不响应点击；遮罩页只认明确按钮（继续 / 重新开始 / 回主菜单），避免误触恢复
    if (resumeCountdown > 0) return;
    const p = currentLayout.pause;
    if (hitUiRect(p.resume, x, y)) {
      requestResume();
      return;
    }
    if (hitUiRect(p.restart, x, y)) {
      startRound();
      return;
    }
    if (hitUiRect(p.home, x, y)) {
      goHome();
      return;
    }
    return;
  }
  const snapshot = engine.getSnapshot();
  if (snapshot.phase === 'menu') {
    const menu = currentLayout.menu;
    if (menu.remindVisible && hitUiRect(menu.remind, x, y)) {
      // 订阅接口只能在 wx.onTouchEnd 回调中调用：按下只记触点，抬手（pointerUp）仍是这次点击才调起
      pendingRemindTouchId = id;
      return;
    }
    if (menu.clubVisible && hitUiRect(menu.club, x, y)) {
      onGameClubTap();
      return;
    }
    if (hitUiRect(menu.music, x, y)) {
      toggleMusic();
      return;
    }
    for (let i = 0; i < MODE_IDS.length; i++) {
      if (hitUiRect(menu.modeButtons[i], x, y)) {
        selectMode(MODE_IDS[i]);
        return;
      }
    }
    // 三种模式（经典 / 狂暴 / 剑斗）都可切换难度与时长（默认普通 + 30s）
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
  // 暂停按钮优先命中：点击即暂停，不创建剑斗滑动指针（不会误判为化解/挥空）
  if (hitUiRect(g.pause, x, y)) {
    pauseGame(false);
    return;
  }
  if (isSwordplay()) {
    // 剑斗：起手侧决定武器（左半 = 短刀 / 右半 = 盾牌），朝箭头方向拖动化解；点按左右键 = 硬直内攻击（短刀/盾击）
    const safe = currentLayout.safe;
    const onStrike = hitCircle(g.strike, x, y);
    const onBlock = hitCircle(g.block, x, y);
    const side = weaponForSide(x, safe.x, safe.w);
    swipePointer = { id, x, y, weapon: onStrike ? 'blade' : onBlock ? 'shield' : side, fired: false };
    if (onStrike) {
      strikePointers.add(id);
      strikePressed = true;
      swordEngine.pressThrust();
    } else if (onBlock) {
      blockPointers.add(id);
      blockPressed = true;
      swordEngine.pressShield();
    }
    return;
  }
  if (hitCircle(g.strike, x, y)) {
    strikePointers.add(id);
    strikePressed = true;
    engine.pressThrust();
    return;
  }
  if (hitCircle(g.block, x, y)) {
    // 点按举盾：一次点按触发一次举盾动作（抬盾 → 举盾 → 落盾）；判定全量（整段动作都算格挡），
    // 按住不放也只算一次，不再持续举盾（主项目 66359e3 起）。
    blockPointers.add(id);
    blockPressed = true;
    engine.pressShield();
  }
}

function pointerMove(x: number, y: number, id: number): void {
  if (!swipePointer || swipePointer.id !== id || swipePointer.fired) return;
  if (!isSwordplay() || paused || adPlaying || engine.getSnapshot().phase !== 'playing') {
    swipePointer = null;
    return;
  }
  const dx = x - swipePointer.x;
  const dy = y - swipePointer.y;
  if (Math.hypot(dx, dy) < SWIPE_MIN_DESIGN) return;
  swipePointer.fired = true;
  swordEngine.swipe(classifySwipe(dx, dy), swipePointer.weapon);
}

function pointerUp(x: number, y: number, id: number): void {
  if (pendingRemindTouchId === id) {
    pendingRemindTouchId = null;
    tapUpdateReminderAt(x, y);
  }
  if (swipePointer && swipePointer.id === id) swipePointer = null;
  if (strikePointers.delete(id)) strikePressed = strikePointers.size > 0;
  if (blockPointers.delete(id)) blockPressed = blockPointers.size > 0;
}

function pointerCancel(id: number): void {
  if (pendingRemindTouchId === id) pendingRemindTouchId = null;
  if (swipePointer && swipePointer.id === id) swipePointer = null;
  strikePointers.delete(id);
  blockPointers.delete(id);
  strikePressed = strikePointers.size > 0;
  blockPressed = blockPointers.size > 0;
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
    if (paused && !adPlaying && resumeCountdown > 0) {
      const before = resumeCountdownNumber(resumeCountdown);
      resumeCountdown = Math.max(0, resumeCountdown - rawDt);
      if (resumeCountdown <= 0) {
        resumeGame();
      } else if (resumeCountdownNumber(resumeCountdown) !== before) {
        audio.countdownTick(false);
      }
    }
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
    // 高光时刻拉起朋友推荐组件：等结算淡入结束（0.55s），且不在广告/暂停/后台时
    if (recommendPending && !adPlaying && !paused && resultAge >= RECOMMEND_SHOW_DELAY_SEC) {
      recommendPending = false;
      recommendShownThisRound = true;
      void recommend.show();
    }
  }
  const ui = buildUi(now);
  hud.draw(ui);
  hud.composite(renderer.renderer);
}

// ------------------------------------------------------------ 调试 / 自动化测试入口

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

function attachDebug(): void {
  const api = {
    get engine() {
      return engine;
    },
    get classicEngine() {
      return classicEngine;
    },
    get swordEngine() {
      return swordEngine;
    },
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
    getMode: () => currentMode,
    selectMode: (mode: GameMode, silent = true) => selectMode(mode, { silent, persist: false }),
    swipe: (dir: SwordDirection, weapon: SwordplayWeapon = 'blade') => swordEngine.swipe(dir, weapon),
    swordTap: (kind: 'slash' | 'bash') => {
      if (kind === 'slash') swordEngine.pressThrust();
      else swordEngine.pressShield();
    },
    getDifficulty: () => currentDifficulty,
    getDurationSec: () => currentDurationSec,
    selectDifficulty: (id: DifficultyId, silent = true) => selectDifficulty(id, { silent, persist: false }),
    selectDuration: (sec: DurationSec, silent = true) => selectDuration(sec, { silent, persist: false }),
    goHome: () => goHome(),
    pauseGame: (needsGesture = true) => pauseGame(needsGesture),
    resumeGame: () => resumeGame(),
    requestResume: () => requestResume(),
    getResumeCountdown: () => resumeCountdown,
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
    getMusicEnabled: () => musicEnabled,
    getMusicState: () => ({ enabled: musicEnabled, unlocked: bgm.isUnlocked, running: bgm.isRunning, context: bgm.contextState, bars: bgm.scheduledBars }),
    toggleMusic: () => toggleMusic(),
    requestRevive: () => requestRevive(),
    buildShareQuery: () => buildShareQuery(currentDifficulty, currentDurationSec),
    // 免费增长小能力（1.0.5）：状态与手动触发（e2e / 排查用）
    getGrowthState: () => ({
      updateReminderSupported,
      updateReminderAccepted,
      lastReminderResult,
      clubAvailable: !!GAME_CLUB_OPENLINK,
      recommendSupported: recommend.supported,
      recommendPending,
      recommendShownThisRound,
      recommendShows: recommend.shows,
      recommendLoads: recommend.loads,
      recommendLastResult: recommend.lastResult,
      gameClubShows: gameClub.shows,
    }),
    showRecommend: () => recommend.show(),
    requestUpdateReminder: () => onUpdateReminderTap(),
    openGameClub: () => onGameClubTap(),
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
  const query = parseShareQuery(getLaunchQuery(wxLike));
  if (query.difficulty) currentDifficulty = query.difficulty;
  if (query.durationSec) currentDurationSec = query.durationSec;
  if (query.seed !== undefined) debugSeedOverride = query.seed;
  applyRuntimeConfig();
  syncEngineForMode();
  rebuildLayout();

  bindTouches(wxLike, { down: pointerDown, move: pointerMove, up: pointerUp, cancel: pointerCancel }, () => getViewport());
  bindLifecycle(wxLike, {
    onHide: () => {
      visible = false;
      const phase = engine.getSnapshot().phase;
      if (!paused && !adPlaying && (phase === 'playing' || phase === 'countdown')) pauseGame(true);
      // 切后台时若正在准备倒计时，退回暂停菜单，回来停暂停页等玩家点「继续」
      resumeCountdown = 0;
      setAudioPaused(true);
      stopLoop();
    },
    onShow: () => {
      visible = true;
      refreshViewport(wxLike);
      renderer.resize();
      hud.resize();
      rebuildLayout();
      setAudioPaused(paused || adPlaying);
      startLoop();
    },
    onResize: () => {
      refreshViewport(wxLike);
      renderer.resize();
      hud.resize();
      rebuildLayout();
    },
    onAudioInterruptionBegin: () => setAudioPaused(true),
    onAudioInterruptionEnd: () => setAudioPaused(paused || adPlaying),
  });

  console.log('[boot] ok locale=' + locale + ' viewport=' + JSON.stringify(getViewport()));
  setKeepScreenOn(wxLike);
  registerShare(wxLike, () => ({ difficulty: currentDifficulty, durationSec: currentDurationSec }));
  // 免费增长小能力：预加载朋友推荐组件；读取「游戏更新提醒」订阅状态（已订阅则菜单小按钮显示已开启）
  if (recommend.supported) void recommend.preload();
  if (updateReminderSupported) {
    void readUpdateReminderAccepted(wxLike).then((accepted) => {
      updateReminderAccepted = accepted;
    });
  }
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
