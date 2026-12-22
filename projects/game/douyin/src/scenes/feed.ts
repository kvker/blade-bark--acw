/**
 * Feed 沉浸流场景：只允许独立单击；三版各配一个单击钩子——
 * 经典：刺击→点按格挡 / 竖劈→点按出刀；狂暴：连段狂潮里连点抢攻；剑斗：点按化解触发硬直→点按出击。
 * 完整玩法进入详情页。
 */
import { DESIGN_W, DESIGN_H, vibrateShort } from '../platform/dy';
import type { Runtime, Scene } from '../runtime';
import { hitUiRect } from '../ui/draw';
import type { UiState } from '../ui/draw';
import { t } from '../ui/zh';
import { VARIANT } from '../variant';

/** 狂暴连斩计数到 9 后从 1 重新累计 */
const FRENZY_COMBO_WRAP = 9;
/** 剑斗「破绽出击」窗口（秒）：不点则回到「剑招来袭」 */
const SWORD_STAGGER_WINDOW = 1.8;

export function createScene(ctx: Runtime): Scene {
  /** 经典/剑斗：0 或 1；狂暴：当前连斩计数 */
  let stage = 0;
  let staggerTimer = 0;

  function update(dt: number, now: number): number {
    ctx.feedback.update(dt);
    if (VARIANT === 'swordplay' && stage > 0) {
      staggerTimer -= dt;
      if (staggerTimer <= 0) {
        stage = 0;
        staggerTimer = 0;
      }
    }
    void now;
    return dt;
  }

  function pointerDown(x: number, y: number, id: number): void {
    void id;
    const layout = ctx.getLayout();
    if (!hitUiRect(layout.feed.tap, x, y)) return;

    if (VARIANT === 'frenzy') {
      // 连段狂潮：每次独立单击 = 一次抢攻，连斩计数递增
      ctx.audio.counter();
      ctx.feedback.flash('gold');
      const combo = (stage % FRENZY_COMBO_WRAP) + 1;
      stage = combo;
      ctx.feedback.spawnCallout('counter', t('calloutCounter'), DESIGN_W * 0.5, DESIGN_H * 0.38);
      ctx.renderer.addTrauma(0.22);
      ctx.renderer.addPunch(0.5 + combo * 0.03);
      ctx.renderer.handleEvent({ type: 'counter_success', attack: 'chop' }, ctx.engine.getSnapshot());
      vibrateShort();
      return;
    }

    if (VARIANT === 'swordplay') {
      if (stage === 0) {
        // 剑招来袭：独立单击 = 精准化解，逼出破绽（硬直）
        ctx.audio.counter();
        ctx.feedback.flash('gold');
        ctx.feedback.spawnCallout('perfect', t('calloutPerfect'), DESIGN_W * 0.5, DESIGN_H * 0.4);
        ctx.renderer.addTrauma(0.24);
        ctx.renderer.addPunch(0.62);
        ctx.renderer.handleEvent(
          { type: 'sword_parry', grade: 'perfect', attack: 'thrust', direction: 'right', weapon: 'blade' },
          ctx.swordEngine.getSnapshot(),
        );
        vibrateShort();
        stage = 1;
        staggerTimer = SWORD_STAGGER_WINDOW;
      } else {
        // 破绽：独立单击 = 出击
        ctx.audio.playerThrust();
        ctx.feedback.flash('gold');
        ctx.feedback.spawnCallout('slash', '+1', DESIGN_W * 0.5, DESIGN_H * 0.38);
        ctx.renderer.addTrauma(0.2);
        ctx.renderer.addPunch(0.52);
        ctx.renderer.handleEvent(
          { type: 'sword_combo_hit', hits: 1, kind: 'slash', enemyHp: 9, damage: 1 },
          ctx.swordEngine.getSnapshot(),
        );
        vibrateShort();
        stage = 0;
        staggerTimer = 0;
      }
      return;
    }

    // 经典（完整版 Feed 也用经典钩子）：0 = 举盾格挡刺击；1 = 匕首抢攻竖劈
    const snapshot = ctx.engine.getSnapshot();
    if (stage === 0) {
      ctx.audio.block();
      ctx.feedback.flash('cyan');
      ctx.feedback.spawnCallout('block', t('calloutBlock'), DESIGN_W * 0.5, DESIGN_H * 0.4);
      ctx.renderer.addTrauma(0.18);
      ctx.renderer.addPunch(0.36);
      ctx.renderer.handleEvent({ type: 'block_success', attack: 'thrust' }, snapshot);
      vibrateShort();
      stage = 1;
    } else {
      ctx.audio.counter();
      ctx.feedback.flash('gold');
      ctx.feedback.spawnCallout('counter', t('calloutCounter'), DESIGN_W * 0.5, DESIGN_H * 0.38);
      ctx.renderer.addTrauma(0.22);
      ctx.renderer.addPunch(0.52);
      ctx.renderer.handleEvent({ type: 'counter_success', attack: 'chop' }, snapshot);
      vibrateShort();
      stage = 0;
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
    const snapshot = ctx.engine.getSnapshot();
    ui.phase = snapshot.phase;
    ui.snapshot = snapshot;
    ui.feedStage = stage;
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
      // 保留 Feed 当前互动进度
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
