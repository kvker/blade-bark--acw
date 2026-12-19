import { describe, expect, it } from 'vitest';
import { WxBgm } from '../src/audio/bgm';

function makeParam() {
  return {
    value: 0,
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
    setTargetAtTime() {},
    cancelScheduledValues() {},
  };
}

function makeNode(extra: Record<string, unknown> = {}) {
  return { connect: (dest: any) => dest, disconnect() {}, ...extra };
}

function fakeWebAudio() {
  const stats = { created: 0, oscillators: 0, buffers: 0, sources: 0, filters: 0, convolvers: 0, suspends: 0, resumes: 0 };
  const ctx: any = {
    sampleRate: 48000,
    currentTime: 0,
    state: 'running',
    destination: makeNode(),
    createGain: () => makeNode({ gain: makeParam() }),
    createOscillator: () => {
      stats.oscillators += 1;
      return makeNode({ type: 'sine', frequency: makeParam(), detune: makeParam(), start() {}, stop() {} });
    },
    createBiquadFilter: () => {
      stats.filters += 1;
      return makeNode({ type: 'lowpass', frequency: makeParam(), Q: makeParam() });
    },
    createBuffer: (ch: number, len: number) => {
      stats.buffers += 1;
      const chans = Array.from({ length: ch }, () => new Float32Array(len));
      return { getChannelData: (i: number) => chans[i] };
    },
    createBufferSource: () => {
      stats.sources += 1;
      return makeNode({ buffer: null, loop: false, start() {}, stop() {} });
    },
    createConvolver: () => {
      stats.convolvers += 1;
      return makeNode({ buffer: null });
    },
    suspend: () => {
      stats.suspends += 1;
      ctx.state = 'suspended';
      return Promise.resolve();
    },
    resume: () => {
      stats.resumes += 1;
      ctx.state = 'running';
      return Promise.resolve();
    },
    close: () => Promise.resolve(),
  };
  return { ctx, stats };
}

describe('WxBgm（程序化哥特 BGM）', () => {
  it('宿主没有 createWebAudioContext 时优雅降级：不抛错、不运行', () => {
    const bgm = new WxBgm({});
    expect(() => bgm.unlock()).not.toThrow();
    expect(bgm.isUnlocked).toBe(false);
    expect(bgm.isRunning).toBe(false);
    expect(() => bgm.setEnabled(false)).not.toThrow();
    expect(() => bgm.setPaused(true)).not.toThrow();
  });

  it('首次 unlock 创建 WebAudioContext 并按小节调度声部；重复 unlock 不重建', () => {
    const fake = fakeWebAudio();
    let created = 0;
    const bgm = new WxBgm({}, () => {
      created += 1;
      return fake.ctx;
    });
    bgm.unlock();
    expect(created).toBe(1);
    expect(bgm.isUnlocked).toBe(true);
    expect(bgm.isRunning).toBe(true);
    expect(fake.stats.oscillators).toBeGreaterThan(0);
    expect(fake.stats.convolvers).toBe(1);
    bgm.unlock();
    expect(created).toBe(1);
    bgm.destroy();
    expect(bgm.isRunning).toBe(false);
  });

  it('开关走 setEnabled；暂停/恢复同步 suspend/resume 底层 context', () => {
    const fake = fakeWebAudio();
    const bgm = new WxBgm({}, () => fake.ctx);
    bgm.setPaused(true); // 尚未 unlock 时也安全
    bgm.unlock();
    bgm.setEnabled(false);
    expect(bgm.isEnabled).toBe(false);
    bgm.setEnabled(true);
    expect(bgm.isEnabled).toBe(true);
    bgm.setPaused(true);
    expect(fake.stats.suspends).toBe(1);
    expect(fake.ctx.state).toBe('suspended');
    bgm.setPaused(false);
    expect(fake.stats.resumes).toBe(1);
    expect(fake.ctx.state).toBe('running');
    bgm.destroy();
  });
});
