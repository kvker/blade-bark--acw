import { describe, expect, it } from 'vitest';
import { AUDIO_FILES, WxAudioPlayer } from '../src/audio/audio';

/** 最小 InnerAudioContext 假实现：只记录播放过的 src。 */
function fakeWx() {
  const plays: string[] = [];
  let created = 0;
  const wxLike = {
    createInnerAudioContext() {
      created += 1;
      const a: any = {
        src: '',
        loop: false,
        autoplay: false,
        volume: 1,
        currentTime: 0,
        obeyMuteSwitch: true,
        onError() {},
        play() {
          plays.push(a.src);
        },
        pause() {},
        stop() {},
      };
      return a;
    },
  };
  return { wxLike, plays, created: () => created };
}

describe('WxAudioPlayer：被击败「我的刀盾」音频', () => {
  it('defeat 池项指向包内 defeat_my_shield.mp3', () => {
    expect(AUDIO_FILES.defeat_my_shield).toBe('assets/audio/defeat_my_shield.mp3');
  });

  it('解锁后 defeat() 播放「我的刀盾」音频', () => {
    const { wxLike, plays } = fakeWx();
    const player = new WxAudioPlayer(wxLike);
    player.unlock();
    plays.length = 0; // 忽略解锁时启动的环境风声
    player.defeat();
    expect(plays).toEqual(['assets/audio/defeat_my_shield.mp3']);
  });

  it('未解锁 / 静音关闭 / 宿主暂停时 defeat() 不播放', () => {
    const a = fakeWx();
    const locked = new WxAudioPlayer(a.wxLike);
    locked.defeat();
    expect(a.plays).toEqual([]);

    const b = fakeWx();
    const muted = new WxAudioPlayer(b.wxLike);
    muted.unlock();
    muted.setEnabled(false);
    b.plays.length = 0;
    muted.defeat();
    expect(b.plays).toEqual([]);

    const c = fakeWx();
    const paused = new WxAudioPlayer(c.wxLike);
    paused.unlock();
    paused.setPaused(true);
    c.plays.length = 0;
    paused.defeat();
    expect(c.plays).toEqual([]);
  });

  it('失败结算揭示音仍是 result_reveal_defeat', () => {
    const { wxLike, plays } = fakeWx();
    const player = new WxAudioPlayer(wxLike);
    player.unlock();
    plays.length = 0;
    player.resultReveal(false);
    expect(plays).toEqual(['assets/audio/result_reveal_defeat.mp3']);
  });
});
