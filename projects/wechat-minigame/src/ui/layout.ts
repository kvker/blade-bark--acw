/** 720×1560 设计坐标系下的 UI 布局：绘制与触摸命中共用同一套矩形。 */
import { DESIGN_W, type SafeLayout } from '../platform/wx';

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

export interface MenuLayout {
  eyebrowY: number;
  titleY: number;
  descY: number;
  cardsY: number;
  cardH: number;
  cards: [UiRect, UiRect];
  modeLabelY: number;
  modeH: number;
  modeButtons: UiRect[];
  diffLabelY: number;
  diffButtons: UiRect[];
  diffH: number;
  timeLabelY: number;
  timeButtons: UiRect[];
  timeH: number;
  start: UiRect;
  music: UiRect;
  /** 菜单底部小按钮行（1.0.5）：更新提醒（长期订阅）/ 配乐开关 / 游戏圈入口；未启用时 rect 在屏外且 visible=false。 */
  remind: UiRect;
  club: UiRect;
  remindVisible: boolean;
  clubVisible: boolean;
  footerY: number;
}

/** 菜单底部小按钮行的可选开关（默认都显示；main 按宿主能力/后台 openlink 传入）。 */
export interface MenuExtras {
  remind?: boolean;
  club?: boolean;
}

export interface GameplayLayout {
  timer: UiRect;
  chips: UiRect[];
  hint: UiRect;
  /** 对局右上角暂停按钮（三模式通用，避开胶囊/计时面板/chips）。 */
  pause: UiRect;
  strike: UiCircle;
  block: UiCircle;
}

/** 暂停遮罩：主按钮「继续」+「重新开始」+「回主菜单」（均 ≥ 88 设计像素）。 */
export interface PauseLayout {
  card: UiRect;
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
  revive: UiRect;
  retry: UiRect;
  home: UiRect;
}

