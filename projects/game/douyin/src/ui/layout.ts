/** 720×1560 设计坐标系下的 UI 布局：绘制与触摸命中共用同一套矩形。 */
import type { SafeLayout } from '../platform/dy';

export interface UiRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface UiCircle {
  x: number;
  y: number;
  r: number;
}

export interface FeedLayout {
  eyebrowY: number;
  titleY: number;
  descY: number;
  statusY: number;
  tap: UiRect;
  footerY: number;
}

export interface MenuLayout {
  eyebrowY: number;
  titleY: number;
  descY: number;
  cardsY: number;
  cardH: number;
  cards: [UiRect, UiRect];
  diffLabelY: number;
  diffButtons: UiRect[];
  diffH: number;
  timeLabelY: number;
  timeButtons: UiRect[];
  timeH: number;
  start: UiRect;
  footerY: number;
}

export interface GameplayLayout {
  timer: UiRect;
  chips: UiRect[];
  hint: UiRect;
  strike: UiCircle;
  block: UiCircle;
}

export interface ResultLayout {
  card: UiRect;
  eyebrowY: number;
  titleY: number;
  subY: number;
  stats: UiRect[];
  bestY: number;
  retry: UiRect;
  home: UiRect;
}

export interface UiLayout {
  safe: UiRect;
  avoid: UiRect[];
  feed: FeedLayout;
  menu: MenuLayout;
  gameplay: GameplayLayout;
  result: ResultLayout;
}

export function rectFromDesign(r: { left: number; top: number; right: number; bottom: number }): UiRect {
  return { x: r.left, y: r.top, w: Math.max(0, r.right - r.left), h: Math.max(0, r.bottom - r.top) };
}

export function clampRect(r: UiRect, safe: UiRect): UiRect {
  const w = Math.max(0, Math.min(r.w, safe.w));
  const h = Math.max(0, Math.min(r.h, safe.h));
  const x = Math.min(Math.max(r.x, safe.x), safe.x + safe.w - w);
  const y = Math.min(Math.max(r.y, safe.y), safe.y + safe.h - h);
  return { x, y, w, h };
}

function intersects(a: UiRect, b: UiRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/** 若交互热区与宿主避让矩形相交，优先在安全区内向上/向下挪开，避免遮挡框架。 */
function resolveAvoid(rect: UiRect, safe: UiRect, avoid: UiRect[]): UiRect {
  let r = clampRect(rect, safe);
  for (let pass = 0; pass < 4; pass++) {
    let hit: UiRect | null = null;
    for (const a of avoid) {
      if (intersects(r, a)) {
        hit = a;
        break;
      }
    }
    if (!hit) break;
    const aboveY = hit.y - r.h - 8;
    const belowY = hit.y + hit.h + 8;
    const canAbove = aboveY >= safe.y;
    const canBelow = belowY + r.h <= safe.y + safe.h;
    if (canAbove && (!canBelow || Math.abs(aboveY - r.y) < Math.abs(belowY - r.y))) r = { ...r, y: aboveY };
    else if (canBelow) r = { ...r, y: belowY };
    else {
      // 无空间时压到安全区上半/下半并缩高，保持至少 88 设计像素可点
      const h = Math.max(88, Math.min(r.h, Math.max(88, safe.y + safe.h - safe.y)));
      r = clampRect({ ...r, h }, safe);
      break;
    }
  }
  return clampRect(r, safe);
}

function rowRects(x: number, y: number, w: number, h: number, count: number, gap: number): UiRect[] {
  const bw = (w - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, i) => ({ x: x + i * (bw + gap), y, w: bw, h }));
}

