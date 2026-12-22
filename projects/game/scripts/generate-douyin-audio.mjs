#!/usr/bin/env node
/**
 * 抖音小站离线音频生成：用 OfflineAudioContext 复刻原 src/audio/sfx.ts 的合成参数，
 * 导出 44.1 kHz 单声道 WAV 后经 ffmpeg 压成 44.1 kHz MP3，输出到 douyin/assets/audio/。
 * 原 src/audio/sfx.ts 与其他平台构建链保持不动。
 */
import { chromium } from 'playwright-core';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const outDir = path.join(root, 'douyin', 'assets', 'audio');
fs.mkdirSync(outDir, { recursive: true });
const tmpDir = '/tmp/douyin-audio-wav';
fs.mkdirSync(tmpDir, { recursive: true });
const ffmpeg = fs.existsSync(path.join(process.env.HOME || '', 'ffmpeg')) ? path.join(process.env.HOME, 'ffmpeg') : 'ffmpeg';
const exe = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const browser = await chromium.launch({ headless: true, executablePath: exe });
const page = await browser.newPage();

const wavs = await page.evaluate(async () => {
  const SR = 44100;
  function makeNoise(ctx) {
    const len = Math.floor(SR * 1.2);
    const buf = ctx.createBuffer(1, len, SR);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.7 + last * 2.2;
    }
    return buf;
  }
  function makeSynth(ctx, master, noiseBuffer) {
    const tone = (opts) => {
      const t0 = opts.when ?? 0;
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
    };
    const noise = (opts) => {
      const t0 = opts.when ?? 0;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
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
      src.start(t0, 0);
      src.stop(t0 + opts.dur + 0.04);
    };
    const s = { tone, noise };

    s.click = () => {
      tone({ freq: 640, endFreq: 880, type: 'triangle', dur: 0.09, gain: 0.12 });
      noise({ dur: 0.05, gain: 0.06, type: 'highpass', freq: 2200 });
    };
    s.countdown_tick = () => {
      tone({ freq: 494, type: 'triangle', dur: 0.12, gain: 0.11 });
      tone({ freq: 988, type: 'sine', dur: 0.08, gain: 0.04, when: 0.005 });
    };
    s.countdown_go = () => {
      tone({ freq: 784, type: 'triangle', dur: 0.26, gain: 0.14 });
      tone({ freq: 1568, type: 'sine', dur: 0.32, gain: 0.08, when: 0.01 });
    };
    s.start = () => {
      tone({ freq: 523, endFreq: 784, type: 'triangle', dur: 0.22, gain: 0.12 });
      noise({ dur: 0.22, gain: 0.08, type: 'bandpass', freq: 600, endFreq: 2600, q: 0.8 });
    };
    s.windup = (type, scale) => {
      const k = Math.max(0.45, Math.min(2.05, scale));
      if (type === 'thrust') {
        tone({ freq: 1320, endFreq: 2350, type: 'triangle', dur: 0.42 * k, gain: 0.055, attack: 0.03 });
        tone({ freq: 1980, endFreq: 3100, type: 'sine', dur: 0.36 * k, gain: 0.03, attack: 0.04, when: 0.04 * k });
        noise({ dur: 0.4 * k, gain: 0.03, type: 'highpass', freq: 3200, q: 0.7, attack: 0.08 * k });
      } else {
        tone({ freq: 58, endFreq: 104, type: 'sawtooth', dur: 0.6 * k, gain: 0.14, attack: 0.06 * Math.min(1, k), filterFreq: 260 });
        tone({ freq: 87, endFreq: 155, type: 'sine', dur: 0.55 * k, gain: 0.07, attack: 0.08 * Math.min(1, k) });
        noise({ dur: 0.58 * k, gain: 0.065, type: 'bandpass', freq: 220, endFreq: 950, q: 1.3, attack: 0.12 * Math.min(1, k) });
      }
    };
    s.enemy_strike = (type) => {
      if (type === 'thrust') {
        noise({ dur: 0.16, gain: 0.2, type: 'bandpass', freq: 900, endFreq: 2800, q: 0.9 });
        tone({ freq: 320, endFreq: 140, type: 'sawtooth', dur: 0.1, gain: 0.06, filterFreq: 900 });
      } else if (type === 'sweepLeft' || type === 'sweepRight') {
        // 剑斗下段斜扫：由低到高的宽风声（与主项目 src/audio/sfx.ts 对齐）
        noise({ dur: 0.2, gain: 0.22, type: 'bandpass', freq: 360, endFreq: 2200, q: 1.1 });
        tone({ freq: 180, endFreq: 420, type: 'triangle', dur: 0.16, gain: 0.08 });
      } else {
        noise({ dur: 0.24, gain: 0.26, type: 'bandpass', freq: 700, endFreq: 120, q: 0.9 });
        tone({ freq: 110, endFreq: 42, type: 'sine', dur: 0.24, gain: 0.22 });
      }
    };
    s.player_thrust = () => {
      noise({ dur: 0.14, gain: 0.15, type: 'bandpass', freq: 1000, endFreq: 2900, q: 1.0 });
    };
    s.whiff = () => {
      noise({ dur: 0.12, gain: 0.08, type: 'bandpass', freq: 1800, endFreq: 700, q: 1.4 });
    };
    s.block = () => {
      const partials = [
        [622, 0.34, 0.16],
        [931, 0.4, 0.11],
        [1390, 0.32, 0.085],
        [1985, 0.26, 0.06],
        [2740, 0.18, 0.04],
      ];
      for (const [freq, dur, gain] of partials) {
        tone({ freq, type: 'triangle', dur, gain });
        tone({ freq: freq * 1.505, type: 'sine', dur: dur * 0.6, gain: gain * 0.45 });
      }
      noise({ dur: 0.2, gain: 0.3, type: 'bandpass', freq: 3200, endFreq: 1600, q: 0.8 });
      tone({ freq: 150, endFreq: 62, type: 'sine', dur: 0.16, gain: 0.24 });
      noise({ dur: 0.08, gain: 0.1, type: 'highpass', freq: 5000, q: 0.5, when: 0.02 });
    };
    s.counter = () => {
      noise({ dur: 0.17, gain: 0.24, type: 'bandpass', freq: 3200, endFreq: 850, q: 0.9 });
      noise({ dur: 0.07, gain: 0.16, type: 'highpass', freq: 4200 });
      tone({ freq: 1046, type: 'triangle', dur: 0.38, gain: 0.15 });
      tone({ freq: 1568, type: 'sine', dur: 0.3, gain: 0.1, when: 0.012 });
      tone({ freq: 2093, type: 'sine', dur: 0.24, gain: 0.06, when: 0.02 });
      tone({ freq: 112, endFreq: 46, type: 'sine', dur: 0.2, gain: 0.26 });
    };
    s.hit = (reason) => {
      tone({ freq: 128, endFreq: 36, type: 'sine', dur: 0.42, gain: 0.4 });
      noise({ dur: 0.32, gain: 0.32, type: 'bandpass', freq: 420, endFreq: 90, q: 0.8 });
      tone({ freq: 260, endFreq: 70, type: 'sawtooth', dur: 0.34, gain: 0.12, filterFreq: 700 });
      if (reason === 'shield_broken') {
        noise({ dur: 0.26, gain: 0.16, type: 'highpass', freq: 3200, q: 0.6 });
        for (const f of [880, 1318, 1760]) {
          tone({ freq: f, endFreq: f * 0.6, type: 'triangle', dur: 0.26, gain: 0.07, when: 0.01 });
        }
      }
    };
    s.urgent_tick = () => {
      tone({ freq: 988, type: 'triangle', dur: 0.06, gain: 0.07 });
    };
    s.victory = () => {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((freq, i) => {
        tone({ freq, type: 'triangle', dur: 0.9, gain: 0.13, when: i * 0.085, attack: 0.01 });
        tone({ freq: freq * 2, type: 'sine', dur: 0.5, gain: 0.045, when: i * 0.085 + 0.01 });
      });
      tone({ freq: 130.81, type: 'sine', dur: 1.2, gain: 0.12, attack: 0.15 });
      tone({ freq: 196, type: 'sine', dur: 1.2, gain: 0.08, attack: 0.2, when: 0.05 });
      noise({ dur: 0.9, gain: 0.05, type: 'highpass', freq: 5000, q: 0.5, attack: 0.3 });
    };
    s.defeat = () => {
      const notes = [392, 311.13, 246.94, 185, 130.81];
      notes.forEach((freq, i) => {
        tone({ freq, type: 'triangle', dur: 0.85, gain: 0.14, when: i * 0.15, attack: 0.015 });
        tone({ freq: freq * 0.5, type: 'sine', dur: 0.9, gain: 0.08, when: i * 0.15 });
      });
      tone({ freq: 82, endFreq: 36, type: 'sawtooth', dur: 0.9, gain: 0.16, filterFreq: 240, attack: 0.03 });
    };
    s.result_reveal_victory = () => {
      tone({ freq: 587.33, type: 'sine', dur: 0.5, gain: 0.07, attack: 0.015 });
      tone({ freq: 880, type: 'sine', dur: 0.7, gain: 0.06, attack: 0.015, when: 0.09 });
      noise({ dur: 0.5, gain: 0.025, type: 'highpass', freq: 6200, q: 0.5, attack: 0.12 });
    };
    s.result_reveal_defeat = () => {
      tone({ freq: 293.66, type: 'sine', dur: 0.55, gain: 0.08, attack: 0.015 });
      tone({ freq: 220, type: 'sine', dur: 0.8, gain: 0.075, attack: 0.02, when: 0.1 });
    };
    return s;
  }

  function wavBase64(audioBuffer) {
    const ch = audioBuffer.getChannelData(0);
    const len = ch.length;
    const buf = new ArrayBuffer(44 + len * 2);
    const view = new DataView(buf);
    const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); view.setUint32(4, 36 + len * 2, true); writeStr(8, 'WAVE'); writeStr(12, 'fmt ');
    view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
    view.setUint32(24, SR, true); view.setUint32(28, SR * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    writeStr(36, 'data'); view.setUint32(40, len * 2, true);
    for (let i = 0; i < len; i++) {
      const s = Math.max(-1, Math.min(1, ch[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    let binary = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(binary);
  }

  async function renderSound(durationSec, build) {
    const ctx = new OfflineAudioContext(1, Math.ceil(SR * durationSec), SR);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const noise = makeNoise(ctx);
    build(ctx, master, noise, makeSynth(ctx, master, noise));
    const rendered = await ctx.startRendering();
    return wavBase64(rendered);
  }

  async function renderAmbient(durationSec) {
    const ctx = new OfflineAudioContext(1, Math.ceil(SR * durationSec), SR);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const buf = makeNoise(ctx);
    const amb = ctx.createGain();
    amb.gain.value = 0.045;
    amb.connect(master);
    const wind = ctx.createBufferSource();
    wind.buffer = buf; wind.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass'; windFilter.frequency.value = 320; windFilter.Q.value = 0.6;
    const windGain = ctx.createGain(); windGain.gain.value = 0.55;
    wind.connect(windFilter).connect(windGain).connect(amb);
    wind.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.08;
    const lfoGain = ctx.createGain(); lfoGain.gain.value = 140;
    lfo.connect(lfoGain).connect(windFilter.frequency); lfo.start();
    const gust = ctx.createOscillator(); gust.frequency.value = 0.13;
    const gustGain = ctx.createGain(); gustGain.gain.value = 0.2;
    gust.connect(gustGain).connect(windGain.gain); gust.start();
    const droneGain = ctx.createGain(); droneGain.gain.value = 0.16; droneGain.connect(amb);
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass'; droneFilter.frequency.value = 210; droneFilter.connect(droneGain);
    for (const [freq, gainValue, type] of [[55, 0.5, 'sine'], [82.4, 0.25, 'sine'], [110.2, 0.12, 'triangle']]) {
      const osc = ctx.createOscillator(); osc.type = type; osc.frequency.value = freq;
      const g = ctx.createGain(); g.gain.value = gainValue;
      osc.connect(g).connect(droneFilter); osc.start();
    }
    const rendered = await ctx.startRendering();
    return wavBase64(rendered);
  }

  /** 主项目「血月守夜」哥特 BGM（72 BPM、D 小调、16 小节）离线渲染为可循环 MP3：管风琴 + 合唱 + 低音 + 定音鼓 + 羽管键琴 + 钟声。 */
  async function renderBgm() {
    const BPM = 72;
    const BARS = 16;
    const beat = 60 / BPM;
    const barDur = beat * 4;
    const loopSamples = Math.round(barDur * BARS * SR); // 53.333s：16 小节正好整数采样
    const tailSec = 5;
    const ctx = new OfflineAudioContext(1, loopSamples + Math.ceil(SR * tailSec), SR);
    const master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const bus = ctx.createGain();
    bus.gain.value = 1;
    bus.connect(master);
    // 教堂混响（与主项目一致：指数衰减噪声脉冲响应，湿声 0.34）
    try {
      const seconds = 2.6;
      const len = Math.floor(SR * seconds);
      const ir = ctx.createBuffer(2, len, SR);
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
    } catch { /* 混响不可用时仅保留干声 */ }
    const noiseBuf = makeNoise(ctx);
    const mtof = (midi) => 440 * 2 ** ((midi - 69) / 12);
    const PROGRESSION = [
      { bass: 38, chord: [50, 53, 57, 62] }, { bass: 38, chord: [50, 53, 57, 62] },
      { bass: 34, chord: [46, 50, 53, 58] }, { bass: 34, chord: [46, 50, 53, 58] },
      { bass: 31, chord: [43, 46, 50, 55] }, { bass: 31, chord: [43, 46, 50, 55] },
      { bass: 33, chord: [45, 49, 52, 57] }, { bass: 33, chord: [45, 49, 52, 57] },
      { bass: 38, chord: [50, 53, 57, 62] }, { bass: 38, chord: [50, 53, 57, 62] },
      { bass: 34, chord: [46, 50, 53, 58] }, { bass: 34, chord: [46, 50, 53, 58] },
      { bass: 31, chord: [43, 46, 50, 55] }, { bass: 31, chord: [43, 46, 50, 55] },
      { bass: 33, chord: [45, 49, 52, 55, 61] }, { bass: 33, chord: [45, 49, 52, 57] },
    ];
    const MELODY = [
      [[69, 0, 2], [65, 2, 2]], [[67, 0, 2], [65, 2, 2]], [[65, 0, 2], [62, 2, 2]], [[64, 0, 2], [65, 2, 2]],
      [[67, 0, 2], [70, 2, 2]], [[69, 0, 2], [67, 2, 2]], [[64, 0, 2], [61, 2, 2]], [[64, 0, 2], [61, 2, 2]],
    ];
    const musicVoice = (type, freq, t0, dur, gain, opts = {}) => {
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
      } catch { /* 跳过单个声部 */ }
    };
    const organNote = (midi, when, dur, gain, cutoff) => {
      const f = mtof(midi);
      musicVoice('triangle', f, when, dur, gain, { attack: 0.09, release: 0.28, lowpass: cutoff });
      musicVoice('sine', f * 2, when, dur, gain * 0.42, { attack: 0.11, release: 0.28, lowpass: cutoff * 1.6 });
      musicVoice('sine', f * 4, when, dur, gain * 0.12, { attack: 0.14, release: 0.28, lowpass: cutoff * 2 });
    };
    const choirNote = (midi, when, dur, gain, cutoff) => {
      const f = mtof(midi);
      for (const [detune, mul] of [[-8, 0.55], [0, 0.7], [9, 0.55]]) {
        musicVoice('sawtooth', f, when, dur, gain * mul, { attack: 0.45, release: 0.7, lowpass: cutoff, detune });
      }
    };
    const pluckNote = (midi, when, dur, gain) => {
      const f = mtof(midi);
      musicVoice('triangle', f, when, dur, gain, { attack: 0.005, release: 0.14, lowpass: 2800 });
      musicVoice('square', f, when, dur, gain * 0.22, { attack: 0.005, release: 0.1, lowpass: 1800 });
    };
    const timpani = (when, midi, gain) => {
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
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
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
      } catch { /* 忽略 */ }
    };
    const bellNote = (midi, when, gain) => {
      const f = mtof(midi);
      const partials = [
        [0.5, 0.55, 4.2], [1, 1, 3.4], [1.19, 0.5, 2.4], [1.5, 0.42, 2.0],
        [2, 0.32, 1.6], [2.51, 0.22, 1.2], [3.01, 0.16, 0.9], [4.1, 0.1, 0.7],
      ];
      for (const [ratio, amp, decay] of partials) {
        musicVoice('sine', f * ratio, when, 0.02, gain * amp, { attack: 0.006, release: decay, lowpass: 4200 });
      }
    };
    for (let bar = 0; bar < BARS; bar++) {
      const t0 = 0.02 + bar * barDur;
      const step = PROGRESSION[bar];
      for (let half = 0; half < 2; half++) {
        const when = t0 + half * beat * 2;
        for (const m of step.chord) organNote(m, when, beat * 2 - 0.06, half === 0 ? 0.03 : 0.022, 1100);
      }
      for (const m of step.chord) choirNote(m + 12, t0, barDur - 0.25, 0.016, 560);
      musicVoice('sine', mtof(step.bass), t0, barDur - 0.12, 0.11, { attack: 0.25, release: 0.5 });
      musicVoice('triangle', mtof(step.bass + 12), t0, barDur - 0.12, 0.034, { attack: 0.3, release: 0.5, lowpass: 260 });
      timpani(t0, step.bass, 0.15);
      timpani(t0 + beat * 2, step.bass, 0.09);
      if (bar === 7 || bar === 15) {
        for (let i = 0; i < 6; i++) timpani(t0 + beat * 3 + (i * beat * 0.9) / 6, step.bass, 0.04 + i * 0.012);
      }
      if (bar >= 4) {
        const pattern = [0, 2, 1, 3, 2, 1, 3, 2];
        const lvl = bar >= 8 ? 0.02 : 0.014;
        for (let i = 0; i < 8; i++) {
          const m = step.chord[pattern[i] % step.chord.length] + 12;
          pluckNote(m, t0 + i * beat * 0.5, beat * 0.5 * 0.9, lvl);
        }
      }
      if (bar >= 8) {
        for (const [m, startBeat, durBeats] of MELODY[bar - 8]) {
          const when = t0 + startBeat * beat;
          const dur = durBeats * beat - 0.05;
          organNote(m, when, dur, 0.045, 1500);
          organNote(m - 12, when, dur, 0.026, 1000);
        }
      }
      if (bar === 0 || bar === 8) bellNote(bar === 0 ? 50 : 57, t0, 0.07);
    }
    const rendered = await ctx.startRendering();
    const src = rendered.getChannelData(0);
    const loop = new Float32Array(loopSamples);
    // 尾巴（混响 / 钟声余韵）折回开头，保证循环无缝
    for (let i = 0; i < src.length; i++) loop[i % loopSamples] += src[i];
    return wavBase64({ getChannelData: () => loop });
  }

  const out = {};
  const add = async (name, duration, build) => { out[name] = { duration, wav: await renderSound(duration, build) }; };
  await add('click', 0.25, (ctx, m, n, s) => { s.click(); s.click(); });
  await add('countdown_tick', 0.3, (ctx, m, n, s) => s.countdown_tick());
  await add('countdown_go', 0.5, (ctx, m, n, s) => s.countdown_go());
  await add('start', 0.5, (ctx, m, n, s) => s.start());
  for (const [type, scale, label] of [
    ['thrust', 2, 'easy'], ['thrust', 1, 'normal'], ['thrust', 0.75, 'hard'], ['thrust', 0.5, 'hell'],
    ['chop', 2, 'easy'], ['chop', 1, 'normal'], ['chop', 0.75, 'hard'], ['chop', 0.5, 'hell'],
  ]) {
    await add(`windup_${type}_${label}`, 1.8, (ctx, m, n, s) => s.windup(type, scale));
  }
  await add('enemy_strike_thrust', 0.45, (ctx, m, n, s) => s.enemy_strike('thrust'));
  await add('enemy_strike_chop', 0.55, (ctx, m, n, s) => s.enemy_strike('chop'));
  await add('enemy_strike_sweep', 0.45, (ctx, m, n, s) => s.enemy_strike('sweepLeft'));
  await add('player_thrust', 0.4, (ctx, m, n, s) => s.player_thrust());
  await add('whiff', 0.35, (ctx, m, n, s) => s.whiff());
  await add('block', 0.7, (ctx, m, n, s) => s.block());
  await add('counter', 0.65, (ctx, m, n, s) => s.counter());
  await add('hit', 0.8, (ctx, m, n, s) => s.hit('impaled'));
  await add('hit_shield_broken', 0.95, (ctx, m, n, s) => s.hit('shield_broken'));
  await add('urgent_tick', 0.25, (ctx, m, n, s) => s.urgent_tick());
  await add('victory', 2.0, (ctx, m, n, s) => s.victory());
  await add('defeat', 2.0, (ctx, m, n, s) => s.defeat());
  await add('result_reveal_victory', 1.1, (ctx, m, n, s) => s.result_reveal_victory());
  await add('result_reveal_defeat', 1.1, (ctx, m, n, s) => s.result_reveal_defeat());
  out['ambient'] = { duration: 10, wav: await renderAmbient(10) };
  out['bgm'] = { duration: 53.333, wav: await renderBgm() };
  return out;
});

for (const [name, { wav }] of Object.entries(wavs)) {
  const wavPath = path.join(tmpDir, `${name}.wav`);
  const mp3Path = path.join(outDir, `${name}.mp3`);
  fs.writeFileSync(wavPath, Buffer.from(wav, 'base64'));
  const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', wavPath, '-ar', '44100', '-ac', '1', '-codec:a', 'libmp3lame', '-b:a', '96k', mp3Path], { stdio: 'inherit' });
  if (r.status !== 0) { console.error('ffmpeg failed', name); process.exit(1); }
  console.log(`${name}.mp3 ${(fs.statSync(mp3Path).size / 1024).toFixed(1)} KiB`);
}
await browser.close();
