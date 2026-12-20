/// <reference types="vite/client" />

import type { Sfx } from './audio/sfx';
import type { GameConfig } from './config';
import type { GameEngine } from './game/engine';
import type { SwordplayEngine } from './game/swordplay';
import type { DifficultyId, DurationSec, GameMode } from './game/difficulty';
import type { AttackEvent, AttackType, GameSnapshot, SwordDirection } from './game/types';
import type { GameRenderer } from './render/GameRenderer';

declare global {
  const __PLATFORM__: 'youtube' | 'facebook' | 'crazygames' | 'poki' | 'y8' | 'gamemonetize' | 'gamedistribution' | 'taptap' | 'web';
  const __FB_INTERSTITIAL_PLACEMENT_ID__: string;
  const __FB_REWARDED_PLACEMENT_ID__: string;
  const __Y8_APP_ID__: string;
  const __Y8_GAME_ID__: string;
  const __GM_GAME_ID__: string;
  interface Window {
    __daodun?: {
      readonly engine: GameEngine | SwordplayEngine;
      renderer: GameRenderer;
      sfx: Sfx;
      config: GameConfig;
      startRound: () => void;
      debugPlay: (spec: Array<{ type: AttackType; startAt: number }>) => void;
      setFreeze: (freeze: boolean) => void;
      getDifficulty: () => DifficultyId;
      selectDifficulty: (id: DifficultyId, silent?: boolean) => void;
      getDuration: () => DurationSec;
      selectDuration: (sec: DurationSec, silent?: boolean) => void;
      getMode: () => GameMode;
      selectMode: (mode: GameMode, silent?: boolean) => void;
      swipe: (dir: SwordDirection) => void;
      swordTap: (kind: 'slash' | 'bash') => void;
      getPauseState: () => { paused: boolean; pauseByUser: boolean; resumeCountdown: number; overlayVisible: boolean };
      getMusicEnabled: () => boolean;
      getAudioState: () => { state: string; bars: number; unlocked: boolean; music: boolean };
      goHome: () => void;
      pauseGame: (needsGesture: boolean, byUser?: boolean) => void;
      resumeGame: () => void;
      getSnapshot: () => GameSnapshot;
      getTimeline: () => readonly AttackEvent[];
      getAdState: () => {
        adPlaying: boolean;
        completedRounds: number;
        lastInterstitialAt: number | null;
        revivedThisRound: boolean;
      };
      getPlatformInfo: () => {
        platform: 'youtube' | 'facebook' | 'crazygames' | 'poki' | 'y8' | 'gamemonetize' | 'gamedistribution' | 'taptap' | 'web';
        adsConfigured: boolean;
        rewardedConfigured: boolean;
      };
    };
  }
}

export {};
