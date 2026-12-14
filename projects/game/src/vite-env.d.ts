/// <reference types="vite/client" />

import type { Sfx } from './audio/sfx';
import type { GameConfig } from './config';
import type { GameEngine } from './game/engine';
import type { DifficultyId } from './game/difficulty';
import type { AttackEvent, AttackType, GameSnapshot } from './game/types';
import type { GameRenderer } from './render/GameRenderer';

declare global {
  interface Window {
    __daodun?: {
      engine: GameEngine;
      renderer: GameRenderer;
      sfx: Sfx;
      config: GameConfig;
      startRound: () => void;
      debugPlay: (spec: Array<{ type: AttackType; startAt: number }>) => void;
      setFreeze: (freeze: boolean) => void;
      getDifficulty: () => DifficultyId;
      selectDifficulty: (id: DifficultyId, silent?: boolean) => void;
      goHome: () => void;
      pauseGame: (needsGesture: boolean) => void;
      resumeGame: () => void;
      getSnapshot: () => GameSnapshot;
      getTimeline: () => readonly AttackEvent[];
    };
  }
}

export {};
