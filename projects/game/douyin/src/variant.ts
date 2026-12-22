/**
 * 抖音小站构建变体：
 * - full（默认）：三模式完整版（菜单可选经典/狂暴/剑斗）；
 * - classic / frenzy / swordplay：单模式版（#35），构建时用 define `__DOUYIN_VARIANT__` 锁定模式，
 *   菜单去掉「玩法模式」行并补回玩法说明，Feed 换对应的单击钩子。
 */
import type { GameMode } from '../../src/game/difficulty';

export type DouyinVariant = 'full' | 'classic' | 'frenzy' | 'swordplay';
export type SingleModeVariant = Exclude<DouyinVariant, 'full'>;

declare const __DOUYIN_VARIANT__: string | undefined;

function resolveVariant(raw: string | undefined): DouyinVariant {
  return raw === 'classic' || raw === 'frenzy' || raw === 'swordplay' ? raw : 'full';
}

export const VARIANT: DouyinVariant = resolveVariant(typeof __DOUYIN_VARIANT__ === 'string' ? __DOUYIN_VARIANT__ : undefined);

/** 单模式版锁定的玩法模式；完整版为 null（可在菜单切换）。 */
export const LOCKED_MODE: GameMode | null = VARIANT === 'full' ? null : (VARIANT as SingleModeVariant);

export interface VariantCopy {
  /** 菜单/Feed 顶部小标题 */
  eyebrow: string;
  /** 菜单/Feed 简介（单行，≤22 字） */
  desc: string;
  /** Feed 底部一行 */
  footer: string;
}

/** 单模式版菜单/Feed 文案（对齐核心 locales/zh.json 的措辞口径）。 */
export const VARIANT_COPY: Record<SingleModeVariant, VariantCopy> = {
  classic: {
    eyebrow: '血月之下的拼刀对决',
    desc: '看穿前摇，见招拆招——一刀即败。',
    footer: '完整对局：经典 · 一刀即败',
  },
  frenzy: {
    eyebrow: '血月之下的连段狂潮',
    desc: '连段狂潮，快刀慢刀交错——以攻止攻。',
    footer: '完整对局：狂暴 · 连段狂潮',
  },
  swordplay: {
    eyebrow: '血月之下的剑盾对决',
    desc: '看清剑招方向滑动化解——一刀破局。',
    footer: '完整对局：剑斗 · 六路化解',
  },
};
