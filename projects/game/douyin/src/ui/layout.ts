/** 720×1560 设计坐标系下的 UI 布局：绘制与触摸命中共用同一套矩形。 */
import type { SafeLayout } from '../platform/dy';
import { LOCKED_MODE } from '../variant';
import { t } from './zh';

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
  /** 玩法说明（单模式版显示在规则卡下方；完整版为 0 行） */
  noteY: number;
  noteLines: number;
  modeLabelY: number;
  /** 单模式版为空数组（不画「玩法模式」行） */
  modeButtons: UiRect[];
  modeH: number;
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
  /** 经典 / 狂暴倒计时面板（剑斗复用其位置绘制 BOSS 血条面板） */
  timer: UiRect;
  chips: UiRect[];
  hint: UiRect;
  /** 对局内暂停按钮（圆形，位于安全区左上角） */
  pause: UiCircle;
  /** 底部左右两键：中心分别位于屏幕 25% / 75%（STRIKE 左 / BLOCK 右；剑斗为短刀 / 盾牌键区） */
  strike: UiCircle;
  block: UiCircle;
  /** 剑斗 HUD：BOSS 血量面板 / 心数行 / 出招方向提示 / 硬直破绽面板 */
  swordHp: UiRect;
  swordHearts: UiRect;
  swordCue: UiRect;
  swordCombo: UiRect;
}

export interface PauseLayout {
  card: UiRect;
  titleY: number;
  hintY: number;
  resume: UiRect;
  restart: UiRect;
  home: UiRect;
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
  pause: PauseLayout;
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

  // -------- 菜单（三模式 + 四档难度 + 第二行时长/BOSS 血量 + 开始） --------
  // 安全区高度不足 880 设计像素时整体压缩，保证开始按钮始终在安全区内、不和时间行重叠
  const k = Math.max(0.72, Math.min(1, h / 880));
  const padTop = 24 * k;
  const labelGap = Math.max(15, Math.min(24, (h - 600) * 0.045));
  const labelH = 24 * k;
  const eyebrowY = top + padTop;
  const titleY = eyebrowY + 62 * k;
  const descY = titleY + 48 * k;
  const cardsY = descY + 30 * k;
  const cardsH = Math.max(70, Math.min(84, h * 0.088)) * k;
  const cards: [UiRect, UiRect] = [
    { x: safe.x, y: cardsY, w: (w - 10) / 2, h: cardsH },
    { x: safe.x + (w - 10) / 2 + 10, y: cardsY, w: (w - 10) / 2, h: cardsH },
  ];
  const btnH = Math.max(70, Math.min(84, h * 0.088)) * k;
  const startH = 98;
  const footerY = top + h - 14;
  const startAnchorY = footerY - 30 - startH;

  // 单模式版：去掉「玩法模式」行，省下的空间放玩法说明（ruleNote / swordRuleNote）
  const showModeRow = LOCKED_MODE === null;
  const noteText = LOCKED_MODE === 'swordplay' ? t('swordRuleNote') : LOCKED_MODE ? t('ruleNote') : '';
  const noteMaxW = w - 28;
  const noteLines = showModeRow ? 0 : estimateNoteLines(noteText, noteMaxW, NOTE_FONT_SIZE);
  const noteH = noteLines * NOTE_LINE_HEIGHT;

  let y = cardsY + cardsH;
  let noteY = 0;
  let modeLabelY = 0;
  let modeButtons: UiRect[] = [];
  let diffLabelY: number;
  let diffButtons: UiRect[];
  let timeLabelY: number;
  let timeButtons: UiRect[];
  if (showModeRow) {
    y += labelGap;
    modeLabelY = y + 3;
    y += labelH;
    modeButtons = rowRects(safe.x, y, w, btnH, 3, 8);
    y += btnH + labelGap;
    diffLabelY = y + 3;
    y += labelH;
    diffButtons = rowRects(safe.x, y, w, btnH, 4, 8);
    y += btnH + labelGap;
    timeLabelY = y + 3;
    y += labelH;
    timeButtons = rowRects(safe.x, y, w, btnH, 4, 8);
    y += btnH;
  } else {
    noteY = y + 12;
    y = noteY + noteH;
    // 把剩余高度均匀分到「说明→难度」「难度→时长」两段上（封顶 46，避免按钮离太散）
    const need = (labelH + btnH) * 2;
    const slack = Math.max(0, startAnchorY - y - need);
    const gap = Math.max(labelGap, Math.min(46, slack / 3));
    y += gap;
    diffLabelY = y + 3;
    y += labelH;
    diffButtons = rowRects(safe.x, y, w, btnH, 4, 8);
    y += btnH + gap;
    timeLabelY = y + 3;
    y += labelH;
    timeButtons = rowRects(safe.x, y, w, btnH, 4, 8);
    y += btnH;
  }
  const startY = Math.max(y + 16, startAnchorY);
  const start = resolveAvoid({ x: safe.x + 8, y: Math.min(startY, footerY - startH), w: w - 16, h: startH }, safe, avoid);
  const menu: MenuLayout = {
    eyebrowY,
    titleY,
    descY,
    cardsY,
    cardH: cardsH,
    cards,
    noteY,
    noteLines,
    modeLabelY,
    modeButtons,
    modeH: btnH,
    diffLabelY,
    diffButtons,
    diffH: btnH,
    timeLabelY,
    timeButtons,
    timeH: btnH,
    start,
    footerY,
  };