export interface UiLayout {
  safe: UiRect;
  avoid: UiRect[];
  menu: MenuLayout;
  gameplay: GameplayLayout;
  pause: PauseLayout;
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

/** 若交互热区与避让矩形相交，优先在安全区内向上/向下挪开，避免遮挡胶囊按钮或 banner。 */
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
      const h = Math.max(88, Math.min(r.h, Math.max(88, safe.h)));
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

export function computeLayout(safeState: SafeLayout, extras: MenuExtras = {}): UiLayout {
  const safe = rectFromDesign(safeState.safe);
  const avoid = safeState.avoid.map(rectFromDesign);
  const top = safe.y;
  const h = safe.h;
  const w = safe.w;
  const cx = safe.x + w / 2;
  const showRemind = extras.remind !== false;
  const showClub = extras.club !== false;

  // 底部被 banner 等避让矩形占据的高度：菜单 / 结算的底部按钮与文案上移
  let bottomAvoid = 0;
  for (const a of avoid) {
    if (a.y + a.h >= safe.y + safe.h - 4) {
      bottomAvoid = Math.max(bottomAvoid, safe.y + safe.h - a.y);
    }
  }
  const usableBottom = safe.y + safe.h - bottomAvoid;

  // -------- 菜单 --------
  const cardsY = top + Math.min(430, Math.max(280, h * 0.2));
  const cardH = Math.max(78, Math.min(96, h * 0.1));
  // 玩法模式：经典 / 狂暴 / 剑斗 三选项（上下结构：标题 + 小字说明）
  const modeLabelY = cardsY + cardH + Math.max(14, h * 0.026);
  const modeH = Math.max(84, Math.min(96, h * 0.09));
  const modeButtons = rowRects(safe.x, modeLabelY + 16, w, modeH, 3, 8);
  const diffLabelY = modeButtons[0].y + modeH + Math.max(14, h * 0.028);
  const diffH = Math.max(88, Math.min(98, h * 0.095));
  const diffButtons = rowRects(safe.x, diffLabelY + 16, w, diffH, 4, 8);
  const timeLabelY = diffButtons[0].y + diffH + Math.max(16, h * 0.035);
  const timeH = diffH;
  const timeButtons = rowRects(safe.x, timeLabelY + 16, w, timeH, 4, 8);
  const startH = 100;
  const footerY = usableBottom - 18;
  const startY = Math.max(timeButtons[0].y + timeH + 20, footerY - 32 - startH);
  const startRect: UiRect = { x: safe.x + 8, y: startY, w: w - 16, h: startH };
  const start: UiRect = resolveAvoid(startRect, safe, avoid);
  // 底部小按钮行：更新提醒 / 配乐开关 / 游戏圈入口（按启用情况居中排布）；放在开始按钮上方的空白带
  const menuChipGap = 12;
  const musicMinY = timeButtons[0].y + timeH + 8;
  // 正常高度 68；极端（banner + 小屏）被挤时压缩到最小 48，仍贴开始按钮上方
  const chipH = Math.max(48, Math.min(68, start.y - 22 - musicMinY));
  const chipY = Math.max(musicMinY, start.y - 22 - chipH);
  const hidden: UiRect = { x: -1, y: -1, w: 0, h: 0 };
  let music: UiRect;
  let remind: UiRect;
  let club: UiRect;
  if (showRemind && showClub) {
    const cw = (w - 2 * menuChipGap) / 3;
    remind = { x: safe.x, y: chipY, w: cw, h: chipH };
    music = { x: safe.x + cw + menuChipGap, y: chipY, w: cw, h: chipH };
    club = { x: safe.x + 2 * (cw + menuChipGap), y: chipY, w: cw, h: chipH };
  } else if (showRemind || showClub) {
    const cw = 232;
    const x0 = cx - (cw * 2 + menuChipGap) / 2;
    if (showRemind) {
      remind = { x: x0, y: chipY, w: cw, h: chipH };
      music = { x: x0 + cw + menuChipGap, y: chipY, w: cw, h: chipH };
      club = hidden;
    } else {
      remind = hidden;
      music = { x: x0, y: chipY, w: cw, h: chipH };
      club = { x: x0 + cw + menuChipGap, y: chipY, w: cw, h: chipH };
    }
  } else {
    remind = hidden;
    club = hidden;
    music = { x: cx - 116, y: chipY, w: 232, h: chipH };
  }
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
    modeLabelY,
    modeH,
    modeButtons,
    diffLabelY,
    diffButtons,
    diffH,
    timeLabelY,
    timeButtons,
    timeH,
    start,
    music,
    remind,
    club,
    remindVisible: showRemind,
    clubVisible: showClub,
    footerY,
  };

  // -------- 对局 HUD --------
  const timerW = Math.min(w, 330);
  const timer: UiRect = { x: cx - timerW / 2, y: safe.y + 10, w: timerW, h: 92 };
  const chipGap = 8;
  const chips = rowRects(safe.x, timer.y + 104, w, 62, 3, chipGap);
  const hint: UiRect = { x: safe.x, y: chips[0].y + 62 + 12, w, h: 44 };
  const controlR = Math.max(66, Math.min(92, w * 0.16));
  // 智深 msg=e862f7e7：底部两键整体上移 80 CSS px（720×1560 设计坐标 ×720/390 ≈ 148 设计 px），
  // 剑斗右侧盾牌下滑/左下滑/右下滑不易脱出手机底边；左右仍为 25% / 75%。
  const PAD_UP_DESIGN = 148;
  const controlBottom = safe.y + h - 14 - PAD_UP_DESIGN;
  // 三模式统一（#24）：左右两键放在屏幕左右 1/4 中心（25% / 75% 设计宽，拇指最顺），再约束在安全区内
  const quarterX = (fraction: number): number => Math.min(safe.x + w - controlR, Math.max(safe.x + controlR, DESIGN_W * fraction));
  const strike: UiCircle = { x: quarterX(0.25), y: controlBottom - controlR, r: controlR };
  const block: UiCircle = { x: quarterX(0.75), y: controlBottom - controlR, r: controlR };
  // 暂停按钮：对局右上角（与计时/血条面板同高，不压面板与 chips 行；窄屏也不小于 88）
  const pauseSize = 92;
  const pauseBtn: UiRect = resolveAvoid({ x: safe.x + w - pauseSize, y: timer.y, w: pauseSize, h: pauseSize }, safe, avoid);
  const gameplay: GameplayLayout = { timer, chips, hint, pause: pauseBtn, strike, block };

