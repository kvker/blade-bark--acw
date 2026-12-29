import { _decorator, AudioClip, AudioSource, Camera, Component, director, EventKeyboard, EventMouse, EventTouch, Input, input, KeyCode, Node, Prefab, ResolutionPolicy, resources, sys, view } from 'cc';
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
    applyRoundOptions,
    isDifficultyId,
    isDurationOption,
    isGameMode,
    swordplayEnemyHpFor,
    type DifficultyId,
    type DurationSec,
    type GameMode,
} from './game/difficulty';
import { bestKey, isBetterBest, parseBestRecord, readBestFor, type BestMap, type BestRecord } from './game/best';
import { GameEngine } from './game/engine';
import { createRng, randomSeed } from './game/rng';
import { SwordplayEngine } from './game/swordplay';
import { extendSwordplayTimeline, generateFrenzyTimeline, generateSwordplayTimeline, generateTimeline } from './game/timeline';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from './game/types';
import type { AttackEvent, AttackType, EngineEvent, GameSnapshot, HitReason, LossReason, Phase, SwordDirection, SwordplayWeapon } from './game/types';
import { isWebDomEnv, parseQueryUint } from './platform/env';
import { t, type I18nKey } from './platform/i18n';
import { GameRenderer, type RenderModels } from './render/GameRenderer';
import { LAYOUT } from './render/layout';
import { UiLayer, SWORD_CUE_ROTATION, type MenuState, type ResultState } from './ui/UiLayer';
import { preloadUiTheme } from './ui/theme';

const { ccclass } = _decorator;

const BEST_KEY = 'daodun-dog.best.v3';
const DIFF_PREF_KEY = 'daodun-dog.difficulty';
const DURATION_PREF_KEY = 'daodun-dog.duration';
const MODE_PREF_KEY = 'daodun-dog.mode';
const MUSIC_PREF_KEY = 'daodun-dog.music';
/** 循环背景音乐音量（用户提供的「我的刀盾-比比拉布」峰值 0 dB；调试设定 0.1）。 */
const BGM_VOLUME = 0.1;
/** 失败「我的刀盾」人声音量（原 1.0，调试调整为 70%）。 */
const DEFEAT_VOICE_VOLUME = 0.7;

const DIFF_NAME_KEY: Record<DifficultyId, I18nKey> = {
    easy: 'diffEasy',
    normal: 'diffNormal',
    hard: 'diffHard',
    hell: 'diffHell',
};

interface ActivePointer {
    id: string;
    pad?: 'strike' | 'block';
    swipeWeapon?: SwordplayWeapon;
    swipeFired?: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
}

function classifySwipe(dx: number, dyDown: number): SwordDirection {
    const angle = Math.atan2(dyDown, dx);
    const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
    return (['right', 'downRight', 'down', 'downLeft', 'left', 'upLeft', 'up', 'upRight'] as const)[index] as SwordDirection;
}

@ccclass('GameRoot')
export class GameRoot extends Component {
    private config: GameConfig = applyRoundOptions(DEFAULT_CONFIG, DEFAULT_DIFFICULTY, DEFAULT_DURATION_SEC, DEFAULT_MODE);
    private currentDifficulty: DifficultyId = DEFAULT_DIFFICULTY;
    private currentDurationSec: DurationSec = DEFAULT_DURATION_SEC;
    private currentMode: GameMode = DEFAULT_MODE;

    private classicEngine!: GameEngine;
    private swordEngine!: SwordplayEngine;
    private engine!: GameEngine | SwordplayEngine;
    private sfx!: Sfx;
    private renderer!: GameRenderer;
    private ui!: UiLayer;
    /** 失败时额外播放的「我的刀盾」人声（用户提供的 我的刀盾.mp3）。 */
    private defeatVoiceClip: AudioClip | null = null;
    private defeatVoiceSource: AudioSource | null = null;
    private defeatVoicePlays = 0;
    /** 循环背景音乐（用户提供的 我的刀盾-比比拉布.mp3，替代原程序化 BGM）。 */
    private bgmClip: AudioClip | null = null;
    private bgmSource: AudioSource | null = null;
    private bgmUnlocked = false;
    private bgmEngaged = false;
    private bgmGamePaused = false;

    private sessionBest: BestMap = {};
    private musicEnabled = true;

    // runtime state
    private lastPhase: Phase = 'menu';
    private lastCountdownNumber = 0;
    private countdownGoTimer = -1;
    private lastTimerInt = 0;
    private shownBlocks = 0;
    private shownCounters = 0;
    private hudHintTimer = 0;
    private hitStop = 0;
    private resultShown = false;
    private resultTimer = -1;
    private defeatStingTimer = -1;
    private paused = false;
    private pauseByUser = false;
    private resumeCountdown = 0;
    private resumeCountdownShown = 0;
    private debugFreeze = false;
    private adPlaying = false;
    private completedRounds = 0;
    private lastInterstitialAt: number | null = null;
    private revivedThisRound = false;
    private debugSeedOverride: number | null = null;

    private swordShownHearts = -1;
    private swordShownHp = -1;
    private swordShownStagger = false;

    private pointers = new Map<string, ActivePointer>();
    private mousePointerId: string | null = null;
    private lastTouchAt = 0;
    private pressedKeys = new Set<string>();
    private viewWidth = 0;
    private viewHeight = 0;
    private bootFrames = 0;
    private booted = false;
    private ready = false;
    private lastDebugPrev: unknown;
    private readonly useDom = isWebDomEnv({
        isBrowser: !!sys.isBrowser,
        hasWindow: typeof window !== 'undefined',
        hasDocument: typeof document !== 'undefined',
        hasWindowAddEventListener: typeof window !== 'undefined' && typeof window.addEventListener === 'function',
        hasDocumentAddEventListener: typeof document !== 'undefined' && typeof document.addEventListener === 'function',
    });
    private readonly onDomKeyDown = (event: KeyboardEvent): void => {
        const token = this.normalizeDomKey(event.key);
        if (!token) return;
        if (event.repeat) return;
        this.handleKeyDown(token, false);
    };
    private readonly onDomKeyUp = (event: KeyboardEvent): void => {
        const token = this.normalizeDomKey(event.key);
        if (token) this.handleKeyUp(token);
    };
    private readonly onDomBlur = (): void => {
        this.releaseInputs();
        if (!this.paused && !this.adPlaying) this.pauseOnLeave();
    };
    private readonly onDomVisibility = (): void => {
        if (!this.useDom) return;
        if (document.hidden) this.pauseOnLeave();
        else this.sfx?.unlock();
    };

