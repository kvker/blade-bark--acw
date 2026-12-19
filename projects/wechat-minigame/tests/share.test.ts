import { describe, expect, it } from 'vitest';
import {
  SHARE_IMAGE,
  buildShareAppMessage,
  buildShareQuery,
  buildShareTimeline,
  parseShareQuery,
  registerShare,
} from '../src/platform/share';
import { t } from '../src/platform/i18n';
import type { DifficultyId, DurationSec } from '../../game/src/game/difficulty';

describe('微信分享', () => {
  it('分享 query 携带难度与时长，解析时过滤非法值', () => {
    const q = buildShareQuery('hard', 120);
    expect(q).toBe('from=share&difficulty=hard&duration=120');
    expect(parseShareQuery({ from: 'share', difficulty: 'hard', duration: '120' })).toEqual({
      from: 'share',
      difficulty: 'hard',
      durationSec: 120,
    });
    expect(parseShareQuery({ difficulty: 'nope', duration: '45' })).toEqual({});
    expect(parseShareQuery({ seed: '12345' })).toEqual({ seed: 12345 });
    expect(parseShareQuery({ seed: 'abc' })).toEqual({});
    expect(parseShareQuery(null)).toEqual({});
  });

  it('转发给朋友与朋友圈的 payload 包含标题、封面与 query', () => {
    const app = buildShareAppMessage({ difficulty: 'normal', durationSec: 60 });
    expect(app.title).toBe(t('shareTitle'));
    expect(app.imageUrl).toBe(SHARE_IMAGE);
    expect(parseShareQuery({ from: 'share', difficulty: 'normal', duration: '60' })).toMatchObject({
      from: 'share',
      difficulty: 'normal',
      durationSec: 60,
    });
    expect(app.query).toBe('from=share&difficulty=normal&duration=60');

    const tl = buildShareTimeline({ difficulty: 'hell', durationSec: 30 });
    expect(tl.title).toBe(t('shareTimelineTitle'));
    expect(tl.query).toBe('from=timeline&difficulty=hell&duration=30');
    expect(tl.imageUrl).toBe(SHARE_IMAGE);
  });

  it('registerShare 开启右上角菜单并注册两个回调，回调读取最新上下文', () => {
    const calls: string[] = [];
    const handlers: { app?: () => any; timeline?: () => any } = {};
    const wxLike = {
      showShareMenu: (opts: any) => calls.push(`menu:${opts.menus.join(',')}`),
      onShareAppMessage: (cb: () => any) => {
        handlers.app = cb;
        calls.push('onShareAppMessage');
      },
      onShareTimeline: (cb: () => any) => {
        handlers.timeline = cb;
        calls.push('onShareTimeline');
      },
    };
    const ctx: { difficulty: DifficultyId; durationSec: DurationSec } = { difficulty: 'hard', durationSec: 300 };
    registerShare(wxLike, () => ctx);
    expect(calls).toEqual(['menu:shareAppMessage,shareTimeline', 'onShareAppMessage', 'onShareTimeline']);
    expect(handlers.app?.().query).toContain('difficulty=hard&duration=300');
    ctx.difficulty = 'hell';
    ctx.durationSec = 30;
    expect(handlers.app?.().query).toContain('difficulty=hell&duration=30');
    expect(handlers.timeline?.().query).toContain('from=timeline&difficulty=hell&duration=30');
  });

  it('缺少分享回调能力时不会抛错', () => {
    expect(() => registerShare({ showShareMenu: () => {} }, () => ({ difficulty: 'normal', durationSec: 30 }))).not.toThrow();
    expect(() => registerShare(undefined, () => ({ difficulty: 'normal', durationSec: 30 }))).not.toThrow();
  });
});
