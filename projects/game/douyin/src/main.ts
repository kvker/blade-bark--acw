/** Blade & Bark 抖音小站独立入口：复用 core 规则与 Three.js 场景，按 Feed/Detail 双场景接入 dy。 */
import { DEFAULT_CONFIG, type GameConfig } from '../../src/config';
import { GameEngine } from '../../src/game/engine';
import { SwordplayEngine } from '../../src/game/swordplay';
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  DEFAULT_MODE,
  applyRoundOptions,
  isDifficultyId,
  isDurationOption,
  isGameMode,
  type DifficultyId,
  type DurationSec,
  type GameMode,
} from '../../src/game/difficulty';
import { AudioPlayer } from './audio/audio';
import { ArchiveStore } from './platform/archive';
import {
  DESIGN_H,
  DESIGN_W,
  observeSafeArea,
  onLifecycle,
  refreshSafeArea,
  snapshotToSafeLayout,
  type LifecycleState,
  type SafeLayout,
} from './platform/dy';
import { GameRenderer } from './render/GameRenderer';
import type { Runtime, Scene } from './runtime';
import { HudRenderer, type UiState } from './ui/draw';
import { Feedback } from './ui/feedback';
import { computeLayout, type UiLayout } from './ui/layout';
import { LOCKED_MODE } from './variant';

// 首屏 Ready 回调必须在同步初始化时取得，供首帧可玩后通知宿主。
// 与官方模板一致：在入口顶层直接 `const ready = dy.deferFeedReady();`（抖音小站CLI 静态检查需要识别到该调用）。
declare const dy: any;
const ready = dy.deferFeedReady();

const INITIAL_MODE: GameMode = LOCKED_MODE ?? DEFAULT_MODE;
const config: GameConfig = applyRoundOptions(DEFAULT_CONFIG, DEFAULT_DIFFICULTY, DEFAULT_DURATION_SEC, INITIAL_MODE);
const classicEngine = new GameEngine(config);
const swordEngine = new SwordplayEngine(config);
const renderer = new GameRenderer();
const hud = new HudRenderer();
const audio = new AudioPlayer();
const archive = new ArchiveStore({
  v: 1,
  difficulty: DEFAULT_DIFFICULTY,
  durationSec: DEFAULT_DURATION_SEC,
  mode: DEFAULT_MODE,
  best: {},
});
const feedback = new Feedback();

// 安全区快照 -> 设计坐标布局
let rawSnapshot: any = null;
let safeLayout: SafeLayout = snapshotToSafeLayout(null);
let currentLayout: UiLayout = computeLayout(safeLayout);
let archiveReady = false;

const runtime: Runtime = {
  classicEngine,
  swordEngine,
  engine: INITIAL_MODE === 'swordplay' ? swordEngine : classicEngine,
  mode: INITIAL_MODE,
  renderer,
  audio,
  archive,
  config,
  feedback,
  difficulty: DEFAULT_DIFFICULTY,
  durationSec: DEFAULT_DURATION_SEC,
  setMode(mode: GameMode) {
    // 单模式版锁定模式，忽略切换
    runtime.mode = LOCKED_MODE ?? mode;
    runtime.engine = runtime.mode === 'swordplay' ? swordEngine : classicEngine;
    applyRuntimeConfig();
  },
  getLayout: () => currentLayout,
  applyRuntimeConfig,
  servePrefs() {
    if (!archive.loaded) return;
    const d = archive.data.difficulty;
    const s = archive.data.durationSec;
    const m = archive.data.mode;
    if (isDifficultyId(d)) runtime.difficulty = d;
    if (isDurationOption(s)) runtime.durationSec = s;
    if (LOCKED_MODE) runtime.mode = LOCKED_MODE;
    else if (isGameMode(m)) runtime.mode = m;
    runtime.engine = runtime.mode === 'swordplay' ? swordEngine : classicEngine;
    applyRuntimeConfig();
  },
  getSnapshot: () => runtime.engine.getSnapshot(),
};

function applyRuntimeConfig(): void {
  const next = applyRoundOptions(DEFAULT_CONFIG, runtime.difficulty as DifficultyId, runtime.durationSec as DurationSec, runtime.mode as GameMode);
  Object.assign(config, next, {
    enemy: next.enemy,
    player: { ...next.player },
    frenzy: next.frenzy,
    swordplay: { ...next.swordplay },
  });
}

// ---------------- 安全区与布局 ----------------

observeSafeArea((snapshot) => {
  rawSnapshot = snapshot;
  safeLayout = snapshotToSafeLayout(snapshot);
  currentLayout = computeLayout(safeLayout);
});

window.addEventListener('resize', () => {
  renderer.resize();
  safeLayout = snapshotToSafeLayout(rawSnapshot);
  currentLayout = computeLayout(safeLayout);
  refreshSafeArea();
});

// ---------------- 场景管理 ----------------

let visible = true;
let wantedScene: 'feed' | 'detail' = 'feed';
let currentSceneName: 'feed' | 'detail' = 'feed';
let current: Scene | null = null;
let pendingScene: 'feed' | 'detail' | null = null;
let booted = false;
let readySent = false;
const sceneCache: Partial<Record<'feed' | 'detail', Scene>> = {};

let latestLifecycle: LifecycleState = { type: 'init', visible: document.hidden !== true, scene: null };

onLifecycle((state) => {
  latestLifecycle = state;
  visible = state.visible !== false;
  wantedScene = state.scene === 'detail' ? 'detail' : 'feed';
  if (!booted) return;
  if (!visible) {
    stopLoop();
    current?.releaseInputs();
    audio.setPaused(true);
    void archive.flush();
    return;
  }
  audio.setPaused(false);
  refreshSafeArea();
  relayoutFromSnapshot();
  if (currentSceneName !== wantedScene || !current) {
    void switchScene(wantedScene);
  } else {
    startLoop();
  }
});