    onLoad(): void {
        view.setDesignResolutionSize(720, 1280, ResolutionPolicy.FIXED_WIDTH);
        const scene = director.getScene();
        if (!scene) return;
        const uiCamera = this.node.getChildByName('Camera')?.getComponent(Camera) ?? null;

        // 预加载角色模型、UI 主题素材、失败人声与循环背景音乐（任一音频失败不阻塞启动）
        let modelReady = false;
        let themeReady = false;
        let audioReady = 0;
        let pendingModels: RenderModels = {};
        let pendingVoice: AudioClip | null = null;
        let pendingBgm: AudioClip | null = null;
        const tryBoot = (): void => {
            if (!this.isValid || !modelReady || !themeReady || audioReady < 2) return;
            this.boot(scene, uiCamera, pendingModels, pendingVoice, pendingBgm);
        };
        resources.load(['models/player_tripo/player_tripo', 'models/enemy_tripo/enemy_tripo'], Prefab, (err, assets) => {
            if (!this.isValid) return;
            const models: RenderModels = {};
            if (!err && assets) {
                models.player = assets[0] as Prefab;
                models.enemy = assets[1] as Prefab;
            } else {
                console.warn('[models] 角色模型加载失败，使用程序化模型：', err);
            }
            pendingModels = models;
            modelReady = true;
            tryBoot();
        });
        preloadUiTheme(() => {
            themeReady = true;
            tryBoot();
        });
        resources.load('audio/defeat_my_shield', AudioClip, (err, clip) => {
            if (!this.isValid) return;
            if (!err && clip) {
                pendingVoice = clip;
            } else {
                console.warn('[audio] 失败人声加载失败，仅播放合成失败音效：', err);
            }
            audioReady += 1;
            tryBoot();
        });
        resources.load('audio/bgm_bibilabu', AudioClip, (err, clip) => {
            if (!this.isValid) return;
            if (!err && clip) {
                pendingBgm = clip;
            } else {
                console.warn('[audio] 循环背景音乐加载失败，本次不播放 BGM：', err);
            }
            audioReady += 1;
            tryBoot();
        });
    }

    private boot(
        scene: import('cc').Scene,
        uiCamera: Camera | null,
        models: RenderModels,
        defeatVoice: AudioClip | null = null,
        bgmClip: AudioClip | null = null,
    ): void {
        this.classicEngine = new GameEngine(this.config);
        this.swordEngine = new SwordplayEngine(this.config);
        this.engine = this.classicEngine;
        this.sfx = new Sfx();
        this.ui = new UiLayer(this.node);
        this.renderer = new GameRenderer(scene, uiCamera, models);
        this.defeatVoiceClip = defeatVoice;
        if (defeatVoice) {
            const voiceNode = new Node('DefeatVoice');
            this.node.addChild(voiceNode);
            const voiceSource = voiceNode.addComponent(AudioSource);
            voiceSource.playOnAwake = false;
            voiceSource.loop = false;
            voiceSource.volume = DEFEAT_VOICE_VOLUME;
            this.defeatVoiceSource = voiceSource;
        }
        this.bgmClip = bgmClip;
        if (bgmClip) {
            const bgmNode = new Node('Bgm');
            this.node.addChild(bgmNode);
            const bgmSource = bgmNode.addComponent(AudioSource);
            bgmSource.playOnAwake = false;
            bgmSource.loop = true;
            bgmSource.volume = BGM_VOLUME;
            bgmSource.clip = bgmClip;
            this.bgmSource = bgmSource;
        }

        this.loadPreferences();
        this.applyRuntimeConfig();
        this.ui.setMenuState(this.menuState());
        this.ui.setActiveScreen('loading');

        this.installDebugHook();
        this.bindInput();

        if (this.useDom) {
            document.documentElement.lang = 'en';
            document.title = 'Blade & Bark — A Duel Under the Blood Moon';
            let meta = document.querySelector('meta[name="description"]');
            if (!meta) {
                meta = document.createElement('meta');
                meta.setAttribute('name', 'description');
                document.head.appendChild(meta);
            }
            meta.setAttribute('content', t('pageDescription'));
            if (!document.querySelector('link[rel="icon"]')) {
                const link = document.createElement('link');
                link.rel = 'icon';
                link.href = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23081028'/%3E%3Cpath d='M32 8c7 4 14 6 20 7 0 14-4 27-20 38C16 42 12 29 12 15c6-1 13-3 20-7Z' fill='%23ffce6b'/%3E%3Ccircle cx='32' cy='30' r='7' fill='%23141b36'/%3E%3C/svg%3E";
                document.head.appendChild(link);
            }
            const search = typeof window !== 'undefined' && window.location && typeof window.location.search === 'string' ? window.location.search : '';
            const seedParam = parseQueryUint(search, 'seed');
            if (seedParam !== null) this.debugSeedOverride = seedParam;
            window.addEventListener('keydown', this.onDomKeyDown);
            window.addEventListener('keyup', this.onDomKeyUp);
            window.addEventListener('blur', this.onDomBlur);
            document.addEventListener('visibilitychange', this.onDomVisibility);
        }

        this.refreshViewport();
        this.ready = true;
    }

    onDestroy(): void {
        try { this.bgmSource?.stop(); } catch { /* ignore */ }
        if (this.useDom) {
            window.removeEventListener('keydown', this.onDomKeyDown);
            window.removeEventListener('keyup', this.onDomKeyUp);
            window.removeEventListener('blur', this.onDomBlur);
            document.removeEventListener('visibilitychange', this.onDomVisibility);
        }
        this.unbindInput();
        const g = globalThis as unknown as { __daodun?: unknown };
        if (g.__daodun === this.lastDebugPrev) delete g.__daodun;
    }

    private refreshViewport(): void {
        if (!this.ui || !this.renderer) return;
        const size = view.getVisibleSize();
        const w = size.width;
        const h = size.height;
        if (!(w > 0) || !(h > 0)) return;
        if (Math.abs(w - this.viewWidth) < 0.5 && Math.abs(h - this.viewHeight) < 0.5) return;
        this.viewWidth = w;
        this.viewHeight = h;
        this.ui.setViewport(w, h);
        this.renderer.setViewSize(w, h);
    }

    // ------------------------------------------------------------ 偏好与存档

    /** 安全读取 localStorage（SUD/sp 运行时可能没有 window / localStorage，统一 try/catch 兜底）。 */
    private readStorage(key: string): string | null {
        try {
            const storage = typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
            return storage ? storage.getItem(key) : null;
        } catch { /* ignore */ }
        return null;
    }

    private writeStorage(key: string, value: string): void {
        try {
            const storage = typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
            if (storage) storage.setItem(key, value);
        } catch { /* ignore */ }
    }

    private loadPreferences(): void {
        const d = this.readStorage(DIFF_PREF_KEY);
        if (isDifficultyId(d)) this.currentDifficulty = d;
        const sec = Number(this.readStorage(DURATION_PREF_KEY));
        if (isDurationOption(sec)) this.currentDurationSec = sec;
        const m = this.readStorage(MODE_PREF_KEY);
        if (isGameMode(m)) this.currentMode = m;
        const saved = this.readStorage(MUSIC_PREF_KEY);
        if (saved === '0') this.musicEnabled = false;
        else if (saved === '1') this.musicEnabled = true;
    }

    private loadBestMap(): BestMap {
        const out: BestMap = { ...this.sessionBest };
        const raw = this.readStorage(BEST_KEY);
        try {
            if (!raw) return out;
            const parsed = JSON.parse(raw) as Record<string, unknown>;
            if (parsed && typeof parsed === 'object') {
                for (const [key, value] of Object.entries(parsed)) {
                    const rec = parseBestRecord(value);
                    if (rec) out[key] = rec;
                }
            }
        } catch { /* ignore */ }
        return out;
    }

    private loadBest(difficulty: DifficultyId, durationSec: DurationSec, mode: GameMode): BestRecord | null {
        return readBestFor(this.loadBestMap(), difficulty, durationSec, mode);
    }