  // -------- 暂停遮罩 --------
  const pauseCardW = Math.min(540, w - 24);
  const pauseCardH = 604;
  const pauseCardY = safe.y + Math.max(16, (h - pauseCardH) * 0.42);
  const pauseCard: UiRect = { x: cx - pauseCardW / 2, y: pauseCardY, w: pauseCardW, h: pauseCardH };
  const pauseBtnW = pauseCardW - 80;
  const pauseBtnH = 96;
  const pauseBtnGap = 18;
  const pauseResumeY = pauseCardY + 246;
  const pause: PauseLayout = {
    card: pauseCard,
    resume: { x: cx - pauseBtnW / 2, y: pauseResumeY, w: pauseBtnW, h: pauseBtnH },
    restart: { x: cx - pauseBtnW / 2, y: pauseResumeY + pauseBtnH + pauseBtnGap, w: pauseBtnW, h: pauseBtnH },
    home: { x: cx - pauseBtnW / 2, y: pauseResumeY + 2 * (pauseBtnH + pauseBtnGap), w: pauseBtnW, h: pauseBtnH },
  };

  // -------- 结算 --------
  const card: UiRect = { x: safe.x + 6, y: safe.y + 8, w: w - 12, h: h - 16 };
  // 卡片内边距：统计卡、最佳记录、按钮都收在卡片边框内，不再贴着边框
  const cardPadX = 28;
  const innerX = card.x + cardPadX;
  const innerW = card.w - cardPadX * 2;
  const btnH = 96;
  const btnGap = 14;
  const bottomRowY = usableBottom - 28 - btnH;
  const btnGapX = 14;
  const btnW = (innerW - btnGapX) / 2;
  const retry: UiRect = { x: innerX, y: bottomRowY, w: btnW, h: btnH };
  const home: UiRect = { x: innerX + btnW + btnGapX, y: bottomRowY, w: btnW, h: btnH };
  const revive: UiRect = { x: innerX, y: bottomRowY - btnGap - btnH, w: innerW, h: btnH };
  const eyebrowY = safe.y + Math.min(140, Math.max(110, h * 0.13));
  const titleY = safe.y + Math.min(214, Math.max(172, h * 0.2));
  const subY = safe.y + Math.min(270, Math.max(226, h * 0.255));
  const statsH = 112;
  // 统计区在副标题与底部按钮之间留出上下呼吸空间（0.36 偏向视觉中上；上下界避免与标题/按钮相撞）
  const statsTopMin = subY + 72;
  const statsTopMax = bottomRowY - 24 - statsH - 62 - 36 * 2 - 20 - 44 - 16;
  const statsTarget = subY + (bottomRowY - subY) * 0.36;
  const statsY = Math.max(statsTopMin, Math.min(statsTarget, statsTopMax));
  const stats = rowRects(innerX, statsY, innerW, statsH, 3, 12);
  const result: ResultLayout = {
    card,
    eyebrowY,
    titleY,
    subY,
    stats,
    bestY: statsY + statsH + 52,
    revive: resolveAvoid(revive, safe, avoid),
    retry: resolveAvoid(retry, safe, avoid),
    home: resolveAvoid(home, safe, avoid),
  };

  return { safe, avoid, menu, gameplay, pause, result };
}