function relayoutFromSnapshot(): void {
  safeLayout = snapshotToSafeLayout(rawSnapshot);
  currentLayout = computeLayout(safeLayout);
}

async function switchScene(name: 'feed' | 'detail'): Promise<void> {
  if (pendingScene === name) return;
  pendingScene = name;
  try {
    let scene = sceneCache[name];
    if (!scene) {
      const mod = name === 'feed' ? await import('./scenes/feed') : await import('./scenes/detail');
      scene = mod.createScene(runtime);
      sceneCache[name] = scene;
    }
    if (pendingScene !== name || wantedScene !== name) return;
    current?.unmount?.();
    feedback.clear();
    current = scene;
    currentSceneName = name;
    current.mount?.();
    relayoutFromSnapshot();
    refreshSafeArea();
    if (visible) startLoop();
  } catch (error) {
    console.error('[scene] load failed', name, error);
  } finally {
    if (pendingScene === name) pendingScene = null;
  }
}

// ---------------- 帧循环 ----------------

let rafId: number | null = null;
let lastFrame = performance.now();
const uiState: UiState = {
  scene: 'feed',
  phase: 'menu',
  layout: currentLayout,
  mode: INITIAL_MODE,
  difficulty: DEFAULT_DIFFICULTY,
  durationSec: DEFAULT_DURATION_SEC,
  snapshot: classicEngine.getSnapshot(),
  feedStage: 0,
  countdownNumber: 3,
  countdownAge: 0,
  countdownGo: false,
  goAge: 0,
  paused: false,
  resumeCountdown: 0,
  resumeCountdownNumber: 3,
  resumeCountdownAge: 0,
  resultVisible: false,
  result: null,
  callouts: [],
  flash: null,
  damageAge: null,
  hintAge: 0,
  strikePressed: false,
  blockPressed: false,
  timeNow: 0,
  archiveReady: false,
};

function buildUi(now: number): UiState {
  uiState.scene = currentSceneName;
  uiState.layout = currentLayout;
  uiState.snapshot = runtime.engine.getSnapshot();
  uiState.mode = runtime.mode;
  uiState.difficulty = runtime.difficulty;
  uiState.durationSec = runtime.durationSec;
  uiState.timeNow = now;
  uiState.archiveReady = archiveReady;
  current?.fillUi(uiState);
  return uiState;
}

function startLoop(): void {
  if (rafId !== null || !visible || !current) return;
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
  if (!visible || !current) return;
  rafId = requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, Math.max(0.0001, (now - lastFrame) / 1000));
  lastFrame = now;
  const simDt = current.update(rawDt, now);
  const snapshot = runtime.engine.getSnapshot();
  renderer.update(simDt, snapshot);
  const ui = buildUi(now);
  hud.draw(ui);
  hud.composite(renderer.renderer);
  if (!readySent) {
    readySent = true;
    try {
      ready();
    } catch {
      /* ignore */
    }
  }
}

// ---------------- 输入（统一转 720×1560 设计坐标） ----------------

const canvas = renderer.renderer.domElement;

function eventToDesign(e: PointerEvent): { x: number; y: number } {
  const anyE = e as unknown as { canvasX?: number; canvasY?: number; clientX?: number; clientY?: number };
  let nx = 0.5;
  let ny = 0.5;
  if (
    typeof anyE.canvasX === 'number' &&
    typeof anyE.canvasY === 'number' &&
    canvas.width > 0 &&
    canvas.height > 0
  ) {
    nx = anyE.canvasX / canvas.width;
    ny = anyE.canvasY / canvas.height;
  } else {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width || window.innerWidth || 1;
    const h = rect.height || window.innerHeight || 1;
    nx = ((anyE.clientX ?? 0) - rect.left) / w;
    ny = ((anyE.clientY ?? 0) - rect.top) / h;
  }
  return { x: nx * DESIGN_W, y: ny * DESIGN_H };
}

function onPointerDown(e: PointerEvent): void {
  if (!visible || !current) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  e.preventDefault();
  audio.unlock();
  const pt = eventToDesign(e);
  current.pointerDown(pt.x, pt.y, e.pointerId ?? 0);
}

function onPointerMove(e: PointerEvent): void {
  if (!visible || !current) return;
  const pt = eventToDesign(e);
  current.pointerMove?.(pt.x, pt.y, e.pointerId ?? 0);
}

function onPointerUp(e: PointerEvent): void {
  if (!current) return;
  const pt = eventToDesign(e);
  current.pointerUp(pt.x, pt.y, e.pointerId ?? 0);
}

function onPointerCancel(e: PointerEvent): void {
  if (!current) return;
  current.pointerCancel(e.pointerId ?? 0);
}

canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
canvas.addEventListener('pointermove', onPointerMove, { passive: true });
canvas.addEventListener('pointerup', onPointerUp, { passive: true });
canvas.addEventListener('pointercancel', onPointerCancel, { passive: true });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

// ---------------- 启动 ----------------

async function boot(): Promise<void> {
  visible = latestLifecycle.visible !== false;
  wantedScene = latestLifecycle.scene === 'detail' ? 'detail' : 'feed';
  await switchScene(wantedScene);
  booted = true;
  if (visible) startLoop();
  // 云存档异步读取，不阻塞首屏
  void archive.init().then(() => {
    archiveReady = archive.loaded;
    runtime.servePrefs();
  });
}

void boot();
