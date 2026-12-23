import { describe, expect, it } from 'vitest';
import {
  DESIGN_H,
  DESIGN_W,
  getSafeSnapshot,
  snapshotToSafeLayout,
  touchToDesign,
  type RawRect,
} from '../src/platform/wx';
import { computeLayout, type UiRect } from '../src/ui/layout';

function fakeWx(windowWidth = 390, windowHeight = 844) {
  return {
    getWindowInfo: () => ({
      windowWidth,
      windowHeight,
      pixelRatio: 2,
      statusBarHeight: 44,
      safeArea: { left: 0, top: 44, right: windowWidth, bottom: windowHeight },
    }),
    getMenuButtonBoundingClientRect: () => ({
      left: windowWidth - 95,
      top: 50,
      right: windowWidth - 7,
      bottom: 82,
      width: 88,
      height: 32,
    }),
  };
}

function inside(inner: UiRect, outer: UiRect): boolean {
  return inner.x >= outer.x - 0.001 && inner.y >= outer.y - 0.001 && inner.x + inner.w <= outer.x + outer.w + 0.001 && inner.y + inner.h <= outer.y + outer.h + 0.001;
}

function overlaps(a: UiRect, b: UiRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe('安全区与设计坐标换算', () => {
  it('安全区顶部避开右上胶囊按钮，并留出左右边距', () => {
    const wxLike = fakeWx();
    const snap = getSafeSnapshot(wxLike);
    expect(snap.avoidAreas).toHaveLength(1);
    expect(snap.safeArea?.top).toBe(82 + 6);
    const layout = snapshotToSafeLayout(snap);
    expect(layout.hasSnapshot).toBe(true);
    const capsuleBottomDesign = (82 / 844) * DESIGN_H;
    expect(layout.safe.top).toBeGreaterThan(capsuleBottomDesign);
    expect(layout.safe.left).toBe(36);
    expect(layout.safe.right).toBe(DESIGN_W - 36);
    expect(layout.avoid.length).toBe(1);
  });

  it('没有宿主快照时回退保守安全区', () => {
    const layout = snapshotToSafeLayout(null);
    expect(layout.hasSnapshot).toBe(false);
    expect(layout.safe.width).toBe(632);
  });

  it('触摸坐标按视口映射到 720×1560 设计坐标', () => {
    const vp = { width: 390, height: 844, dpr: 2 };
    expect(touchToDesign({ clientX: 0, clientY: 0 }, vp)).toEqual({ x: 0, y: 0 });
    expect(touchToDesign({ clientX: 195, clientY: 422 }, vp)).toEqual({ x: 360, y: 780 });
    const br = touchToDesign({ clientX: 390, clientY: 844 }, vp);
    expect(br.x).toBeCloseTo(720, 5);
    expect(br.y).toBeCloseTo(1560, 5);
  });

  it('banner 额外避让矩形并入 avoidAreas', () => {
    const banner: RawRect = { left: 45, top: 724, right: 345, bottom: 844 };
    const snap = getSafeSnapshot(fakeWx(), banner);
    expect(snap.avoidAreas).toHaveLength(2);
    const layout = snapshotToSafeLayout(snap);
    const bannerDesign = layout.avoid.find((r) => r.bottom >= 1550);
    expect(bannerDesign).toBeTruthy();
  });
});

describe('720×1560 布局', () => {
  const safe = snapshotToSafeLayout(getSafeSnapshot(fakeWx()));
  const layout = computeLayout(safe);
  const safeRect: UiRect = { x: safe.safe.left, y: safe.safe.top, w: safe.safe.width, h: safe.safe.height };

  it('难度与时长按钮各 4 个、高 ≥ 88 且位于安全区内', () => {
    expect(layout.menu.diffButtons).toHaveLength(4);
    expect(layout.menu.timeButtons).toHaveLength(4);
    for (const r of [...layout.menu.diffButtons, ...layout.menu.timeButtons]) {
      expect(r.h).toBeGreaterThanOrEqual(88);
      expect(r.w).toBeGreaterThanOrEqual(88);
      expect(inside(r, safeRect)).toBe(true);
    }
    expect(inside(layout.menu.start, safeRect)).toBe(true);
    expect(layout.menu.start.h).toBeGreaterThanOrEqual(88);
    // 背景音乐开关：安全区内、不压开始按钮也不压时长按钮
    const music = layout.menu.music;
    expect(inside(music, safeRect)).toBe(true);
    expect(overlaps(music, layout.menu.start)).toBe(false);
    expect(overlaps(music, layout.menu.timeButtons[0])).toBe(false);
    expect(overlaps(music, layout.menu.diffButtons[0])).toBe(false);
  });

  it('玩法模式三选项（经典 / 狂暴 / 剑斗）位于规则卡与难度之间且互不重叠', () => {
    const m = layout.menu;
    expect(m.modeButtons).toHaveLength(3);
    for (const r of m.modeButtons) {
      expect(r.h).toBeGreaterThanOrEqual(84);
      expect(r.w).toBeGreaterThanOrEqual(88);
      expect(inside(r, safeRect)).toBe(true);
    }
    // 左→右顺序、等宽、不重叠
    expect(m.modeButtons[0].x).toBeLessThan(m.modeButtons[1].x);
    expect(m.modeButtons[1].x).toBeLessThan(m.modeButtons[2].x);
    expect(m.modeButtons[0].w).toBeCloseTo(m.modeButtons[1].w, 5);
    for (let i = 0; i < 3; i++) {
      expect(overlaps(m.modeButtons[i], m.cards[0])).toBe(false);
      expect(overlaps(m.modeButtons[i], m.cards[1])).toBe(false);
      expect(overlaps(m.modeButtons[i], m.diffButtons[0])).toBe(false);
    }
    // 模式行在规则卡下方、难度行上方
    expect(m.modeButtons[0].y).toBeGreaterThan(m.cardsY + m.cardH);
    expect(m.modeButtons[0].y + m.modeH).toBeLessThan(m.diffLabelY);
    // 时长行仍不压音乐开关
    expect(m.music.y).toBeGreaterThan(m.timeButtons[0].y + m.timeH);
  });

  it('窄屏 320×568 下玩法模式三选项仍在安全区内', () => {
    const safeNarrow = snapshotToSafeLayout(getSafeSnapshot(fakeWx(320, 568)));
    const narrow = computeLayout(safeNarrow);
    const safeNarrowRect: UiRect = { x: safeNarrow.safe.left, y: safeNarrow.safe.top, w: safeNarrow.safe.width, h: safeNarrow.safe.height };
    expect(narrow.menu.modeButtons).toHaveLength(3);
    for (const r of narrow.menu.modeButtons) {
      expect(inside(r, safeNarrowRect)).toBe(true);
      expect(r.w).toBeGreaterThanOrEqual(80);
    }
  });

  it('对局按钮热区 ≥ 88 设计像素且左右分居', () => {
    const g = layout.gameplay;
    expect(g.strike.r * 2).toBeGreaterThanOrEqual(88);
    expect(g.block.r * 2).toBeGreaterThanOrEqual(88);
    expect(g.strike.x).toBeLessThan(g.block.x);
    expect(g.strike.y).toBeCloseTo(g.block.y, 5);
    expect(g.strike.r + 12).toBeGreaterThanOrEqual(78);
  });

  it('三模式两键统一在屏幕左右 1/4 中心（25% / 75% 设计宽）且完全在安全区内', () => {
    const g = layout.gameplay;
    // 720×1560 设计宽下：左键中心 180、右键中心 540；两键同高、不离开安全区
    expect(g.strike.x).toBeCloseTo(DESIGN_W * 0.25, 5);
    expect(g.block.x).toBeCloseTo(DESIGN_W * 0.75, 5);
    for (const c of [g.strike, g.block]) {
      expect(c.x - c.r).toBeGreaterThanOrEqual(safeRect.x - 0.001);
      expect(c.x + c.r).toBeLessThanOrEqual(safeRect.x + safeRect.w + 0.001);
      expect(c.y - c.r).toBeGreaterThanOrEqual(safeRect.y - 0.001);
      expect(c.y + c.r).toBeLessThanOrEqual(safeRect.y + safeRect.h + 0.001);
    }
    // 不压暂停按钮、提示条与 HUD
    const box = (c: { x: number; y: number; r: number }): UiRect => ({ x: c.x - c.r, y: c.y - c.r, w: c.r * 2, h: c.r * 2 });
    expect(overlaps(box(g.strike), g.pause)).toBe(false);
    expect(overlaps(box(g.block), g.pause)).toBe(false);
    expect(overlaps(box(g.strike), g.hint)).toBe(false);
    expect(overlaps(box(g.block), g.hint)).toBe(false);
    // 两键互相不重叠，且与屏幕边缘保留间距
    expect(overlaps(box(g.strike), box(g.block))).toBe(false);
    expect(g.strike.x - g.strike.r).toBeGreaterThan(0);
    expect(g.block.x + g.block.r).toBeLessThan(DESIGN_W);
    // 智深 msg=e862f7e7：底部两键整体上移 80 CSS px（≈148 设计 px）：距安全区底 14 + 148
    const bottomGap = safeRect.y + safeRect.h - (g.strike.y + g.strike.r);
    expect(bottomGap).toBeGreaterThanOrEqual(14 + 148 - 1);
    expect(safeRect.y + safeRect.h - (g.block.y + g.block.r)).toBeGreaterThanOrEqual(14 + 148 - 1);
  });

  it('窄屏 320×568 下两键仍在屏幕左右 1/4 中心且不越出安全区', () => {
    const safeNarrow = snapshotToSafeLayout(getSafeSnapshot(fakeWx(320, 568)));
    const narrow = computeLayout(safeNarrow);
    const ns: UiRect = { x: safeNarrow.safe.left, y: safeNarrow.safe.top, w: safeNarrow.safe.width, h: safeNarrow.safe.height };
    for (const c of [narrow.gameplay.strike, narrow.gameplay.block]) {
      expect(c.x - c.r).toBeGreaterThanOrEqual(ns.x - 0.001);
      expect(c.x + c.r).toBeLessThanOrEqual(ns.x + ns.w + 0.001);
    }
    expect(narrow.gameplay.strike.x).toBeCloseTo(DESIGN_W * 0.25, 5);
    expect(narrow.gameplay.block.x).toBeCloseTo(DESIGN_W * 0.75, 5);
    // 窄屏同样上移 80 CSS px（≈148 设计 px）
    expect(ns.y + ns.h - (narrow.gameplay.strike.y + narrow.gameplay.strike.r)).toBeGreaterThanOrEqual(14 + 148 - 1);
    expect(ns.y + ns.h - (narrow.gameplay.block.y + narrow.gameplay.block.r)).toBeGreaterThanOrEqual(14 + 148 - 1);
  });

  it('对局暂停按钮：安全区内、≥ 88 设计像素、不压计时/血条面板与 chips 行', () => {
    const g = layout.gameplay;
    expect(inside(g.pause, safeRect)).toBe(true);
    expect(g.pause.w).toBeGreaterThanOrEqual(88);
    expect(g.pause.h).toBeGreaterThanOrEqual(88);
    expect(overlaps(g.pause, g.timer)).toBe(false);
    expect(overlaps(g.pause, g.chips[0])).toBe(false);
    expect(overlaps(g.pause, g.hint)).toBe(false);
    // 右上角：在计时面板右侧、底部操作键上方
    expect(g.pause.x).toBeGreaterThanOrEqual(g.timer.x + g.timer.w);
    expect(g.pause.y + g.pause.h).toBeLessThan(g.strike.y - g.strike.r);
    // 不压顶部胶囊避让矩形
    for (const a of layout.avoid) expect(overlaps(g.pause, a)).toBe(false);
  });

  it('暂停遮罩：继续 / 重新开始 / 回主菜单 字号热区 ≥ 88 且互不重叠，全部在安全区内', () => {
    const p = layout.pause;
    for (const r of [p.resume, p.restart, p.home]) {
      expect(inside(r, safeRect)).toBe(true);
      expect(inside(r, p.card)).toBe(true);
      expect(r.h).toBeGreaterThanOrEqual(88);
      expect(r.w).toBeGreaterThanOrEqual(88);
    }
    expect(overlaps(p.resume, p.restart)).toBe(false);
    expect(overlaps(p.restart, p.home)).toBe(false);
    expect(overlaps(p.resume, p.home)).toBe(false);
    expect(p.resume.y).toBeLessThan(p.restart.y);
    expect(p.restart.y).toBeLessThan(p.home.y);
  });

  it('窄屏 320×568 下暂停按钮与暂停遮罩仍在安全区内', () => {
    const safeNarrow = snapshotToSafeLayout(getSafeSnapshot(fakeWx(320, 568)));
    const narrow = computeLayout(safeNarrow);
    const safeNarrowRect: UiRect = { x: safeNarrow.safe.left, y: safeNarrow.safe.top, w: safeNarrow.safe.width, h: safeNarrow.safe.height };
    expect(inside(narrow.gameplay.pause, safeNarrowRect)).toBe(true);
    let prev: UiRect = narrow.gameplay.pause;
    for (const r of [narrow.gameplay.timer, narrow.gameplay.chips[0], narrow.gameplay.hint]) {
      expect(overlaps(narrow.gameplay.pause, r)).toBe(false);
      prev = r;
    }
    expect(prev).toBeTruthy();
    for (const r of [narrow.pause.card, narrow.pause.resume, narrow.pause.restart, narrow.pause.home]) {
      expect(inside(r, safeNarrowRect)).toBe(true);
    }
    expect(overlaps(narrow.pause.resume, narrow.pause.restart)).toBe(false);
    expect(overlaps(narrow.pause.restart, narrow.pause.home)).toBe(false);
  });

  it('结算按钮：复活按钮整宽居中，与再来一局 / 主菜单不重叠', () => {
    const r = layout.result;
    expect(r.revive.w).toBeGreaterThan(r.retry.w);
    expect(overlaps(r.revive, r.retry)).toBe(false);
    expect(overlaps(r.revive, r.home)).toBe(false);
    expect(overlaps(r.retry, r.home)).toBe(false);
    expect(r.revive.y + r.revive.h <= r.retry.y).toBe(true);
    expect(inside(r.retry, safeRect)).toBe(true);
    expect(inside(r.home, safeRect)).toBe(true);
    expect(inside(r.revive, safeRect)).toBe(true);
  });

  it('菜单底部小按钮行（1.0.5）：更新提醒 / 配乐 / 游戏圈三枚等宽、居中、互不重叠，不压开始与时长按钮', () => {
    const m = layout.menu;
    expect(m.remindVisible).toBe(true);
    expect(m.clubVisible).toBe(true);
    for (const r of [m.remind, m.music, m.club]) {
      expect(inside(r, safeRect)).toBe(true);
      expect(r.w).toBeGreaterThanOrEqual(88);
      expect(r.h).toBeGreaterThanOrEqual(48);
      expect(overlaps(r, m.start)).toBe(false);
      expect(overlaps(r, m.timeButtons[0])).toBe(false);
    }
    // 左→右：更新提醒 / 配乐 / 游戏圈，等宽等高
    expect(m.remind.x).toBeLessThan(m.music.x);
    expect(m.music.x).toBeLessThan(m.club.x);
    expect(m.remind.w).toBeCloseTo(m.music.w, 5);
    expect(m.music.w).toBeCloseTo(m.club.w, 5);
    expect(m.remind.y).toBeCloseTo(m.music.y, 5);
    expect(m.music.y).toBeCloseTo(m.club.y, 5);
    expect(overlaps(m.remind, m.music)).toBe(false);
    expect(overlaps(m.music, m.club)).toBe(false);
    expect(m.remind.y).toBeGreaterThan(m.timeButtons[0].y + m.timeH);
  });

  it('菜单底部小按钮行按启用情况居中：只开更新提醒 / 都不开（只剩配乐）', () => {
    const onlyRemind = computeLayout(safe, { club: false });
    expect(onlyRemind.menu.remindVisible).toBe(true);
    expect(onlyRemind.menu.clubVisible).toBe(false);
    expect(onlyRemind.menu.club.w).toBe(0);
    expect(overlaps(onlyRemind.menu.remind, onlyRemind.menu.music)).toBe(false);
    // 两枚居中：左右留白相等
    const leftGap = onlyRemind.menu.remind.x - safeRect.x;
    const rightGap = safeRect.x + safeRect.w - (onlyRemind.menu.music.x + onlyRemind.menu.music.w);
    expect(Math.abs(leftGap - rightGap)).toBeLessThan(0.01);

    const none = computeLayout(safe, { remind: false, club: false });
    expect(none.menu.remindVisible).toBe(false);
    expect(none.menu.clubVisible).toBe(false);
    expect(none.menu.remind.w).toBe(0);
    expect(none.menu.club.w).toBe(0);
    expect(none.menu.music.w).toBe(232);
    expect(Math.abs(none.menu.music.x + none.menu.music.w / 2 - (safeRect.x + safeRect.w / 2))).toBeLessThan(0.01);
    expect(overlaps(none.menu.music, none.menu.start)).toBe(false);
  });

  it('窄屏 320×568 下菜单小按钮行仍在安全区内且不压时长按钮', () => {
    const safeNarrow = snapshotToSafeLayout(getSafeSnapshot(fakeWx(320, 568)));
    const narrow = computeLayout(safeNarrow);
    const ns: UiRect = { x: safeNarrow.safe.left, y: safeNarrow.safe.top, w: safeNarrow.safe.width, h: safeNarrow.safe.height };
    for (const r of [narrow.menu.remind, narrow.menu.music, narrow.menu.club]) {
      expect(inside(r, ns)).toBe(true);
      expect(r.w).toBeGreaterThanOrEqual(88);
      expect(overlaps(r, narrow.menu.timeButtons[0])).toBe(false);
    }
  });

  it('banner 显示时，菜单开始按钮与结算按钮上移避让 banner', () => {
    const bannerRaw: RawRect = { left: 45, top: 724, right: 345, bottom: 844 };
    const layoutWithBanner = computeLayout(snapshotToSafeLayout(getSafeSnapshot(fakeWx(), bannerRaw)));
    const bannerRect = layoutWithBanner.avoid.find((a) => a.y + a.h >= safeRect.y + safeRect.h - 4);
    expect(bannerRect).toBeTruthy();
    expect(overlaps(layoutWithBanner.menu.start, bannerRect!)).toBe(false);
    expect(overlaps(layoutWithBanner.result.retry, bannerRect!)).toBe(false);
    expect(overlaps(layoutWithBanner.result.home, bannerRect!)).toBe(false);
    expect(overlaps(layoutWithBanner.result.revive, bannerRect!)).toBe(false);
    expect(layoutWithBanner.menu.footerY).toBeLessThanOrEqual(bannerRect!.y);
    expect(layoutWithBanner.result.retry.y).toBeLessThan(layout.result.retry.y);
  });
});
