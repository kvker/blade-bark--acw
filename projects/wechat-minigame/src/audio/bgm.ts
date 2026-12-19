/**
 * 微信小游戏背景音乐：与主项目「血月守夜」同一份程序化哥特循环 BGM
 * （D 小调、72 BPM、16 小节无缝循环：管风琴和弦与主旋律、合唱垫底、低音踏板、定音鼓、羽管键琴分解和弦、教堂钟声 + 教堂混响），
 * 用 wx.createWebAudioContext() 实时合成，不增加包体；基础库不支持 WebAudio 时优雅降级为静音（不影响其他音效）。
 *
 * 生命周期：首次有效触摸（unlock）时创建 context 并开始调度；开关走 setEnabled（偏好持久化在 main.ts）；
 * 暂停/切后台走 setPaused（静音并 suspend context）。代码与主项目 projects/game/src/audio/sfx.ts 的 BGM 段一致。
 */

const mtof = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);

/** 16 小节和声进行：低音 MIDI + 管风琴和弦 MIDI（Dm - Bb - Gm - A）。 */
const BGM_PROGRESSION: ReadonlyArray<{ bass: number; chord: readonly number[] }> = [
  { bass: 38, chord: [50, 53, 57, 62] }, // Dm
  { bass: 38, chord: [50, 53, 57, 62] },
  { bass: 34, chord: [46, 50, 53, 58] }, // Bb
  { bass: 34, chord: [46, 50, 53, 58] },
  { bass: 31, chord: [43, 46, 50, 55] }, // Gm
  { bass: 31, chord: [43, 46, 50, 55] },
  { bass: 33, chord: [45, 49, 52, 57] }, // A
  { bass: 33, chord: [45, 49, 52, 57] },
  { bass: 38, chord: [50, 53, 57, 62] },
  { bass: 38, chord: [50, 53, 57, 62] },
  { bass: 34, chord: [46, 50, 53, 58] },
  { bass: 34, chord: [46, 50, 53, 58] },
  { bass: 31, chord: [43, 46, 50, 55] },
  { bass: 31, chord: [43, 46, 50, 55] },
  { bass: 33, chord: [45, 49, 52, 55, 61] }, // A7
  { bass: 33, chord: [45, 49, 52, 57] }, // A
];

/** 后半段（第 9–16 小节）管风琴主旋律：每项为 [MIDI, 起始拍, 持续拍]。 */
const BGM_MELODY: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[69, 0, 2], [65, 2, 2]],
  [[67, 0, 2], [65, 2, 2]],
  [[65, 0, 2], [62, 2, 2]],
  [[64, 0, 2], [65, 2, 2]],
  [[67, 0, 2], [70, 2, 2]],
  [[69, 0, 2], [67, 2, 2]],
  [[64, 0, 2], [61, 2, 2]],
  [[64, 0, 2], [61, 2, 2]],
];

const BGM_BPM = 72;
const BGM_BARS = 16;

// WebAudioContext（wx.createWebAudioContext）与标准 WebAudio 基本同构，但旧基础库可能缺个别节点/方法，统一 any + try/catch 降级。
type AnyCtx = any;

export type BgmContextFactory = (wxLike: any) => AnyCtx | null;

function defaultContextFactory(wxLike: any): AnyCtx | null {
  try {
    if (wxLike && typeof wxLike.createWebAudioContext === 'function') return wxLike.createWebAudioContext();
  } catch {
    /* ignore */
  }
  return null;
}

export class WxBgm {
  private ctx: AnyCtx | null = null;
  private master: any = null;
  private musicGain: any = null;
  private noiseBuffer: any = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private bar = 0;
  private enabled = true;
  private paused = false;
  private unlocked = false;
  private failed = false;

  constructor(
    private readonly wxLike: any,
    private readonly makeContext: BgmContextFactory = defaultContextFactory,
  ) {}

