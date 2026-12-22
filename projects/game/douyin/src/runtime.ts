/** 主流程与 Feed/Detail 场景共享的运行时接口。 */
import type { GameConfig } from '../../src/config';
import type { GameEngine } from '../../src/game/engine';
import type { SwordplayEngine } from '../../src/game/swordplay';
import type { DifficultyId, DurationSec, GameMode } from '../../src/game/difficulty';
import type { GameSnapshot } from '../../src/game/types';
import type { AudioPlayer } from './audio/audio';
import type { ArchiveStore } from './platform/archive';
import type { GameRenderer } from './render/GameRenderer';
import type { Feedback } from './ui/feedback';
import type { UiLayout } from './ui/layout';

export interface Runtime {
  /** 经典 / 狂暴引擎（GameEngine）；剑斗使用独立的 SwordplayEngine */
  classicEngine: GameEngine;
  swordEngine: SwordplayEngine;
  /** 当前模式对应的引擎（ctx.mode === 'swordplay' 时为 swordEngine，否则 classicEngine） */
  engine: GameEngine | SwordplayEngine;
  mode: GameMode;
  renderer: GameRenderer;
  audio: AudioPlayer;
  archive: ArchiveStore;
  config: GameConfig;
  feedback: Feedback;
  difficulty: DifficultyId;
  durationSec: DurationSec;
  /** 切换玩法模式：同步当前引擎并重算运行时配置（不落盘，落盘由场景调用 archive.setPrefs）。 */
  setMode(mode: GameMode): void;
  getLayout(): UiLayout;
  applyRuntimeConfig(): void;
  servePrefs(): void;
  getSnapshot(): GameSnapshot;
}

export interface Scene {
  mount?(): void;
  unmount?(): void;
  /** 推进场景逻辑；返回给渲染器的视觉时间步长（顿帧时为 0）。 */
  update(dt: number, now: number): number;
  pointerDown(x: number, y: number, id: number): void;
  pointerMove?(x: number, y: number, id: number): void;
  pointerUp(x: number, y: number, id: number): void;
  pointerCancel(id: number): void;
  releaseInputs(): void;
  /** 填充本场景相关的 HUD 字段。 */
  fillUi(ui: any): void;
}
