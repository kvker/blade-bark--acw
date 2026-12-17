/**
 * 微信小游戏转发分享：
 * - wx.showShareMenu({ menus: ['shareAppMessage', 'shareTimeline'] })
 * - wx.onShareAppMessage / wx.onShareTimeline 返回 { title, imageUrl, query }
 * query 携带当前难度 + 时长，好友点开分享卡片后直接进入同一难度/时长配置。
 */
import {
  DEFAULT_DIFFICULTY,
  DEFAULT_DURATION_SEC,
  isDifficultyId,
  isDurationOption,
  type DifficultyId,
  type DurationSec,
} from '../../../game/src/game/difficulty';
import { t } from './i18n';

export const SHARE_IMAGE = 'share/cover-share.png';

export interface SharePayload {
  title: string;
  imageUrl?: string;
  query?: string;
}

export interface ShareContext {
  difficulty: DifficultyId;
  durationSec: DurationSec;
}

export function buildShareQuery(difficulty: DifficultyId, durationSec: DurationSec, from = 'share'): string {
  return `from=${encodeURIComponent(from)}&difficulty=${encodeURIComponent(difficulty)}&duration=${encodeURIComponent(String(durationSec))}`;
}

export function parseShareQuery(query: Record<string, string> | null | undefined): {
  from?: string;
  difficulty?: DifficultyId;
  durationSec?: DurationSec;
  seed?: number;
} {
  const out: { from?: string; difficulty?: DifficultyId; durationSec?: DurationSec; seed?: number } = {};
  if (!query || typeof query !== 'object') return out;
  if (typeof query.from === 'string' && query.from) out.from = query.from;
  if (isDifficultyId(query.difficulty)) out.difficulty = query.difficulty;
  const dur = Number(query.duration);
  if (isDurationOption(dur)) out.durationSec = dur;
  if (typeof query.seed === 'string' && /^\d+$/.test(query.seed)) out.seed = Number(query.seed) >>> 0;
  return out;
}

export function buildShareAppMessage(ctx: ShareContext): SharePayload {
  return {
    title: t('shareTitle'),
    imageUrl: SHARE_IMAGE,
    query: buildShareQuery(ctx.difficulty, ctx.durationSec, 'share'),
  };
}

export function buildShareTimeline(ctx: ShareContext): SharePayload {
  return {
    title: t('shareTimelineTitle'),
    imageUrl: SHARE_IMAGE,
    query: buildShareQuery(ctx.difficulty, ctx.durationSec, 'timeline'),
  };
}

/** 打开右上角菜单的转发与朋友圈入口（能力缺失时静默跳过）。 */
export function enableShareMenu(wxLike: any): void {
  try {
    wxLike?.showShareMenu?.({ withShareTicket: true, menus: ['shareAppMessage', 'shareTimeline'] });
  } catch {
    /* ignore */
  }
}

/**
 * 注册转发回调；上下文在每次触发时即时读取（始终分享当前难度/时长）。
 */
export function registerShare(wxLike: any, getContext: () => ShareContext): void {
  if (!wxLike) return;
  enableShareMenu(wxLike);
  try {
    wxLike.onShareAppMessage?.(() => buildShareAppMessage(getContext()));
  } catch {
    /* ignore */
  }
  try {
    wxLike.onShareTimeline?.(() => buildShareTimeline(getContext()));
  } catch {
    /* ignore */
  }
}

export const SHARE_DEFAULTS: ShareContext = { difficulty: DEFAULT_DIFFICULTY, durationSec: DEFAULT_DURATION_SEC };