export function computeLayout(safeState: SafeLayout): UiLayout {
  const safe = rectFromDesign(safeState.safe);
  const avoid = safeState.avoid.map(rectFromDesign);
  const top = safe.y;
  const h = safe.h;
  const w = safe.w;
  const cx = safe.x + w / 2;

  // -------- 菜单 --------
  const cardsY = top + Math.min(430, Math.max(280, h * 0.2));
  const cardH = Math.max(78, Math.min(96, h * 0.1));
  const diffLabelY = cardsY + cardH + Math.max(16, h * 0.035);
  const diffH = Math.max(88, Math.min(98, h * 0.095));
  const diffButtons = rowRects(safe.x, diffLabelY + 16, w, diffH, 3, 8);
  const timeLabelY = diffButtons[0].y + diffH + Math.max(16, h * 0.035);
  const timeH = diffH;
  const timeButtons = rowRects(safe.x, timeLabelY + 16, w, timeH, 4, 8);
  const startH = 100;
  const footerY = safe.y + h - 18;
  const startY = Math.max(timeButtons[0].y + timeH + 20, footerY - 32 - startH);
  const start = { x: safe.x + 8, y: startY, w: w - 16, h: startH };
  const menu: MenuLayout = {
    eyebrowY: top + 30,
    titleY: top + Math.min(122, Math.max(96, h * 0.115)),
    descY: top + Math.min(176, Math.max(146, h * 0.165)),
    cardsY,
    cardH,
    cards: [
      { x: safe.x, y: cardsY, w: (w - 10) / 2, h: cardH },
      { x: safe.x + (w - 10) / 2 + 10, y: cardsY, w: (w - 10) / 2, h: cardH },
    ],
    diffLabelY,
    diffButtons,
    diffH,
    timeLabelY,
    timeButtons,
    timeH,
    start: resolveAvoid(start, safe, avoid),
    footerY,
  };

  // -------- 对局 HUD --------
  const timerW = Math.min(w, 330);
  const timer: UiRect = { x: cx - timerW / 2, y: safe.y + 10, w: timerW, h: 92 };
  const chipGap = 8;
  const chips = rowRects(safe.x, timer.y + 104, w, 62, 3, chipGap);
  const hint: UiRect = { x: safe.x, y: chips[0].y + 62 + 12, w, h: 44 };
  const controlR = Math.max(66, Math.min(92, w * 0.16));
  const controlBottom = safe.y + h - 14;
  const strike: UiCircle = { x: safe.x + controlR + 10, y: controlBottom - controlR, r: controlR };
  const block: UiCircle = { x: safe.x + w - controlR - 10, y: controlBottom - controlR, r: controlR };
  const gameplay: GameplayLayout = { timer, chips, hint, strike, block };

  // -------- Feed --------
  const tapH = 112;
  const tap: UiRect = resolveAvoid(
    { x: safe.x + 10, y: safe.y + h - 166 - tapH, w: w - 20, h: tapH },
    safe,
    avoid,
  );
  const feed: FeedLayout = {
    eyebrowY: safe.y + 34,
    titleY: safe.y + Math.min(126, Math.max(98, h * 0.115)),
    descY: safe.y + Math.min(168, Math.max(140, h * 0.16)),
    statusY: tap.y - 44,
    tap,
    footerY: safe.y + h - 18,
  };

  // -------- 结算 --------
  const card: UiRect = { x: safe.x + 6, y: safe.y + 8, w: w - 12, h: h - 16 };
  const btnH = 96;
  const btnY = safe.y + h - 24 - btnH;
  const btnW = (w - 16) / 2;
  const retry: UiRect = { x: safe.x + 4, y: btnY, w: btnW, h: btnH };
  const home: UiRect = { x: safe.x + w - btnW - 4, y: btnY, w: btnW, h: btnH };
  const statsY = safe.y + Math.min(420, Math.max(300, h * 0.38));
  const stats = rowRects(safe.x + 4, statsY, w - 8, 108, 3, 10);
  const result: ResultLayout = {
    card,
    eyebrowY: safe.y + Math.min(140, Math.max(110, h * 0.13)),
    titleY: safe.y + Math.min(214, Math.max(172, h * 0.2)),
    subY: safe.y + Math.min(270, Math.max(226, h * 0.255)),
    stats,
    bestY: statsY + 108 + 46,
    retry: resolveAvoid(retry, safe, avoid),
    home: resolveAvoid(home, safe, avoid),
  };

  return { safe, avoid, feed, menu, gameplay, result };
}
