/** Feed 沉浸流场景：只允许独立单击；点按产生即时格挡/抢攻反馈，完整玩法进入详情页。 */
import { DESIGN_W, DESIGN_H, vibrateShort } from '../platform/dy';
import type { Runtime, Scene } from '../runtime';
import { hitUiRect } from '../ui/draw';
import type { UiState } from '../ui/draw';
import { t } from '../ui/zh';

export function createScene(ctx: Runtime): Scene {
  let feedStage: 0 | 1 = 0;

  function update(dt: number, now: number): number {
    ctx.feedback.update(dt);
    void now;
    return dt;
  }

  function pointerDown(x: number, y: number, id: number): void {
    void id;
    const layout = ctx.getLayout();
    if (!hitUiRect(layout.feed.tap, x, y)) return;
    const snapshot = ctx.engine.getSnapshot();
    if (feedStage === 0) {
      // 单次点按：举盾格挡刺击的即时反馈
      ctx.audio.block();
      ctx.feedback.flash('cyan');
      ctx.feedback.spawnCallout('block', t('calloutBlock'), DESIGN_W * 0.5, DESIGN_H * 0.4);
      ctx.renderer.addTrauma(0.18);
      ctx.renderer.addPunch(0.36);
      ctx.renderer.handleEvent({ type: 'block_success', attack: 'thrust' }, snapshot);
      vibrateShort();
      feedStage = 1;
    } else {
      // 单次点按：匕首抢攻竖劈的即时反馈
      ctx.audio.counter();
      ctx.feedback.flash('gold');
      ctx.feedback.spawnCallout('counter', t('calloutCounter'), DESIGN_W * 0.5, DESIGN_H * 0.38);
      ctx.renderer.addTrauma(0.22);
      ctx.renderer.addPunch(0.52);
      ctx.renderer.handleEvent({ type: 'counter_success', attack: 'chop' }, snapshot);
      vibrateShort();
      feedStage = 0;
    }
  }

  function pointerUp(x: number, y: number, id: number): void {
    void x;
    void y;
    void id;
  }

  function pointerCancel(id: number): void {
    void id;
  }

  function releaseInputs(): void {
    // Feed 只响应独立点按，无持续按压状态
  }

  function fillUi(ui: UiState): void {
    ui.phase = ctx.engine.getSnapshot().phase;
    ui.snapshot = ctx.engine.getSnapshot();
    ui.feedStage = feedStage;
    ui.mode = ctx.mode;
    ui.difficulty = ctx.difficulty;
    ui.durationSec = ctx.durationSec;
    ui.paused = false;
    ui.resumeCountdown = 0;
    ui.resumeCountdownNumber = 0;
    ui.resumeCountdownAge = 0;
    ui.callouts = ctx.feedback.callouts;
    ui.flash = ctx.feedback.flashState;
    ui.damageAge = ctx.feedback.damageAge;
    ui.resultVisible = false;
    ui.result = null;
    ui.countdownGo = false;
    ui.goAge = 0;
    ui.hintAge = 0;
    ui.strikePressed = false;
    ui.blockPressed = false;
  }

  return {
    mount() {
      // 保留 Feed 当前互动阶段进度
    },
    unmount() {
      // Feed 无进行中的触点
    },
    update,
    pointerDown,
    pointerUp,
    pointerCancel,
    releaseInputs,
    fillUi,
  };
}
