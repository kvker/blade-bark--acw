/** 抖音小站音频：全部播放包内离线 MP3，使用固定实例池避免每次触发新建 Audio。 */

type PoolName =
  | 'click'
  | 'countdown_tick'
  | 'countdown_go'
  | 'start'
  | 'player_thrust'
  | 'whiff'
  | 'block'
  | 'counter'
  | 'hit'
  | 'hit_shield_broken'
  | 'urgent_tick'
  | 'victory'
  | 'defeat'
  | 'result_reveal_victory'
  | 'result_reveal_defeat'
  | 'enemy_strike_thrust'
  | 'enemy_strike_chop'
  | 'windup_thrust_easy'
  | 'windup_thrust_normal'
  | 'windup_thrust_hard'
  | 'windup_thrust_hell'
  | 'windup_chop_easy'
  | 'windup_chop_normal'
  | 'windup_chop_hard'
  | 'windup_chop_hell';

const POOL_SIZE = 3;

const AUDIO_FILES: Record<PoolName, string> = {
  click: 'assets/audio/click.mp3',
  countdown_tick: 'assets/audio/countdown_tick.mp3',
  countdown_go: 'assets/audio/countdown_go.mp3',
  start: 'assets/audio/start.mp3',
  player_thrust: 'assets/audio/player_thrust.mp3',
  whiff: 'assets/audio/whiff.mp3',
  block: 'assets/audio/block.mp3',
  counter: 'assets/audio/counter.mp3',
  hit: 'assets/audio/hit.mp3',
  hit_shield_broken: 'assets/audio/hit_shield_broken.mp3',
  urgent_tick: 'assets/audio/urgent_tick.mp3',
  victory: 'assets/audio/victory.mp3',
  defeat: 'assets/audio/defeat.mp3',
  result_reveal_victory: 'assets/audio/result_reveal_victory.mp3',
  result_reveal_defeat: 'assets/audio/result_reveal_defeat.mp3',
  enemy_strike_thrust: 'assets/audio/enemy_strike_thrust.mp3',
  enemy_strike_chop: 'assets/audio/enemy_strike_chop.mp3',
  windup_thrust_easy: 'assets/audio/windup_thrust_easy.mp3',
  windup_thrust_normal: 'assets/audio/windup_thrust_normal.mp3',
  windup_thrust_hard: 'assets/audio/windup_thrust_hard.mp3',
  windup_thrust_hell: 'assets/audio/windup_thrust_hell.mp3',
  windup_chop_easy: 'assets/audio/windup_chop_easy.mp3',
  windup_chop_normal: 'assets/audio/windup_chop_normal.mp3',
  windup_chop_hard: 'assets/audio/windup_chop_hard.mp3',
  windup_chop_hell: 'assets/audio/windup_chop_hell.mp3',
};

function makeAudio(src: string): HTMLAudioElement | null {
  try {
    const el = document.createElement('audio');
    el.preload = 'auto';
    el.volume = 1;
    el.src = src;
    return el;
  } catch {
    return null;
  }
}

export class AudioPlayer {
  private pools = new Map<string, { els: Array<HTMLAudioElement | null>; idx: number }>();
  private ambient: HTMLAudioElement | null = null;
  private unlocked = false;
  private pausedByHost = false;
  private enabled = true;

  constructor() {
    for (const name of Object.keys(AUDIO_FILES) as PoolName[]) {
      const els: Array<HTMLAudioElement | null> = [];
      for (let i = 0; i < POOL_SIZE; i++) {
        const el = makeAudio(AUDIO_FILES[name]);
        els.push(el);
      }
      this.pools.set(name, { els, idx: 0 });
    }
    // 环境风声循环播放，只用一份固定实例
    this.ambient = makeAudio('assets/audio/ambient.mp3');
    if (this.ambient) {
      this.ambient.loop = true;
      this.ambient.volume = 0.9;
    }
  }

  /** 首次有效触摸后解锁音频（浏览器/宿主自动播放策略）。 */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (!this.pausedByHost && this.enabled) void this.ambient?.play?.().catch(() => undefined);
  }

  private play(name: string): void {
    if (!this.unlocked || !this.enabled || this.pausedByHost) return;
    const pool = this.pools.get(name);
    if (!pool) return;
    const el = pool.els[pool.idx % pool.els.length];
    pool.idx += 1;
    if (!el) return;
    try {
      el.currentTime = 0;
      void el.play?.().catch(() => undefined);
    } catch {
      /* ignore */
    }
  }

  click(): void {
    this.play('click');
  }
  countdownTick(final: boolean): void {
    this.play(final ? 'countdown_go' : 'countdown_tick');
  }
  start(): void {
    this.play('start');
  }
  enemyWindup(type: 'thrust' | 'chop', difficulty: string): void {
    const d = ['easy', 'normal', 'hard', 'hell'].includes(difficulty) ? difficulty : 'normal';
    this.play(`windup_${type}_${d}`);
  }
  enemyStrike(type: 'thrust' | 'chop'): void {
    this.play(type === 'thrust' ? 'enemy_strike_thrust' : 'enemy_strike_chop');
  }
  playerThrust(): void {
    this.play('player_thrust');
  }
  whiff(): void {
    this.play('whiff');
  }
  block(): void {
    this.play('block');
  }
  counter(): void {
    this.play('counter');
  }
  hit(reason: 'impaled' | 'shield_broken' | 'sliced'): void {
    this.play(reason === 'shield_broken' ? 'hit_shield_broken' : 'hit');
  }
  urgentTick(): void {
    this.play('urgent_tick');
  }
  victory(): void {
    this.play('victory');
  }
  defeat(): void {
    this.play('defeat');
  }
  resultReveal(victory: boolean): void {
    this.play(victory ? 'result_reveal_victory' : 'result_reveal_defeat');
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (this.ambient) this.ambient.volume = enabled ? 0.9 : 0;
  }

  setPaused(paused: boolean): void {
    this.pausedByHost = paused;
    if (paused) {
      try {
        this.ambient?.pause?.();
      } catch {
        /* ignore */
      }
      for (const pool of this.pools.values()) {
        for (const el of pool.els) {
          try {
            el?.pause?.();
          } catch {
            /* ignore */
          }
        }
      }
    } else if (this.unlocked && this.enabled) {
      void this.ambient?.play?.().catch(() => undefined);
    }
  }
}