    private saveBest(difficulty: DifficultyId, durationSec: DurationSec, record: BestRecord, mode: GameMode): void {
        const key = bestKey(difficulty, durationSec, mode);
        this.sessionBest[key] = record;
        try {
            const map = this.loadBestMap();
            map[key] = record;
            this.writeStorage(BEST_KEY, JSON.stringify(map));
        } catch { /* ignore */ }
    }

    private savePref(key: string, value: string): void {
        this.writeStorage(key, value);
    }

    // ------------------------------------------------------------ 配置与菜单状态

    private applyRuntimeConfig(): void {
        const next = applyRoundOptions(DEFAULT_CONFIG, this.currentDifficulty, this.currentDurationSec, this.currentMode);
        Object.assign(this.config, next, {
            enemy: next.enemy,
            player: { ...next.player },
            frenzy: next.frenzy,
            swordplay: { ...next.swordplay },
        });
        this.engine = this.currentMode === 'swordplay' ? this.swordEngine : this.classicEngine;
    }

    private menuState(): MenuState {
        return {
            mode: this.currentMode,
            difficulty: this.currentDifficulty,
            duration: this.currentDurationSec,
            musicEnabled: this.musicEnabled,
        };
    }

    private syncMenuUi(): void {
        this.ui.setMenuState(this.menuState());
    }

    private selectMode(mode: GameMode, opts: { silent?: boolean; persist?: boolean } = {}): void {
        this.currentMode = mode;
        this.applyRuntimeConfig();
        this.syncMenuUi();
        if (!opts.silent) { this.unlockAudio(); this.sfx.click(); }
        if (opts.persist !== false) this.savePref(MODE_PREF_KEY, mode);
    }

    private selectDifficulty(id: DifficultyId, opts: { silent?: boolean; persist?: boolean } = {}): void {
        this.currentDifficulty = id;
        this.applyRuntimeConfig();
        this.syncMenuUi();
        if (!opts.silent) { this.unlockAudio(); this.sfx.click(); }
        if (opts.persist !== false) this.savePref(DIFF_PREF_KEY, id);
    }

    private selectDuration(sec: DurationSec, opts: { silent?: boolean; persist?: boolean } = {}): void {
        this.currentDurationSec = sec;
        this.applyRuntimeConfig();
        this.syncMenuUi();
        if (!opts.silent) { this.unlockAudio(); this.sfx.click(); }
        if (opts.persist !== false) this.savePref(DURATION_PREF_KEY, String(sec));
    }

    private toggleMusic(): void {
        this.musicEnabled = !this.musicEnabled;
        this.unlockAudio();
        this.sfx.click();
        this.savePref(MUSIC_PREF_KEY, this.musicEnabled ? '1' : '0');
        this.syncMenuUi();
    }

    // ------------------------------------------------------------ 音频解锁与循环背景音乐

    /** 所有用户手势统一入口：解锁 WebAudio 音效，并按状态启动/恢复循环 BGM。 */
    private unlockAudio(): void {
        this.sfx.unlock();
        this.bgmUnlocked = true;
        this.syncBgm();
    }

    /** 将当前音乐偏好/暂停状态同步到循环 BGM 的 AudioSource（关闭音乐 stop，游戏暂停 pause，恢复续播）。 */
    private syncBgm(): void {
        const src = this.bgmSource;
        if (!src) return;
        const wantPlaying = this.bgmUnlocked && this.musicEnabled && !this.paused && !this.adPlaying;
        if (wantPlaying) {
            if (!this.bgmEngaged) {
                if (this.tryAudioCall(() => src.play())) {
                    this.bgmEngaged = true;
                    this.bgmGamePaused = false;
                }
            } else if (this.bgmGamePaused) {
                if (this.tryAudioCall(() => src.play())) this.bgmGamePaused = false;
            }
            return;
        }
        if (!this.bgmEngaged) return;
        if (!this.musicEnabled || !this.bgmUnlocked) {
            this.tryAudioCall(() => src.stop());
            this.bgmEngaged = false;
            this.bgmGamePaused = false;
        } else if ((this.paused || this.adPlaying) && !this.bgmGamePaused) {
            if (this.tryAudioCall(() => src.pause())) this.bgmGamePaused = true;
        }
    }

    /** sp / SUD 运行时音频后端不可用时，AudioSource 调用失败不应中断主流程（BGM/人声仅降级）。 */
    private tryAudioCall(action: () => void): boolean {
        try {
            action();
            return true;
        } catch {
            return false;
        }
    }

    // ------------------------------------------------------------ 流程控制

    private releaseInputs(): void {
        for (const pointer of this.pointers.values()) {
            if (pointer.pad) {
                this.ui.setPadPressed(pointer.pad, false);
            }
        }
        this.pointers.clear();
        this.mousePointerId = null;
        this.ui.setPadPressed('strike', false);
        this.ui.setPadPressed('block', false);
    }

    private clearTransientUi(): void {
        this.ui.setCountdown(null);
    }

    private startRound(customTimeline?: AttackEvent[]): void {
        if (this.adPlaying) return;
        this.startRoundNow(customTimeline);
    }

    private startRoundNow(customTimeline?: AttackEvent[]): void {
        if (this.adPlaying) return;
        this.unlockAudio();
        this.sfx.click();
        this.releaseInputs();
        this.clearTransientUi();

        const seed = this.debugSeedOverride ?? randomSeed();
        const rng = createRng(seed);
        const timeline = customTimeline ?? (this.currentMode === 'swordplay'
            ? generateSwordplayTimeline(this.config, rng)
            : this.currentMode === 'frenzy'
                ? generateFrenzyTimeline(this.config, rng)
                : generateTimeline(this.config, rng));

        this.renderer.resetRound();
        if (this.currentMode === 'swordplay' && customTimeline === undefined) {
            this.swordEngine.startRound(timeline, (prev) => extendSwordplayTimeline(this.config, rng, prev, 50));
        } else {
            this.engine.startRound(timeline);
        }

        this.paused = false;
        this.pauseByUser = false;
        this.resumeCountdown = 0;
        this.resumeCountdownShown = 0;
        this.syncBgm();
        this.ui.showPause(false);
        this.ui.setActiveScreen('game');
        this.ui.setHudKind(this.currentMode === 'swordplay' ? 'swordplay' : 'classic');
        this.ui.setHudVisible(false);
        this.ui.setControlsVisible(false);
        this.ui.setPauseButtonVisible(true);
        this.ui.setCountdown('3', 'number');
        this.ui.setHintFaded(false);
        this.ui.setSwordCue(false, 0, 'blade', false);
        this.ui.setSwordCombo(false, 0);

        this.resultShown = false;
        this.resultTimer = -1;
        this.defeatStingTimer = -1;
        this.revivedThisRound = false;
        this.lastCountdownNumber = 0;
        this.lastPhase = 'countdown';
        this.countdownGoTimer = -1;
        this.shownBlocks = 0;
        this.shownCounters = 0;
        this.hudHintTimer = 0;
        this.hitStop = 0;
        this.swordShownHearts = -1;
        this.swordShownHp = -1;
        this.swordShownStagger = false;
        this.lastTimerInt = Math.ceil(this.config.roundDurationMs / 1000);
        this.ui.setTimer(this.lastTimerInt, 1, false);
        this.ui.setScore(0, 0, this.difficultyLabel());
        if (this.currentMode === 'swordplay') {
            this.ui.setSwordplayHp(this.config.swordplay.enemyHp, this.config.swordplay.enemyHp);
            this.ui.setSwordplayHearts(this.config.swordplay.maxHearts, this.config.swordplay.maxHearts);
        }
    }

