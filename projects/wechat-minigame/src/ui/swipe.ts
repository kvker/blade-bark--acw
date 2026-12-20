/** 剑斗 SWORDPLAY 滑动化解的纯函数：屏幕位移 → 8 方向（与主项目 main.ts 的 classifySwipe 同一映射）。 */
import type { SwordDirection } from '../../../game/src/game/types';

/** 触发一次化解滑动的最小拖动距离（720×1560 设计坐标；约主项目 28 CSS px 在 390 宽屏上的比例 ~7% 设计宽）。 */
export const SWIPE_MIN_DESIGN = 50;

/** 屏幕坐标位移 → 8 方向（屏幕 y 向下；0° = 右，+90° = 下）。 */
export function classifySwipe(dx: number, dy: number): SwordDirection {
  const angle = Math.atan2(dy, dx);
  const index = ((Math.round(angle / (Math.PI / 4)) % 8) + 8) % 8;
  return (['right', 'downRight', 'down', 'downLeft', 'left', 'upLeft', 'up', 'upRight'] as const)[index] as SwordDirection;
}

/** 起手侧（设计坐标 x 相对安全区中心）→ 化解武器：左半 = 短刀（blade），右半 = 盾牌（shield）。 */
export function weaponForSide(x: number, safeLeft: number, safeWidth: number): 'blade' | 'shield' {
  return x < safeLeft + safeWidth / 2 ? 'blade' : 'shield';
}