  // -------- 对局 HUD --------
  const timerW = Math.min(w, 330);
  const timer: UiRect = { x: cx - timerW / 2, y: safe.y + 10, w: timerW, h: 90 };
  const chips = rowRects(safe.x, timer.y + 100, w, 58, 3, 8);
  const hint: UiRect = { x: safe.x, y: chips[0].y + 58 + 10, w, h: 42 };
  const pauseR = 44;
  const pause: UiCircle = { x: safe.x + pauseR + 4, y: safe.y + pauseR + 4, r: pauseR };
  // 两键中心：屏幕 25% / 75%（软安全区不改变水平定位）；高度对齐主项目「上移 80px」
  // （720×1560 设计坐标 ×720/390 ≈ 148 设计 px），剑斗右侧盾牌下滑/左下滑/右下滑不易脱出手机底边
  const PAD_UP_DESIGN = 148;
  const controlR = Math.max(60, Math.min(84, w * 0.155));
  const controlBottom = safe.y + h - 14 - PAD_UP_DESIGN;
  const strike: UiCircle = { x: 720 * 0.25, y: controlBottom - controlR, r: controlR };
  const block: UiCircle = { x: 720 * 0.75, y: controlBottom - controlR, r: controlR };
  const swordHp: UiRect = { x: timer.x, y: timer.y, w: timer.w, h: 90 };
  const swordHearts: UiRect = { x: safe.x + 4, y: timer.y + 100, w: 180, h: 40 };
  const cueW = Math.min(w, 340);
  const swordCue: UiRect = { x: cx - cueW / 2, y: timer.y + 100, w: cueW, h: 104 };
  const swordCombo: UiRect = { x: cx - cueW / 2, y: swordCue.y + 112, w: cueW, h: 88 };
  const gameplay: GameplayLayout = {
    timer,
    chips,
    hint,
    pause,
    strike,
    block,
    swordHp,
    swordHearts,
    swordCue,
    swordCombo,
  };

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
  const resBtnH = 96;
  const btnY = safe.y + h - 24 - resBtnH;
  const btnW = (w - 16) / 2;
  const retry: UiRect = { x: safe.x + 4, y: btnY, w: btnW, h: resBtnH };
  const home: UiRect = { x: safe.x + w - btnW - 4, y: btnY, w: btnW, h: resBtnH };
  const statsH = 108;
  const statsY = safe.y + Math.min(430, Math.max(300, h * 0.38));
  const stats = rowRects(safe.x + 4, statsY, w - 8, statsH, 3, 10);
  const result: ResultLayout = {
    card,
    eyebrowY: safe.y + Math.min(140, Math.max(110, h * 0.13)),
    titleY: safe.y + Math.min(214, Math.max(172, h * 0.2)),
    subY: safe.y + Math.min(270, Math.max(226, h * 0.255)),
    stats,
    bestY: statsY + statsH + 46,
    retry: resolveAvoid(retry, safe, avoid),
    home: resolveAvoid(home, safe, avoid),
  };

  // -------- 暂停遮罩 --------
  const pW = Math.min(w - 8, 460);
  const pH = 530;
  const pX = cx - pW / 2;
  const pY = safe.y + Math.max(20, Math.min(h - pH - 16, (h - pH) / 2));
  const bW = pW - 56;
  const bx = cx - bW / 2;
  const pauseLayout: PauseLayout = {
    card: { x: pX, y: pY, w: pW, h: pH },
    titleY: pY + 80,
    hintY: pY + 136,
    resume: resolveAvoid({ x: bx, y: pY + 196, w: bW, h: 96 }, safe, avoid),
    restart: resolveAvoid({ x: bx, y: pY + 306, w: bW, h: 86 }, safe, avoid),
    home: resolveAvoid({ x: bx, y: pY + 406, w: bW, h: 86 }, safe, avoid),
  };

  return { safe, avoid, feed, menu, gameplay, result, pause: pauseLayout };
}

/** 菜单玩法说明字号/行高（设计坐标）与估算行数（绘制时用 wrapLines 同一字号） */
export const NOTE_FONT_SIZE = 20;
export const NOTE_LINE_HEIGHT = 28;

/** 估算字符宽度（设计 px；绘制时用 measureText，二者在正常宽度下一致） */
function estimateCharW(ch: string, fontSize: number): number {
  const code = ch.codePointAt(0) ?? 0;
  if (code > 0x2e7f || (code >= 0x2190 && code <= 0x21ff) || (code >= 0x2200 && code <= 0x25ff)) return fontSize;
  if (ch === ' ') return fontSize * 0.32;
  return fontSize * 0.58;
}

/** 与 draw.ts wrapClauses 同口径（按子句拼行 + 单子句逐字换行避头）估算行数 */
function estimateNoteLines(str: string, maxWidth: number, fontSize: number): number {
  if (!str) return 0;
  const measure = (s: string) => {
    let w = 0;
    for (const ch of s) w += estimateCharW(ch, fontSize);
    return w;
  };
  const clauses = (str.match(/[^，。；：！？]+[，。；：！？]?/g) ?? [str]).map((c) => c.trim()).filter(Boolean);
  let lines = 0;
  let line = '';
  for (const seg of clauses) {
    const cand = line ? line + seg : seg;
    if (measure(cand) <= maxWidth) {
      line = cand;
      continue;
    }
    if (line) {
      lines++;
      line = '';
    }
    if (measure(seg) <= maxWidth) {
      line = seg;
      continue;
    }
    let cur = '';
    for (const ch of seg) {
      const test = cur + ch;
      if (cur && measure(test) > maxWidth && !/^[，。；：！？、）》」』】)）.·]$/.test(ch)) {
        lines++;
        cur = ch;
      } else cur = test;
    }
    line = cur;
  }
  if (line.trim()) lines++;
  return Math.max(1, lines);
}