    private goHome(): void {
        if (this.adPlaying) return;
        this.goHomeNow();
    }

    private goHomeNow(): void {
        if (this.adPlaying) return;
        this.unlockAudio();
        this.sfx.click();
        this.releaseInputs();
        this.clearTransientUi();
        this.engine.resetToMenu();
        this.renderer.resetRound();
        this.paused = false;
        this.pauseByUser = false;
        this.resumeCountdown = 0;
        this.resumeCountdownShown = 0;
        this.syncBgm();
        this.ui.showPause(false);
        this.ui.setPauseButtonVisible(false);
        this.ui.setHudVisible(false);
        this.ui.setControlsVisible(false);
        this.ui.setSwordCue(false, 0, 'blade', false);
        this.ui.setSwordCombo(false, 0);
        this.ui.setCountdown(null);
        this.ui.setActiveScreen('menu');
        this.syncMenuUi();
        this.lastPhase = 'menu';
    }

    private pauseGame(_needsGesture: boolean, byUser = false): void {
        if (this.paused || this.adPlaying) return;
        const phase = this.engine.getSnapshot().phase;
        if (phase !== 'playing' && phase !== 'countdown') return;
        this.paused = true;
        this.pauseByUser = byUser;
        this.resumeCountdown = 0;
        this.resumeCountdownShown = 0;
        this.releaseInputs();
        this.sfx.setPaused(true);
        this.syncBgm();
        this.ui.setPauseButtonVisible(false);
        this.ui.setCountdown(null);
        this.ui.showPause(true);
    }

    private dismissPause(): void {
        this.paused = false;
        this.pauseByUser = false;
        this.resumeCountdown = 0;
        this.resumeCountdownShown = 0;
        this.releaseInputs();
        this.ui.showPause(false);
        this.sfx.setPaused(false);
        this.unlockAudio();
    }

    private resumeGame(): void {
        if (!this.paused) return;
        this.dismissPause();
        const phase = this.engine.getSnapshot().phase;
        if (phase === 'playing' || phase === 'countdown') {
            this.resumeCountdown = this.config.countdownMs / 1000;
            this.resumeCountdownShown = 0;
            this.ui.setCountdown('3', 'number');
        }
        this.ui.setPauseButtonVisible(true);
    }

    private restartFromPause(): void {
        if (this.adPlaying) return;
        this.dismissPause();
        this.startRoundNow();
    }

    private backToMenuFromPause(): void {
        if (this.adPlaying) return;
        this.dismissPause();
        this.goHome();
    }

    private pauseOnLeave(): void {
        const phase = this.engine.getSnapshot().phase;
        if (!this.paused && !this.adPlaying && (phase === 'playing' || phase === 'countdown')) {
            this.pauseGame(true, false);
        }
    }

    private difficultyLabel(): string {
        const diffName = t(DIFF_NAME_KEY[this.currentDifficulty]);
        return this.currentMode === 'frenzy' ? `${t('modeFrenzyShort')} · ${diffName}` : diffName;
    }

    // ------------------------------------------------------------ 反馈

    private spawnCallout(kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash', reason?: HitReason, text?: string): void {
        let world: [number, number, number];
        let mainText: string;
        if (kind === 'block') {
            world = [0.22, 1.48, LAYOUT.clashZ - 0.25];
            mainText = t('calloutBlock');
        } else if (kind === 'counter') {
            world = [0, 1.62, LAYOUT.enemyZ + 0.3];
            mainText = t('calloutCounter');
        } else if (kind === 'perfect') {
            world = [0, 1.55, LAYOUT.clashZ - 0.25];
            mainText = t('calloutPerfect');
        } else if (kind === 'slash') {
            world = [0, 1.25, LAYOUT.enemyZ + 0.35];
            mainText = text ?? '';
        } else {
            world = [0, 1.25, LAYOUT.playerZ - 0.15];
            const key = reason === 'impaled' ? 'calloutImpaled' : reason === 'shield_broken' ? 'calloutShieldBroken' : 'calloutSliced';
            mainText = t(key);
        }
        const p = this.renderer.project(this.renderer.vec3(world));
        this.ui.spawnCallout(text ?? mainText, kind, p.x, p.y);
    }

    private handleEvents(events: EngineEvent[]): void {
        // 剑斗失败时引擎会依次推入 sword_damage + player_hit + defeat；同一帧只播放/显示一次受击反馈
        const hasSwordDamage = events.some((e) => e.type === 'sword_damage');
        for (const ev of events) {
            const snapshot = this.engine.getSnapshot();
            this.renderer.handleEvent(ev, snapshot);
            switch (ev.type) {
                case 'round_start':
                    this.sfx.start();
                    break;
                case 'enemy_windup': {
                    const baseWindupMs = this.currentMode === 'swordplay'
                        ? this.config.swordplay.windupMs
                        : ev.attack === 'thrust'
                            ? DEFAULT_CONFIG.enemy.thrustWindupMs
                            : DEFAULT_CONFIG.enemy.chopWindupMs;
                    this.sfx.enemyWindup(ev.attack, ev.hitIn / (baseWindupMs / 1000));
                    break;
                }
                case 'enemy_strike':
                    if (!ev.blocked) this.sfx.enemyStrike(ev.attack);
                    break;
                case 'player_thrust_start':
                    this.sfx.playerThrust();
                    break;
                case 'player_thrust_swing':
                    if (ev.counter) {
                        this.hitStop = Math.max(this.hitStop, 0.05);
                    } else {
                        this.sfx.whiff();
                    }
                    break;
                case 'block_success':
                    this.hitStop = Math.max(this.hitStop, 0.046);
                    this.sfx.block();
                    this.ui.flash('cyan');
                    this.spawnCallout('block');
                    this.ui.setHintFaded(true);
                    break;
                case 'counter_success':
                    this.hitStop = Math.max(this.hitStop, 0.058);
                    this.sfx.counter();
                    this.ui.flash('gold');
                    this.spawnCallout('counter');
                    this.ui.setHintFaded(true);
                    break;
                case 'sword_parry':
                    if (ev.grade === 'perfect') {
                        this.hitStop = Math.max(this.hitStop, 0.07);
                        this.sfx.counter();
                        this.ui.flash('gold');
                        this.spawnCallout('perfect');
                    } else {
                        this.hitStop = Math.max(this.hitStop, 0.04);
                        this.sfx.block();
                        this.ui.flash('cyan');
                        this.spawnCallout('block');
                    }
                    break;
                case 'sword_swipe_whiff':
                    if (ev.wrong) this.sfx.whiff();
                    break;
                case 'enemy_staggered':
                    break;
                case 'sword_combo_hit':
                    this.hitStop = Math.max(this.hitStop, ev.kind === 'bash' ? 0.05 : 0.034);
                    this.sfx.playerThrust();
                    this.ui.flash('gold');
                    this.spawnCallout('slash', undefined, `+${ev.damage}`);
                    break;
                case 'sword_damage':
                    this.sfx.hit(ev.reason);
                    this.ui.flash('red');
                    this.ui.damage();
                    this.spawnCallout('hit', ev.reason, t('calloutHit'));
                    break;
                case 'player_hit':
                    if (!hasSwordDamage) {
                        this.sfx.hit(ev.reason);
                        this.ui.flash('red');
                        this.ui.damage();
                        this.spawnCallout('hit', ev.reason);
                    }
                    this.ui.setControlsVisible(false);
                    break;
                case 'defeat':
                    this.defeatStingTimer = 0.14;
                    break;
                case 'victory':
                    this.sfx.victory();
                    this.ui.setControlsVisible(false);
                    break;
                default:
                    break;
            }
        }
    }

