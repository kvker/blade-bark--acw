/**
 * 微信小游戏音频：全部播放包内离线 MP3（assets/audio/*.mp3，拷贝自抖音子工程离线生成的音效），
 * 用 wx.createInnerAudioContext() 固定实例池，避免每次触发新建实例；首次触摸后解锁环境风声。
 */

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
  | 'defeat_my_shield'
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

const POOL_SIZE = 2;

export const AUDIO_FILES: Record<PoolName, string> = {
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
  // 玩家被击败后的「我的刀盾」人声（用户反馈指定音频；爱给网试听版，智深确认可用）
  defeat_my_shield: 'assets/audio/defeat_my_shield.mp3',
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

const AMBIENT_FILE = 'assets/audio/ambient.mp3';

function makeAudio(wxLike: any, src: string): any {
  try {
    if (!wxLike || typeof wxLike.createInnerAudioContext !== 'function') return null;
    const el = wxLike.createInnerAudioContext();
    el.src = src;
    el.autoplay = false;
    el.loop = false;
    try {
      el.obeyMuteSwitch = true;
    } catch {
      /* ignore */
    }
    el.onError?.(() => {
      /* 音频播放失败不影响游戏 */
    });
    return el;
  } catch {
    return null;
  }
}

export class WxAudioPlayer {
  private pools = new Map<string, { els: Array<any | null>; idx: number }>();
  private ambient: any = null;
  private unlocked = false;
  private pausedByHost = false;
  private enabled = true;

  constructor(wxLike: any) {
    for (const name of Object.keys(AUDIO_FILES) as PoolName[]) {
      const els: Array<any | null> = [];
      for (let i = 0; i < POOL_SIZE; i++) els.push(makeAudio(wxLike, AUDIO_FILES[name]));
      this.pools.set(name, { els, idx: 0 });
    }
    this.ambient = makeAudio(wxLike, AMBIENT_FILE);
    if (this.ambient) {
      try {
        this.ambient.loop = true;
        this.ambient.volume = 0.9;
      } catch {
        /* ignore */
      }
    }
  }

  /** 首次有效触摸后解锁音频（环境风声开始循环）。 */
  unlock(): void {
    if (this.unlocked) return;
    this.unlocked = true;
    if (!this.pausedByHost && this.enabled) this.playAmbient();
  }

  private playAmbient(): void {
    try {
      this.ambient?.play?.();
    } catch {
      /* ignore */
    }
  }

  private play(name: string): void {
    if (!this.unlocked || !this.enabled || this.pausedByHost) return;
    const pool = this.pools.get(name);
    if (!pool) return;
    const el = pool.els[pool.idx % pool.els.length];
    pool.idx += 1;
    if (!el) return;
    try {
      el.stop?.();
      el.currentTime = 0;
      el.play?.();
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
  /**
   * 敌人前摇提示音：剑斗新增招式（左/右斜劈、左/右下斜扫）复用现有两条音色族（与主项目 sfx 一致）——
   * thrust → 刺击音；chop / diagLeft / diagRight / sweepLeft / sweepRight → 竖劈/挥砍音。
   */
  enemyWindup(type: string, difficulty: string): void {
    const d = ['easy', 'normal', 'hard', 'hell'].includes(difficulty) ? difficulty : 'normal';
    const family = type === 'thrust' ? 'thrust' : 'chop';
    this.play(`windup_${family}_${d}`);
  }
  enemyStrike(type: string): void {
    // 刺击与下段斜扫（左下/右下）用轻快挥砍音，竖劈与左/右斜劈用重劈音
    if (type === 'thrust' || type === 'sweepLeft' || type === 'sweepRight') this.play('enemy_strike_thrust');
    else this.play('enemy_strike_chop');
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
  /** 玩家被击败（经典/狂暴/剑斗共用）：播「我的刀盾」人声（前 ~1s 人声，后接结算揭示音）。 */
  defeat(): void {
    this.play('defeat_my_shield');
  }
  resultReveal(victory: boolean): void {
    this.play(victory ? 'result_reveal_victory' : 'result_reveal_defeat');
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    try {
      if (this.ambient) this.ambient.volume = enabled ? 0.9 : 0;
    } catch {
      /* ignore */
    }
  }

  setPaused(paused: boolean): void {
    this.pausedByHost = paused;
    if (paused) {
      for (const el of [this.ambient, ...Array.from(this.pools.values()).flatMap((p) => p.els)]) {
        try {
          el?.pause?.();
        } catch {
          /* ignore */
        }
      }
    } else if (this.unlocked && this.enabled) {
      this.playAmbient();
    }
  }
}