  /** 背景音乐是否已启动（WebAudio 可用且解锁后为 true）。 */
  get isRunning(): boolean {
    return !!this.musicGain;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  get isUnlocked(): boolean {
    return this.unlocked;
  }

  private targetMaster(): number {
    return this.enabled && !this.paused ? 0.9 : 0.0001;
  }

  private rampMaster(time = 0.12): void {
    if (!this.ctx || !this.master) return;
    try {
      const t = this.ctx.currentTime;
      const g = this.master.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(this.targetMaster(), t, time);
    } catch {
      /* ignore */
    }
  }

  /** 必要时恢复 WebAudioContext（覆盖 suspended 与被打断等非 running 状态）。 */
  private resumeContext(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    try {
      if (ctx.state !== 'running') {
        const r = ctx.resume?.();
        if (r && typeof r.catch === 'function') r.catch(() => undefined);
      }
    } catch {
      /* ignore */
    }
  }

  /** 释放失败/重置时的全部状态，保证下一次手势能干净地重新解锁。 */
  private resetAudio(): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    try {
      const r = this.ctx?.close?.();
      if (r && typeof r.catch === 'function') r.catch(() => undefined);
    } catch {
      /* ignore */
    }
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.noiseBuffer = null;
    this.nextTime = 0;
    this.bar = 0;
    this.unlocked = false;
  }

  /** 调试 / 自动化：WebAudioContext 当前状态（'running' / 'suspended' / 'closed' / 'none'）。 */
  get contextState(): string {
    return this.ctx ? this.ctx.state : 'none';
  }

  /** 调试 / 自动化：已调度的小节数。 */
  get scheduledBars(): number {
    return this.bar;
  }

  /** 首次用户手势中调用：创建 WebAudioContext 并启动 BGM 调度；不支持/失败则静音降级（异常时清理后可重试）。 */
  unlock(): void {
    if (this.failed) return;
    if (this.unlocked) {
      if (!this.paused) this.resumeContext();
      return;
    }
    try {
      const ctx = this.makeContext(this.wxLike);
      if (!ctx) {
        this.failed = true;
        return;
      }
      this.ctx = ctx;

      // 手势内立刻 resume（若创建时即为 suspended/非 running），并用一个静音 BufferSource 尝试解锁移动端输出路由
      this.resumeContext();
      try {
        const silent = ctx.createBufferSource();
        silent.buffer = ctx.createBuffer(1, 1, 22050);
        silent.connect(ctx.destination);
        silent.start(0);
      } catch {
        /* 静音 buffer 不可用时忽略 */
      }

      const master = ctx.createGain();
      master.gain.value = this.targetMaster();
      master.connect(ctx.destination);
      this.master = master;

      // 定音鼓噪声用的 1.2s 噪声缓冲（与主项目 Sfx 一致）
      try {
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
      } catch {
        this.noiseBuffer = null;
      }

      this.startBgm();
      this.unlocked = true;
      this.resumeContext();
    } catch {
      // 异常时完整清理 timer/ctx/gain，下一次手势可重新解锁（不会出现「音效正常但 BGM 永久不启动」）
      this.resetAudio();
    }
  }