    // ------------------------------------------------------------ 结算

    /** 失败瞬间：合成失败音效 + 小游戏同款「我的刀盾」人声叠放（人声约 1s，随后接结算揭示音）。 */
    private playDefeatSound(): void {
        this.sfx.defeat();
        if (this.defeatVoiceClip && this.defeatVoiceSource) {
            if (this.tryAudioCall(() => this.defeatVoiceSource!.playOneShot(this.defeatVoiceClip!, 1))) {
                this.defeatVoicePlays += 1;
            }
        }
    }

    private defeatKey(reason: LossReason): I18nKey {
        switch (reason) {
            case 'impaled': return 'defeatImpaled';
            case 'shield_broken': return 'defeatShieldBroken';
            case 'sliced': return 'defeatSliced';
            case 'timeout': return 'defeatTimeout';
        }
    }

    private showResult(): void {
        const result = this.engine.getResult();
        if (!result) return;
        this.resultShown = true;
        const victory = result.outcome === 'victory';
        const score = result.score.blocks + result.score.counters;
        const diffAtResult = this.currentDifficulty;
        const modeAtResult = this.currentMode;
        const durationAtResult = this.currentDurationSec;
        const prevBest = this.loadBest(diffAtResult, durationAtResult, modeAtResult);
        const better = isBetterBest(prevBest, { score, survivedMs: result.survivedMs });
        const best: BestRecord = better
            ? { blocks: result.score.blocks, counters: result.score.counters, survivedMs: result.survivedMs, victory, score }
            : (prevBest as BestRecord);
        if (better) this.saveBest(diffAtResult, durationAtResult, best, modeAtResult);

        const swordplayResult = modeAtResult === 'swordplay';
        const swordExtra = result.swordplay;
        const swordMaxHp = swordExtra ? swordExtra.enemyMaxHp : SWORDPLAY_HP_TIERS[durationAtResult];
        const swordDealt = swordExtra ? swordExtra.damageDealt : 0;
        const diffName = t(DIFF_NAME_KEY[diffAtResult]);
        const durationLabel = `${durationAtResult}${t('resultSeconds')}`;
        const swordHpLabel = `${SWORDPLAY_HP_TIERS[durationAtResult]} ${t('hpUnit')}`;
        const bestTitle = modeAtResult === 'swordplay'
            ? `${t('best')} · ${t('modeSwordplay')} · ${diffName} · ${swordHpLabel}`
            : modeAtResult === 'frenzy'
                ? `${t('best')} · ${t('modeFrenzy')} · ${diffName} · ${durationLabel}`
                : `${t('best')} · ${diffName} · ${durationLabel}`;
        let bestStats = '';
        if (!better) {
            const bestSeconds = (best.survivedMs / 1000).toFixed(1);
            const survivedLabel = `${bestSeconds}${t('resultSeconds')}`;
            bestStats = swordplayResult
                ? `${t('resultParries')} ${best.blocks} · ${t('resultStrikes')} ${best.counters}`
                : `${t('resultBlocks')} ${best.blocks} · ${t('resultCounters')} ${best.counters} · ${t('resultSurvived')} ${survivedLabel}`;
        }
        const state: ResultState = {
            victory,
            swordplay: swordplayResult,
            eyebrow: swordplayResult
                ? t(victory ? 'swordVictoryEyebrow' : 'resultDefeatEyebrow')
                : victory ? t('resultVictoryEyebrow') : t('resultDefeatEyebrow'),
            title: swordplayResult
                ? t(victory ? 'swordVictoryTitle' : 'swordDefeatTitle')
                : victory ? t('resultVictoryTitle') : t('resultDefeatTitle'),
            sub: swordplayResult
                ? (victory ? t('swordVictorySub') : t('swordDefeatSub'))
                : victory ? t('resultVictorySub') : t(this.defeatKey(result.lossReason ?? 'impaled')),
            statLabels: [
                t(swordplayResult ? 'resultParries' : 'resultBlocks'),
                t(swordplayResult ? 'resultStrikes' : 'resultCounters'),
                t(swordplayResult ? 'resultBloodDealt' : 'resultSurvived'),
            ],
            statValues: swordplayResult
                ? [String(result.score.blocks), String(result.score.counters), `${swordDealt}/${swordMaxHp}`]
                : [String(result.score.blocks), String(result.score.counters), `${(result.survivedMs / 1000).toFixed(1)}s`],
            statUnit: t('resultSeconds'),
            bestTitle,
            newBest: better,
            bestStats,
        };

        this.ui.setHudVisible(false);
        this.ui.setControlsVisible(false);
        this.ui.setCountdown(null);
        this.ui.setSwordCue(false, 0, 'blade', false);
        this.ui.setSwordCombo(false, 0);
        this.ui.setPauseButtonVisible(false);
        this.ui.setResult(state);
        this.sfx.resultReveal(victory);
        this.completedRounds += 1;
    }

    // ------------------------------------------------------------ 每帧 UI 更新

    private updateUi(rawDt: number, uiDt: number, snapshot: GameSnapshot): void {
        const phase = snapshot.phase;
        const playingPhase = phase === 'playing' || phase === 'countdown';
        this.ui.setPauseButtonVisible(playingPhase && !this.paused && !this.resultShown && this.activeScreenIsGame());

        if (phase === 'countdown') {
            const total = this.config.countdownMs / 1000;
            const remaining = Math.max(0, total - snapshot.phaseTime);
            const n = Math.max(1, Math.min(3, Math.ceil(remaining / (total / 3) - 0.0001)));
            if (n !== this.lastCountdownNumber) {
                this.lastCountdownNumber = n;
                this.ui.setCountdown(String(n), 'number');
                this.sfx.countdownTick(false);
            }
        } else if (phase === 'playing') {
            const sw = this.currentMode === 'swordplay';
            if (this.lastPhase === 'countdown') {
                this.lastCountdownNumber = 0;
                this.ui.setCountdown(t('go'), 'go');
                this.countdownGoTimer = 0.72;
                this.ui.setHudVisible(true);
                this.ui.setControlsVisible(true);
                this.shownBlocks = 0;
                this.shownCounters = 0;
                this.ui.setScore(0, 0, this.difficultyLabel());
                if (!sw) this.lastTimerInt = Math.ceil(snapshot.duration);
                this.hudHintTimer = 0;
                this.ui.setHintFaded(false);
                if (!sw) this.updateTimer(snapshot);
            }
            if (sw) {
                this.updateSwordHud(snapshot);
            } else {
                this.updateTimer(snapshot);
                if (snapshot.score.blocks !== this.shownBlocks) {
                    this.shownBlocks = snapshot.score.blocks;
                    this.ui.setScore(this.shownBlocks, this.shownCounters, this.difficultyLabel());
                }
                if (snapshot.score.counters !== this.shownCounters) {
                    this.shownCounters = snapshot.score.counters;
                    this.ui.setScore(this.shownBlocks, this.shownCounters, this.difficultyLabel());
                }
                this.hudHintTimer += rawDt;
                if (this.hudHintTimer > 5.5 && this.hudHintTimer - rawDt <= 5.5) this.ui.setHintFaded(true);
            }
        } else if (phase === 'result') {
            if (this.lastPhase !== 'result') {
                this.resultTimer = snapshot.outcome === 'victory' ? 1.2 : 1.08;
                this.resultShown = false;
                this.countdownGoTimer = -1;
                this.ui.setCountdown(null);
                this.ui.setHudVisible(false);
                this.ui.setControlsVisible(false);
                this.ui.setSwordCue(false, 0, 'blade', false);
                this.ui.setSwordCombo(false, 0);
                this.ui.setPauseButtonVisible(false);
                this.ui.setTimer(0, 0, false);
                this.releaseInputs();
            }
            if (!this.resultShown) {
                this.resultTimer -= uiDt;
                if (this.resultTimer <= 0) this.showResult();
            }
        }

        if (this.countdownGoTimer > 0 && phase === 'playing') {
            this.countdownGoTimer -= rawDt;
            if (this.countdownGoTimer <= 0) {
                this.ui.setCountdown(null);
            }
        }
        this.lastPhase = phase;
    }

