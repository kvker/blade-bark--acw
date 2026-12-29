/**
 * WebAudio 音效与环境氛围声（程序化合成，不依赖外部音频资源）。
 * 首次用户手势时 unlock()，之后所有音效与氛围声都走 master gain。
 * 静音 / 暂停由主流程通过 setEnabled / setPaused 控制（对接 YouTube 静音与暂停）。
 * 背景音乐已改为 GameRoot 通过 Cocos AudioSource 循环播放 assets/resources/audio/bgm_bibilabu.mp3，
 * 此处不再合成 BGM，避免与外部循环音乐叠加。
 */

import type { AttackType } from '../game/types';

export class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private enabled = true;
  private paused = false;
  private unlocked = false;

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  /** 必须在用户手势中调用（点击开始、按键等）。 */
  unlock(): void {
    if (this.unlocked) {
      this.resumeContext();
      return;
    }
    try {
      const win = typeof window !== 'undefined'
        ? (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext })
        : null;
      const Ctor: typeof AudioContext | undefined = win?.AudioContext ?? win?.webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      // 手势内立刻 resume，并用一个静音 BufferSource 解锁 iOS Safari / WKWebView 的输出路由
      void ctx.resume().catch(() => undefined);
      try {
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1, 1, 22050);
        silent.connect(ctx.destination);
        silent.start(0);
      } catch {
        /* 静音 buffer 不可用时忽略 */
      }

      const master = ctx.createGain();
      master.gain.value = this.targetGain();
      master.connect(ctx.destination);
      this.master = master;

      // 1 秒白噪声缓冲，所有 whoosh / 撞击噪声都复用它
      const len = Math.floor(ctx.sampleRate * 1.2);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.04 * white) / 1.04;
        data[i] = white * 0.7 + last * 2.2;
      }
      this.noiseBuffer = buf;

      this.startAmbient();
      this.unlocked = true;
      this.resumeContext();
    } catch {
      this.resetAudio();
    }
  }

  /** 释放失败/重置时的全部音频状态，保证下一次手势能干净地重新解锁。 */
  private resetAudio(): void {
    try {
      void this.ctx?.close?.().catch(() => undefined);
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.ambientGain = null;
    this.unlocked = false;
  }

  /** 必要时恢复 AudioContext（覆盖 Chrome 的 suspended 与 iOS Safari 的 interrupted）。 */
  private resumeContext(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    } catch {
      /* ignore */
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.rampMaster(0.08);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.rampMaster(0.12);
    if (!paused) this.resumeContext();
  }

  /** 调试 / 自动化：AudioContext 当前状态（'running' / 'suspended' / 'interrupted' / 'closed' / 'none'）。 */
  get contextState(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  private targetGain(): number {
    return this.enabled && !this.paused ? 0.9 : 0.0001;
  }

  private rampMaster(time = 0.06): void {
    if (!this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(this.targetGain(), t, time);
  }

  private startAmbient(): void {
    const ctx = this.ctx;
    const master = this.master;
    const buf = this.noiseBuffer;
    if (!ctx || !master || !buf || this.ambientGain) return;

    const amb = ctx.createGain();
    amb.gain.value = 0.045;
    amb.connect(master);
    this.ambientGain = amb;

    // 夜风：循环噪声 + 缓慢摆动的低通
    const wind = ctx.createBufferSource();
    wind.buffer = buf;
    wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 320;
    windFilter.Q.value = 0.6;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.55;
    wind.connect(windFilter).connect(windGain).connect(amb);
    wind.start();

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(windFilter.frequency);
    lfo.start();
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.13;
    const gustGain = ctx.createGain();
    gustGain.gain.value = 0.2;
    gust.connect(gustGain).connect(windGain.gain);
    gust.start();

    // 低沉的血月氛围长音
    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.16;
    droneGain.connect(amb);
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 210;
    droneFilter.connect(droneGain);
    for (const [freq, gainValue, type] of [
      [55, 0.5, 'sine'],
      [82.4, 0.25, 'sine'],
      [110.2, 0.12, 'triangle'],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gainValue;
      osc.connect(g).connect(droneFilter);
      osc.start();
    }
  }

  // ------------------------------------------------------------ 基础发声单元

  private tone(opts: {
    freq: number;
    endFreq?: number;
    type?: OscillatorType;
    dur: number;
    gain: number;
    attack?: number;
    when?: number;
    detune?: number;
    filterFreq?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || !this.enabled || this.paused) return;
    const t0 = ctx.currentTime + (opts.when ?? 0);
    const osc = ctx.createOscillator();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(20, opts.freq), t0);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.endFreq), t0 + opts.dur);
    }
    if (opts.detune) osc.detune.value = opts.detune;
    const g = ctx.createGain();
    const attack = Math.max(0.002, opts.attack ?? 0.008);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(opts.gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    if (opts.filterFreq) {
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = opts.filterFreq;
      osc.connect(filter).connect(g).connect(master);
    } else {
      osc.connect(g).connect(master);
    }
    osc.start(t0);
    osc.stop(t0 + opts.dur + 0.03);
  }

  private noise(opts: {
    dur: number;
    gain: number;
    type?: BiquadFilterType;
    freq: number;
    endFreq?: number;
    q?: number;
    attack?: number;
    when?: number;
    playbackRate?: number;
  }): void {
    const ctx = this.ctx;
    const master = this.master;
    const buf = this.noiseBuffer;
    if (!ctx || !master || !buf || !this.enabled || this.paused) return;
    const t0 = ctx.currentTime + (opts.when ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.playbackRate.value = opts.playbackRate ?? 1;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.type ?? 'bandpass';
    filter.frequency.setValueAtTime(opts.freq, t0);
    if (opts.endFreq) filter.frequency.exponentialRampToValueAtTime(Math.max(30, opts.endFreq), t0 + opts.dur);
    filter.Q.value = opts.q ?? 1.1;
    const g = ctx.createGain();
    const attack = Math.max(0.002, opts.attack ?? 0.012);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(opts.gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);
    src.connect(filter).connect(g).connect(master);
    src.start(t0, Math.random() * 0.8);
    src.stop(t0 + opts.dur + 0.04);
  }

  // ------------------------------------------------------------ 具体音效

  click(): void {
    this.tone({ freq: 640, endFreq: 880, type: 'triangle', dur: 0.09, gain: 0.12 });
    this.noise({ dur: 0.05, gain: 0.06, type: 'highpass', freq: 2200 });
  }

  countdownTick(final: boolean): void {
    if (final) {
      this.tone({ freq: 784, type: 'triangle', dur: 0.26, gain: 0.14 });
      this.tone({ freq: 1568, type: 'sine', dur: 0.32, gain: 0.08, when: 0.01 });
    } else {
      this.tone({ freq: 494, type: 'triangle', dur: 0.12, gain: 0.11 });
      this.tone({ freq: 988, type: 'sine', dur: 0.08, gain: 0.04, when: 0.005 });
    }
  }

  start(): void {
    this.tone({ freq: 523, endFreq: 784, type: 'triangle', dur: 0.22, gain: 0.12 });
    this.noise({ dur: 0.22, gain: 0.08, type: 'bandpass', freq: 600, endFreq: 2600, q: 0.8 });
  }

  /** animationScale 跟随难度缩放前摇提示音时长（简单 2 / 普通 1 / 困难 0.75 / 地狱 0.5）。 */
  enemyWindup(type: AttackType, animationScale = 1): void {
    const s = Math.max(0.45, Math.min(2.05, animationScale));
    if (type === 'thrust') {
      // 刺击前摇：金属拉伸的细长“锵——”
      this.tone({ freq: 1320, endFreq: 2350, type: 'triangle', dur: 0.42 * s, gain: 0.055, attack: 0.03 });
      this.tone({ freq: 1980, endFreq: 3100, type: 'sine', dur: 0.36 * s, gain: 0.03, attack: 0.04, when: 0.04 * s });
      this.noise({ dur: 0.4 * s, gain: 0.03, type: 'highpass', freq: 3200, q: 0.7, attack: 0.08 * s });
    } else {
      // 竖劈前摇：低沉上涌的举刀蓄力轰鸣 + 风声（时长与刺击同节奏，跟随难度缩放）
      this.tone({ freq: 58, endFreq: 104, type: 'sawtooth', dur: 0.6 * s, gain: 0.14, attack: 0.06 * Math.min(1, s), filterFreq: 260 });
      this.tone({ freq: 87, endFreq: 155, type: 'sine', dur: 0.55 * s, gain: 0.07, attack: 0.08 * Math.min(1, s) });
      this.noise({ dur: 0.58 * s, gain: 0.065, type: 'bandpass', freq: 220, endFreq: 950, q: 1.3, attack: 0.12 * Math.min(1, s) });
    }
  }

  enemyStrike(type: AttackType): void {
    if (type === 'thrust') {
      this.noise({ dur: 0.16, gain: 0.2, type: 'bandpass', freq: 900, endFreq: 2800, q: 0.9 });
      this.tone({ freq: 320, endFreq: 140, type: 'sawtooth', dur: 0.1, gain: 0.06, filterFreq: 900 });
    } else if (type === 'sweepLeft' || type === 'sweepRight') {
      // 下段斜扫（左下 / 右下）：由低到高的宽风声
      this.noise({ dur: 0.2, gain: 0.22, type: 'bandpass', freq: 360, endFreq: 2200, q: 1.1 });
      this.tone({ freq: 180, endFreq: 420, type: 'triangle', dur: 0.16, gain: 0.08 });
    } else {
      this.noise({ dur: 0.24, gain: 0.26, type: 'bandpass', freq: 700, endFreq: 120, q: 0.9 });
      this.tone({ freq: 110, endFreq: 42, type: 'sine', dur: 0.24, gain: 0.22 });
    }
  }

  playerThrust(): void {
    this.noise({ dur: 0.14, gain: 0.15, type: 'bandpass', freq: 1000, endFreq: 2900, q: 1.0 });
  }

  whiff(): void {
    this.noise({ dur: 0.12, gain: 0.08, type: 'bandpass', freq: 1800, endFreq: 700, q: 1.4 });
  }

  block(): void {
    // 金属格挡：明亮泛音 + 撞击噪声 + 小低音
    const partials: Array<[number, number, number]> = [
      [622, 0.34, 0.16],
      [931, 0.4, 0.11],
      [1390, 0.32, 0.085],
      [1985, 0.26, 0.06],
      [2740, 0.18, 0.04],
    ];
    for (const [freq, dur, gain] of partials) {
      this.tone({ freq, type: 'triangle', dur, gain });
      this.tone({ freq: freq * 1.505, type: 'sine', dur: dur * 0.6, gain: gain * 0.45 });
    }
    this.noise({ dur: 0.2, gain: 0.3, type: 'bandpass', freq: 3200, endFreq: 1600, q: 0.8 });
    this.tone({ freq: 150, endFreq: 62, type: 'sine', dur: 0.16, gain: 0.24 });
    this.noise({ dur: 0.08, gain: 0.1, type: 'highpass', freq: 5000, q: 0.5, when: 0.02 });
  }

  counter(): void {
    this.noise({ dur: 0.17, gain: 0.24, type: 'bandpass', freq: 3200, endFreq: 850, q: 0.9 });
    this.noise({ dur: 0.07, gain: 0.16, type: 'highpass', freq: 4200 });
    this.tone({ freq: 1046, type: 'triangle', dur: 0.38, gain: 0.15 });
    this.tone({ freq: 1568, type: 'sine', dur: 0.3, gain: 0.1, when: 0.012 });
    this.tone({ freq: 2093, type: 'sine', dur: 0.24, gain: 0.06, when: 0.02 });
    this.tone({ freq: 112, endFreq: 46, type: 'sine', dur: 0.2, gain: 0.26 });
  }

  hit(reason: 'impaled' | 'shield_broken' | 'sliced'): void {
    this.tone({ freq: 128, endFreq: 36, type: 'sine', dur: 0.42, gain: 0.4 });
    this.noise({ dur: 0.32, gain: 0.32, type: 'bandpass', freq: 420, endFreq: 90, q: 0.8 });
    this.tone({ freq: 260, endFreq: 70, type: 'sawtooth', dur: 0.34, gain: 0.12, filterFreq: 700 });
    if (reason === 'shield_broken') {
      this.noise({ dur: 0.26, gain: 0.16, type: 'highpass', freq: 3200, q: 0.6 });
      for (const f of [880, 1318, 1760]) {
        this.tone({ freq: f, endFreq: f * 0.6, type: 'triangle', dur: 0.26, gain: 0.07, when: 0.01 });
      }
    }
  }

  urgentTick(): void {
    this.tone({ freq: 988, type: 'triangle', dur: 0.06, gain: 0.07 });
  }

  victory(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    notes.forEach((freq, i) => {
      this.tone({ freq, type: 'triangle', dur: 0.9, gain: 0.13, when: i * 0.085, attack: 0.01 });
      this.tone({ freq: freq * 2, type: 'sine', dur: 0.5, gain: 0.045, when: i * 0.085 + 0.01 });
    });
    this.tone({ freq: 130.81, type: 'sine', dur: 1.2, gain: 0.12, attack: 0.15 });
    this.tone({ freq: 196, type: 'sine', dur: 1.2, gain: 0.08, attack: 0.2, when: 0.05 });
    this.noise({ dur: 0.9, gain: 0.05, type: 'highpass', freq: 5000, q: 0.5, attack: 0.3 });
  }

  defeat(): void {
    const notes = [392, 311.13, 246.94, 185, 130.81];
    notes.forEach((freq, i) => {
      const when = i * 0.15;
      // 原版只有 130–392Hz 低频，小扬声器/背景音乐下容易被淹没；提高增益并加入高八度泛音与丧钟
      this.tone({ freq, type: 'triangle', dur: 0.95, gain: 0.22, when, attack: 0.012 });
      this.tone({ freq: freq * 2, type: 'triangle', dur: 0.5, gain: 0.075, when, attack: 0.008 });
      this.tone({ freq: freq * 0.5, type: 'sine', dur: 1.0, gain: 0.1, when });
    });
    this.tone({ freq: 196, type: 'triangle', dur: 1.5, gain: 0.16, attack: 0.01 });
    this.tone({ freq: 293.66, type: 'sine', dur: 1.2, gain: 0.1, when: 0.02 });
    this.tone({ freq: 98, endFreq: 42, type: 'sawtooth', dur: 1.1, gain: 0.22, filterFreq: 360, attack: 0.02 });
    this.noise({ dur: 0.6, gain: 0.09, type: 'lowpass', freq: 700, q: 0.8, attack: 0.18 });
  }

  roundEnd(): void {
    this.tone({ freq: 660, type: 'triangle', dur: 0.12, gain: 0.1 });
  }

  /** 结算卡片出现时的轻量提示音（不抢胜负主旋律）。 */
  resultReveal(victory: boolean): void {
    if (victory) {
      this.tone({ freq: 587.33, type: 'sine', dur: 0.5, gain: 0.07, attack: 0.015 });
      this.tone({ freq: 880, type: 'sine', dur: 0.7, gain: 0.06, attack: 0.015, when: 0.09 });
      this.noise({ dur: 0.5, gain: 0.025, type: 'highpass', freq: 6200, q: 0.5, attack: 0.12 });
    } else {
      this.tone({ freq: 293.66, type: 'sine', dur: 0.55, gain: 0.08, attack: 0.015 });
      this.tone({ freq: 220, type: 'sine', dur: 0.8, gain: 0.075, attack: 0.02, when: 0.1 });
    }
  }
}