  /** 背景音乐开关（独立于音效；偏好由 main.ts 持久化到 daodun-dog.music）。 */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!this.ctx || !this.musicGain) return;
    try {
      const t = this.ctx.currentTime;
      const g = this.musicGain.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(enabled ? 1 : 0.0001, t, 0.12);
    } catch {
      /* ignore */
    }
  }

  /** 暂停 / 切后台：静音并 suspend context；恢复时 resume（含被打断/非 running 状态）。 */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.rampMaster(0.12);
    try {
      if (!this.ctx) return;
      if (paused) {
        if (this.ctx.state === 'running' && typeof this.ctx.suspend === 'function') void this.ctx.suspend();
      } else {
        this.resumeContext();
      }
    } catch {
      /* ignore */
    }
  }

  // ------------------------------------------------------------ BGM 调度（与主项目 Sfx 同一算法）

  private startBgm(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master || this.musicGain) return;

    const bus = ctx.createGain();
    bus.gain.value = this.enabled ? 1 : 0.0001;
    bus.connect(master);

    // 大教堂混响：指数衰减噪声生成脉冲响应（干声之外再走一路湿声）
    try {
      const seconds = 2.6;
      const rate = ctx.sampleRate;
      const len = Math.floor(rate * seconds);
      const ir = ctx.createBuffer(2, len, rate);
      for (let ch = 0; ch < 2; ch++) {
        const data = ir.getChannelData(ch);
        let lp = 0;
        for (let i = 0; i < len; i++) {
          const x = i / len;
          const white = Math.random() * 2 - 1;
          lp += 0.3 * (white - lp);
          data[i] = lp * Math.pow(1 - x, 2.6);
        }
      }
      const conv = ctx.createConvolver();
      conv.buffer = ir;
      const wet = ctx.createGain();
      wet.gain.value = 0.34;
      bus.connect(conv).connect(wet).connect(master);
    } catch {
      /* 混响不可用时仅保留干声 */
    }

    this.musicGain = bus;
    this.nextTime = ctx.currentTime + 0.12;
    this.bar = 0;
    this.timer = setInterval(() => this.pumpMusic(), 120);
    this.pumpMusic();
  }

  private pumpMusic(): void {
    try {
      const ctx = this.ctx;
      if (!ctx || !this.musicGain) return;
      const beat = 60 / BGM_BPM;
      const barDur = beat * 4;
      // 后台节流/冻结后跳过已错过的小节，避免一次性补发大量节点导致卡顿和叠音
      if (this.nextTime < ctx.currentTime - barDur) {
        const missed = Math.floor((ctx.currentTime - this.nextTime) / barDur);
        this.nextTime += missed * barDur;
        this.bar += missed;
      }
      try {
        while (this.nextTime < ctx.currentTime + 1.8) {
          this.scheduleMusicBar(this.bar % BGM_BARS, this.nextTime, beat);
          this.nextTime += barDur;
          this.bar += 1;
        }
      } catch {
        /* 单次调度失败不影响后续小节 */
      }
    } catch {
      /* 单次调度失败不影响后续帧 */
    }
  }

  private scheduleMusicBar(bar: number, t0: number, beat: number): void {
    const barDur = beat * 4;
    const step = BGM_PROGRESSION[bar];

    // 管风琴和弦：每小节两个二分音符，后半拍稍轻
    for (let half = 0; half < 2; half++) {
      const when = t0 + half * beat * 2;
      for (const m of step.chord) this.organNote(m, when, beat * 2 - 0.06, half === 0 ? 0.03 : 0.022, 1100);
    }

    // 合唱铺底：整小节长音，慢起慢收
    for (const m of step.chord) this.choirNote(m + 12, t0, barDur - 0.25, 0.016, 560);

    // 低音踏板
    this.musicVoice('sine', mtof(step.bass), t0, barDur - 0.12, 0.11, { attack: 0.25, release: 0.5 });
    this.musicVoice('triangle', mtof(step.bass + 12), t0, barDur - 0.12, 0.034, { attack: 0.3, release: 0.5, lowpass: 260 });

    // 定音鼓：第 1 拍重、第 3 拍轻；第 8 / 16 小节加滚奏推向下一段
    this.timpani(t0, step.bass, 0.15);
    this.timpani(t0 + beat * 2, step.bass, 0.09);
    if (bar === 7 || bar === 15) {
      for (let i = 0; i < 6; i++) this.timpani(t0 + beat * 3 + (i * beat * 0.9) / 6, step.bass, 0.04 + i * 0.012);
    }

    // 羽管键琴分解和弦：第 5 小节起进入，后半段更清楚
    if (bar >= 4) {
      const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
      const lvl = bar >= 8 ? 0.02 : 0.014;
      for (let i = 0; i < 8; i++) {
        const m = step.chord[pattern[i] % step.chord.length] + 12;
        this.pluckNote(m, t0 + i * beat * 0.5, beat * 0.5 * 0.9, lvl);
      }
    }

    // 后半段管风琴主旋律（低八度叠加）
    if (bar >= 8) {
      for (const [m, startBeat, durBeats] of BGM_MELODY[bar - 8]) {
        const when = t0 + startBeat * beat;
        const dur = durBeats * beat - 0.05;
        this.organNote(m, when, dur, 0.045, 1500);
        this.organNote(m - 12, when, dur, 0.026, 1000);
      }
    }

    // 教堂钟声：第 1、9 小节
    if (bar === 0 || bar === 8) this.bellNote(bar === 0 ? 50 : 57, t0, 0.07);
  }

  private musicVoice(
    type: string,
    freq: number,
    t0: number,
    dur: number,
    gain: number,
    opts: { attack?: number; release?: number; lowpass?: number; detune?: number } = {},
  ): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus) return;
    try {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (opts.detune) osc.detune.setValueAtTime(opts.detune, t0);
      const g = ctx.createGain();
      const attack = Math.max(0.004, opts.attack ?? 0.05);
      const release = Math.max(0.03, opts.release ?? 0.3);
      const safeDur = Math.max(dur, attack + 0.01);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + Math.min(attack, safeDur * 0.5));
      g.gain.setValueAtTime(gain, t0 + safeDur);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + safeDur + release);
      if (opts.lowpass) {
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(opts.lowpass, t0);
        osc.connect(filter).connect(g).connect(bus);
      } else {
        osc.connect(g).connect(bus);
      }
      osc.start(t0);
      osc.stop(t0 + safeDur + release + 0.06);
    } catch {
      /* 个别节点不可用时跳过该声部 */
    }
  }

  private organNote(midi: number, when: number, dur: number, gain: number, cutoff: number): void {
    const f = mtof(midi);
    this.musicVoice('triangle', f, when, dur, gain, { attack: 0.09, release: 0.28, lowpass: cutoff });
    this.musicVoice('sine', f * 2, when, dur, gain * 0.42, { attack: 0.11, release: 0.28, lowpass: cutoff * 1.6 });
    this.musicVoice('sine', f * 4, when, dur, gain * 0.12, { attack: 0.14, release: 0.28, lowpass: cutoff * 2 });
  }

  private choirNote(midi: number, when: number, dur: number, gain: number, cutoff: number): void {
    const f = mtof(midi);
    for (const [detune, mul] of [[-8, 0.55], [0, 0.7], [9, 0.55]] as const) {
      this.musicVoice('sawtooth', f, when, dur, gain * mul, { attack: 0.45, release: 0.7, lowpass: cutoff, detune });
    }
  }

  private pluckNote(midi: number, when: number, dur: number, gain: number): void {
    const f = mtof(midi);
    this.musicVoice('triangle', f, when, dur, gain, { attack: 0.005, release: 0.14, lowpass: 2800 });
    this.musicVoice('square', f, when, dur, gain * 0.22, { attack: 0.005, release: 0.1, lowpass: 1800 });
  }

  private timpani(when: number, midi: number, gain: number): void {
    const ctx = this.ctx;
    const bus = this.musicGain;
    if (!ctx || !bus) return;
    try {
      const f = mtof(midi + 12);
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f * 1.45, when);
      osc.frequency.exponentialRampToValueAtTime(f, when + 0.13);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(gain, when + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 1.05);
      osc.connect(g).connect(bus);
      osc.start(when);
      osc.stop(when + 1.1);
      if (this.noiseBuffer) {
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        src.loop = true;
        const filt = ctx.createBiquadFilter();
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(240, when);
        filt.frequency.exponentialRampToValueAtTime(90, when + 0.3);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(gain * 1.1, when);
        ng.gain.exponentialRampToValueAtTime(0.0001, when + 0.32);
        src.connect(filt).connect(ng).connect(bus);
        src.start(when, Math.random() * 0.5);
        src.stop(when + 0.36);
      }
    } catch {
      /* ignore */
    }
  }

  private bellNote(midi: number, when: number, gain: number): void {
    const f = mtof(midi);
    const partials: ReadonlyArray<readonly [number, number, number]> = [
      [0.5, 0.55, 4.2],
      [1, 1, 3.4],
      [1.19, 0.5, 2.4],
      [1.5, 0.42, 2.0],
      [2, 0.32, 1.6],
      [2.51, 0.22, 1.2],
      [3.01, 0.16, 0.9],
      [4.1, 0.1, 0.7],
    ];
    for (const [ratio, amp, decay] of partials) {
      this.musicVoice('sine', f * ratio, when, 0.02, gain * amp, { attack: 0.006, release: decay, lowpass: 4200 });
    }
  }

  /** 停止调度并清理定时器（仅测试/销毁用）。 */
  destroy(): void {
    this.resetAudio();
  }
}