    private updateTimer(snapshot: GameSnapshot): void {
        const remaining = Math.max(0, snapshot.remaining);
        const seconds = Math.max(0, Math.ceil(remaining - 0.0001));
        if (seconds !== this.lastTimerInt) {
            if (this.lastPhase === 'playing' && seconds < this.lastTimerInt && seconds <= 5 && seconds > 0) {
                this.sfx.urgentTick();
            }
            this.lastTimerInt = seconds;
        }
        const progress = snapshot.duration > 0 ? Math.min(1, Math.max(0, remaining / snapshot.duration)) : 0;
        this.ui.setTimer(seconds, progress, snapshot.phase === 'playing' && remaining <= 5.0);
    }

    private updateSwordHud(snapshot: GameSnapshot): void {
        const sw = snapshot.swordplay;
        if (!sw) return;
        if (sw.enemyHp !== this.swordShownHp) {
            const lost = sw.enemyHp < this.swordShownHp;
            this.swordShownHp = sw.enemyHp;
            this.ui.setSwordplayHp(sw.enemyHp, sw.enemyMaxHp, lost);
        }
        if (sw.hearts !== this.swordShownHearts) {
            this.swordShownHearts = sw.hearts;
            this.ui.setSwordplayHearts(sw.hearts, sw.maxHearts);
        }
        const enemy = snapshot.enemy;
        if (snapshot.phase === 'playing' && enemy.state === 'windup' && enemy.attack) {
            const dir = SWORD_ATTACK_DIRECTION[enemy.attack];
            const weapon = SWORD_ATTACK_WEAPON[enemy.attack];
            const timeToHit = enemy.hitAt - snapshot.elapsed;
            this.ui.setSwordCue(true, SWORD_CUE_ROTATION[dir], weapon, timeToHit <= this.config.swordplay.perfectWindowMs / 1000);
        } else {
            this.ui.setSwordCue(false, 0, 'blade', false);
        }
        const staggered = snapshot.phase === 'playing' && enemy.state === 'staggered';
        if (staggered) {
            if (!this.swordShownStagger) this.swordShownStagger = true;
            const ratio = sw.staggerTotal > 0 ? Math.min(1, Math.max(0, sw.staggerRemaining / sw.staggerTotal)) : 0;
            this.ui.setSwordCombo(true, ratio, 1);
        } else {
            if (this.swordShownStagger) this.swordShownStagger = false;
            this.ui.setSwordCombo(false, 0);
        }
    }

    private activeScreenIsGame(): boolean {
        return this.ui.activeScreenName === 'game';
    }

    // ------------------------------------------------------------ 帧循环

    update(dt: number): void {
        if (!this.ready) return;
        const rawDt = Math.min(0.05, Math.max(0.0001, dt || 0.0001));
        // 结算揭示延迟属于界面节奏而非玩法判定；低帧率设备上按真实时间推进，避免结果卡被拖慢
        const uiDt = Math.min(0.25, Math.max(0.0001, dt || 0.0001));
        this.refreshViewport();

        if (!this.booted) {
            this.bootFrames += 1;
            this.ui.update(rawDt);
            if (this.bootFrames >= 2) {
                this.booted = true;
                this.ui.setActiveScreen('menu');
                this.syncMenuUi();
            }
            return;
        }

        if (this.paused || this.debugFreeze || this.adPlaying) {
            this.ui.update(rawDt);
            return;
        }

        if (this.resumeCountdown > 0) {
            this.resumeCountdown = Math.max(0, this.resumeCountdown - rawDt);
            const total = this.config.countdownMs / 1000;
            const n = Math.max(1, Math.min(3, Math.ceil(this.resumeCountdown / (total / 3) - 0.0001)));
            if (n !== this.resumeCountdownShown) {
                this.resumeCountdownShown = n;
                this.ui.setCountdown(String(n), 'number');
                this.sfx.countdownTick(false);
            }
            if (this.resumeCountdown > 0) {
                this.ui.update(rawDt);
                return;
            }
            this.lastCountdownNumber = 0;
            if (this.engine.getSnapshot().phase === 'playing') {
                this.ui.setCountdown(t('go'), 'go');
                this.countdownGoTimer = 0.72;
            }
        }

        let simDt = rawDt;
        if (this.hitStop > 0) {
            this.hitStop = Math.max(0, this.hitStop - rawDt);
            simDt = 0;
        }
        if (this.defeatStingTimer > 0) {
            this.defeatStingTimer -= rawDt;
            if (this.defeatStingTimer <= 0) this.playDefeatSound();
        }

        this.engine.step(simDt);
        const events = this.engine.drainEvents();
        if (events.length > 0) this.handleEvents(events);

        const snapshot = this.engine.getSnapshot();
        this.renderer.update(simDt, snapshot);
        this.updateUi(rawDt, uiDt, snapshot);
        this.ui.update(rawDt);
    }

    // ------------------------------------------------------------ 输入

    private bindInput(): void {
        input.on(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.on(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.on(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.on(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        input.on(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
        input.on(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        input.on(Input.EventType.MOUSE_UP, this.onMouseUp, this);
        input.on(Input.EventType.KEY_DOWN, this.onCocosKeyDown, this);
        input.on(Input.EventType.KEY_UP, this.onCocosKeyUp, this);
    }

    private unbindInput(): void {
        input.off(Input.EventType.TOUCH_START, this.onTouchStart, this);
        input.off(Input.EventType.TOUCH_MOVE, this.onTouchMove, this);
        input.off(Input.EventType.TOUCH_END, this.onTouchEnd, this);
        input.off(Input.EventType.TOUCH_CANCEL, this.onTouchEnd, this);
        input.off(Input.EventType.MOUSE_DOWN, this.onMouseDown, this);
        input.off(Input.EventType.MOUSE_MOVE, this.onMouseMove, this);
        input.off(Input.EventType.MOUSE_UP, this.onMouseUp, this);
        input.off(Input.EventType.KEY_DOWN, this.onCocosKeyDown, this);
        input.off(Input.EventType.KEY_UP, this.onCocosKeyUp, this);
    }

    private touchUILocation(event: EventTouch | EventMouse): { x: number; y: number } {
        const loc = (event as unknown as { getUILocation(): { x: number; y: number } }).getUILocation();
        return { x: loc.x, y: loc.y };
    }

    private onTouchStart(event: EventTouch): void {
        this.lastTouchAt = Date.now();
        const idNum = event.getID();
        const id = `t${idNum ?? 0}`;
        if (this.pointers.has(id)) return;
        const loc = this.touchUILocation(event);
        this.handlePointerDown(id, loc.x, loc.y);
    }

    private onTouchMove(event: EventTouch): void {
        const id = `t${event.getID() ?? 0}`;
        const loc = this.touchUILocation(event);
        this.handlePointerMove(id, loc.x, loc.y);
    }

    private onTouchEnd(event: EventTouch): void {
        const id = `t${event.getID() ?? 0}`;
        this.handlePointerUp(id);
    }

    private onMouseDown(event: EventMouse): void {
        if (Date.now() - this.lastTouchAt < 800) return;
        if (event.getButton() !== EventMouse.BUTTON_LEFT) return;
        if (this.mousePointerId) return;
        this.mousePointerId = 'mouse';
        const loc = this.touchUILocation(event);
        this.handlePointerDown('mouse', loc.x, loc.y);
    }

    private onMouseMove(event: EventMouse): void {
        if (!this.mousePointerId) return;
        const loc = this.touchUILocation(event);
        this.handlePointerMove(this.mousePointerId, loc.x, loc.y);
    }

    private onMouseUp(_event: EventMouse): void {
        if (!this.mousePointerId) return;
        const id = this.mousePointerId;
        this.mousePointerId = null;
        this.handlePointerUp(id);
    }

    private handlePointerDown(id: string, x: number, y: number): void {
        if (this.adPlaying) return;
        this.unlockAudio();
        const pointer: ActivePointer = { id, startX: x, startY: y, lastX: x, lastY: y };
        const hit = this.ui.hitTest(x, y);
        const phase = this.engine.getSnapshot().phase;

        if (this.paused) {
            if (hit === 'pause:resume') { this.sfx.click(); this.resumeGame(); }
            else if (hit === 'pause:restart') { this.sfx.click(); this.restartFromPause(); }
            else if (hit === 'pause:home') { this.backToMenuFromPause(); }
            this.pointers.set(id, pointer);
            return;
        }

        if (this.ui.activeScreenName === 'menu') {
            if (hit === 'menu:start') {
                this.startRound();
            } else if (hit === 'menu:music') {
                this.toggleMusic();
            } else if (hit?.startsWith('mode:')) {
                const mode = hit.slice(5);
                if (isGameMode(mode)) this.selectMode(mode);
            } else if (hit?.startsWith('diff:')) {
                const diff = hit.slice(5);
                if (isDifficultyId(diff)) this.selectDifficulty(diff);
            } else if (hit?.startsWith('dur:')) {
                const sec = Number(hit.slice(4));
                if (isDurationOption(sec)) this.selectDuration(sec);
            }
            this.pointers.set(id, pointer);
            return;
        }

        if (this.ui.activeScreenName === 'result') {
            if (this.resultShown) {
                if (hit === 'result:retry') this.startRound();
                else if (hit === 'result:home') this.goHome();
            }
            this.pointers.set(id, pointer);
            return;
        }

        if (this.ui.activeScreenName === 'game') {
            if (hit === 'game:pause') {
                this.sfx.click();
                this.pauseGame(true, true);
                this.pointers.set(id, pointer);
                return;
            }
            if (phase !== 'playing' || this.resumeCountdown > 0) {
                this.pointers.set(id, pointer);
                return;
            }

            if (hit === 'pad:strike' || hit === 'pad:block') {
                const pad = hit === 'pad:strike' ? 'strike' : 'block';
                pointer.pad = pad;
                this.ui.setPadPressed(pad, true);
                this.triggerPadAction(pad);
                if (this.currentMode === 'swordplay' && this.swordInputActive()) {
                    pointer.swipeWeapon = pad === 'strike' ? 'blade' : 'shield';
                    pointer.swipeFired = false;
                }
            } else if (this.currentMode === 'swordplay' && this.swordInputActive()) {
                pointer.swipeWeapon = this.ui.getSwordSide(x);
                pointer.swipeFired = false;
            }
        }
        this.pointers.set(id, pointer);
    }

    private triggerPadAction(pad: 'strike' | 'block'): void {
        const snapshot = this.engine.getSnapshot();
        if (snapshot.phase === 'playing' && this.resumeCountdown === 0) {
            if (pad === 'strike') this.engine.pressThrust();
            else this.engine.pressShield();
        } else {
            this.ui.pulsePad(pad);
        }
    }

    private handlePointerMove(id: string, x: number, y: number): void {
        const pointer = this.pointers.get(id);
        if (!pointer) return;
        pointer.lastX = x;
        pointer.lastY = y;
        if (!pointer.swipeWeapon || pointer.swipeFired || !this.swordInputActive()) return;
        const s = this.ui.getDesignSize().scale;
        const dx = x - pointer.startX;
        const dyDown = -(y - pointer.startY);
        if (Math.hypot(dx, dyDown) < 28 * s) return;
        pointer.swipeFired = true;
        this.unlockAudio();
        this.swordEngine.swipe(classifySwipe(dx, dyDown), pointer.swipeWeapon);
    }

    private handlePointerUp(id: string): void {
        const pointer = this.pointers.get(id);
        if (!pointer) return;
        if (pointer.pad) {
            this.ui.setPadPressed(pointer.pad, false);
        }
        this.pointers.delete(id);
    }

    private swordInputActive(): boolean {
        if (this.currentMode !== 'swordplay' || this.paused || this.adPlaying || this.debugFreeze || this.resumeCountdown > 0) return false;
        return this.engine.getSnapshot().phase === 'playing';
    }

    private normalizeDomKey(key: string): string {
        if (key === ' ') return 'space';
        if (key === 'Enter') return 'enter';
        if (key === 'Escape') return 'escape';
        if (key === 'ArrowLeft') return 'arrowleft';
        if (key === 'ArrowRight') return 'arrowright';
        if (key === 'ArrowUp') return 'arrowup';
        if (key === 'ArrowDown') return 'arrowdown';
        return key.length === 1 ? key.toLowerCase() : '';
    }

    private onCocosKeyDown(event: EventKeyboard): void {
        const token = this.keyCodeToToken(event.keyCode);
        if (!token) return;
        if (this.pressedKeys.has(token)) return;
        this.pressedKeys.add(token);
        this.handleKeyDown(token, false);
    }

    private onCocosKeyUp(event: EventKeyboard): void {
        const token = this.keyCodeToToken(event.keyCode);
        if (token) this.handleKeyUp(token);
    }

    private keyCodeToToken(code: KeyCode): string {
        const map: Partial<Record<KeyCode, string>> = {
            [KeyCode.KEY_A]: 'a', [KeyCode.KEY_D]: 'd', [KeyCode.KEY_J]: 'j', [KeyCode.KEY_K]: 'k',
            [KeyCode.KEY_P]: 'p', [KeyCode.KEY_Q]: 'q', [KeyCode.KEY_W]: 'w', [KeyCode.KEY_E]: 'e',
            [KeyCode.KEY_R]: 'r', [KeyCode.ARROW_LEFT]: 'arrowleft', [KeyCode.ARROW_RIGHT]: 'arrowright',
            [KeyCode.ARROW_UP]: 'arrowup', [KeyCode.ARROW_DOWN]: 'arrowdown', [KeyCode.ENTER]: 'enter',
            [KeyCode.ESCAPE]: 'escape', [KeyCode.SPACE]: 'space',
        };
        return map[code] ?? '';
    }

    private handleKeyUp(token: string): void {
        this.pressedKeys.delete(token);
    }

    private handleKeyDown(token: string, _repeat: boolean): void {
        if (this.adPlaying) return;
        const phase = this.engine.getSnapshot().phase;
        if (this.paused) {
            if (token === 'enter' || token === 'space' || token === 'escape' || token === 'p') {
                this.resumeGame();
            }
            return;
        }
        if ((phase === 'playing' || phase === 'countdown') && (token === 'p' || token === 'escape')) {
            this.unlockAudio();
            this.pauseGame(true, true);
            return;
        }
        if (phase === 'menu') {
            if (token === 'enter' || token === 'space') this.startRound();
            return;
        }
        if (phase === 'result') {
            if (token === 'escape') {
                if (this.resultShown) this.goHome();
                return;
            }
            if (this.resultShown && (token === 'enter' || token === 'space')) this.startRound();
            return;
        }
        if (phase !== 'playing' || this.resumeCountdown > 0) return;

        if (this.currentMode === 'swordplay') {
            const keyMap: Record<string, { direction: SwordDirection; weapon: SwordplayWeapon }> = {
                q: { direction: 'upLeft', weapon: 'blade' },
                w: { direction: 'up', weapon: 'blade' },
                e: { direction: 'upRight', weapon: 'blade' },
                arrowleft: { direction: 'left', weapon: 'shield' },
                arrowright: { direction: 'right', weapon: 'shield' },
                arrowdown: { direction: 'down', weapon: 'shield' },
            };
            const keySwipe = keyMap[token];
            if (keySwipe) {
                this.unlockAudio();
                this.swordEngine.swipe(keySwipe.direction, keySwipe.weapon);
                return;
            }
            if (token === 'j') {
                this.unlockAudio();
                this.swordEngine.pressThrust();
                this.ui.pulsePad('strike');
                return;
            }
            if (token === 'k' || token === 'space') {
                this.unlockAudio();
                this.swordEngine.pressShield();
                this.ui.pulsePad('block');
            }
            return;
        }

        if (token === 'a' || token === 'j' || token === 'arrowleft') {
            this.unlockAudio();
            this.engine.pressThrust();
            this.ui.pulsePad('strike');
            return;
        }
        if (token === 'd' || token === 'k' || token === 'arrowright' || token === 'arrowdown' || token === 'space') {
            this.unlockAudio();
            this.engine.pressShield();
            this.ui.pulsePad('block');
        }
    }

    // ------------------------------------------------------------ 调试钩子

    private buildTimeline(spec: Array<{ type: AttackType; startAt: number }>): AttackEvent[] {
        return spec.map((item, index) => {
            const sword = this.currentMode === 'swordplay';
            const windup = (sword
                ? this.config.swordplay.windupMs
                : item.type === 'thrust' ? this.config.enemy.thrustWindupMs : this.config.enemy.chopWindupMs) / 1000;
            const recovery = (sword
                ? this.config.swordplay.recoveryMs
                : item.type === 'thrust' ? this.config.enemy.thrustRecoveryMs : this.config.enemy.chopRecoveryMs) / 1000;
            const hitAt = item.startAt + windup;
            return { index, type: item.type, startAt: item.startAt, hitAt, endAt: hitAt + recovery, windup, recovery };
        });
    }

    private installDebugHook(): void {
        const thisRef = this;
        const hook = {
            get engine() { return thisRef.engine; },
            renderer: this.renderer,
            sfx: this.sfx,
            config: this.config,
            startRound: () => this.startRound(),
            debugPlay: (spec: Array<{ type: AttackType; startAt: number }>) => this.startRound(this.buildTimeline(spec)),
            setFreeze: (freeze: boolean) => { this.debugFreeze = freeze; },
            getDifficulty: () => this.currentDifficulty,
            selectDifficulty: (id: DifficultyId, silent = true) => this.selectDifficulty(id, { silent, persist: false }),
            getDuration: () => this.currentDurationSec,
            selectDuration: (sec: DurationSec, silent = true) => this.selectDuration(sec, { silent, persist: false }),
            getMode: () => this.currentMode,
            selectMode: (mode: GameMode, silent = true) => this.selectMode(mode, { silent, persist: false }),
            swipe: (dir: SwordDirection, weapon: SwordplayWeapon = 'blade') => this.swordEngine.swipe(dir, weapon),
            swordTap: (kind: 'slash' | 'bash') => {
                if (kind === 'slash') this.swordEngine.pressThrust();
                else this.swordEngine.pressShield();
            },
            getPauseState: () => ({
                paused: this.paused,
                pauseByUser: this.pauseByUser,
                resumeCountdown: this.resumeCountdown,
                overlayVisible: this.ui.isPauseVisible(),
            }),
            getMusicEnabled: () => this.musicEnabled,
            getAudioState: () => ({
                state: this.sfx.contextState,
                // 兼容冒烟断言：BGM 正在播放时为 1（原程序化小节调度已替换为循环 AudioSource）
                bars: this.bgmSource?.playing ? 1 : 0,
                unlocked: this.sfx.isUnlocked,
                music: this.bgmSource?.playing === true,
                musicEnabled: this.musicEnabled,
                bgmLoaded: !!this.bgmClip,
                bgmLoop: this.bgmSource?.loop === true,
                bgmState: this.bgmSource ? this.bgmSource.state : -1,
                bgmTime: this.bgmSource ? Math.round(this.bgmSource.currentTime * 100) / 100 : 0,
                bgmDuration: this.bgmSource ? Math.round(this.bgmSource.duration * 100) / 100 : 0,
                bgmPaused: this.bgmGamePaused,
                bgmEngaged: this.bgmEngaged,
                bgmVolume: this.bgmSource ? this.bgmSource.volume : BGM_VOLUME,
                defeatVoiceLoaded: !!this.defeatVoiceClip,
                defeatVoicePlays: this.defeatVoicePlays,
                defeatVoiceVolume: this.defeatVoiceSource ? this.defeatVoiceSource.volume : DEFEAT_VOICE_VOLUME,
            }),
            goHome: () => this.goHome(),
            pauseGame: (needsGesture: boolean, byUser?: boolean) => this.pauseGame(needsGesture, byUser),
            resumeGame: () => this.resumeGame(),
            getSnapshot: () => this.engine.getSnapshot(),
            getTimeline: () => this.engine.getTimeline(),
            getAdState: () => ({
                adPlaying: this.adPlaying,
                completedRounds: this.completedRounds,
                lastInterstitialAt: this.lastInterstitialAt,
                revivedThisRound: this.revivedThisRound,
            }),
            getPlatformInfo: () => ({ platform: 'web', adsConfigured: false, rewardedConfigured: false }),
        };
        this.lastDebugPrev = hook;
        const g = globalThis as unknown as { __daodun?: unknown };
        g.__daodun = hook;
    }
}
