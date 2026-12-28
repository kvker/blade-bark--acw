/**
 * 原生 Cocos UI：加载屏、标题菜单、三模式/四难度/四档时长选择、经典/狂暴 HUD、剑斗 HUD、
 * 底部双键、倒计时、飘字、暂停、结算与屏幕闪光/受击反馈。
 * 界面英文单语；设计坐标见 layout（竖屏 390×844 / 横屏 844×390），按可见尺寸等比缩放并居中。
 */
import { Color, Graphics, Label, Node, UIOpacity, UITransform } from 'cc';
import { t, type I18nKey } from '../platform/i18n';
import { SWORDPLAY_HP_TIERS, type DifficultyId, type DurationSec, type GameMode } from '../game/difficulty';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from '../game/types';
import type { GameSnapshot, SwordDirection, SwordplayWeapon } from '../game/types';
import type { GameConfig } from '../config';
import { color, createLabel, createUINode, rgba, drawPill, drawRoundedRect } from './widgets';
import { drawIcon } from './icons';

export interface MenuState {
    mode: GameMode;
    difficulty: DifficultyId;
    duration: DurationSec;
    musicEnabled: boolean;
}

export interface ResultState {
    victory: boolean;
    swordplay: boolean;
    eyebrow: string;
    title: string;
    sub: string;
    statLabels: [string, string, string];
    statValues: [string, string, string];
    statUnit: string;
    bestTitle: string;
    newBest: boolean;
    bestStats: string;
}

interface HitRegion {
    id: string;
    x: number;
    y: number;
    w: number;
    h: number;
    screen: 'menu' | 'pause' | 'result' | 'game';
}

interface OptionButton {
    id: string;
    rect: HitRegion;
    node: Node;
    g: Graphics;
    name: Label;
    sub: Label;
    accent: number;
    active: boolean;
    w: number;
    h: number;
}

interface Callout {
    node: Node;
    age: number;
    duration: number;
    startY: number;
    x: number;
}

export const SWORD_CUE_ROTATION: Record<SwordDirection, number> = {
    up: 90, upRight: 45, right: 0, downRight: -45, down: -90, downLeft: -135, left: 180, upLeft: 135,
};

const C = {
    ivory: 0xf8eedb, gold: 0xffcf6e, amber: 0xffb347, orange: 0xff8e3d, darkText: 0x2a1405,
    muted: 0xb9c3e3, dim: 0x8e99bf, panel: 0x0b1024, cyan: 0xa8e4ff, crimson: 0xff4664, bg: 0x050816,
};

interface LblOpts {
    align?: 'left' | 'center' | 'right';
    bold?: boolean;
    font?: string;
    wrap?: boolean;
    lineHeight?: number;
    outline?: Color;
}

export class UiLayer {
    private readonly canvas: Node;
    private designRoot!: Node;
    private width = 1280;
    private height = 720;
    private landscape = true;
    private designW = 844;
    private designH = 390;
    private scale = 1;
    private builtLandscape: boolean | null = null;

    private activeScreen: 'loading' | 'menu' | 'game' | 'result' = 'loading';
    private pauseVisible = false;
    private hudKind: 'classic' | 'swordplay' = 'classic';
    private hudVisible = false;
    private controlsVisible = false;
    private countdownVisible = false;
    private pauseBtnVisible = false;

    private loadingNode!: Node;
    private menuNode!: Node;
    private hudClassicNode!: Node;
    private hudSwordNode!: Node;
    private controlsNode!: Node;
    private pauseNode!: Node;
    private resultNode!: Node;
    private countdownNode!: Node;
    private countdownLabel!: Label;
    private pauseBtnNode!: Node;
    private calloutLayer!: Node;
    private flashNode!: Node;
    private flashG!: Graphics;
    private flashOpacity!: UIOpacity;
    private flashColor = 0xffffff;
    private flashAlpha = 0;
    private damageNode!: Node;
    private damageG!: Graphics;
    private damageOpacity!: UIOpacity;
    private damageAlpha = 0;

    private hitRegions: HitRegion[] = [];
    private padHitRects: { strike: HitRegion; block: HitRegion } = {
        strike: { id: 'pad:strike', x: 0, y: 0, w: 0, h: 0, screen: 'game' },
        block: { id: 'pad:block', x: 0, y: 0, w: 0, h: 0, screen: 'game' },
    };
    private pauseHitRect: HitRegion = { id: 'game:pause', x: 0, y: 0, w: 0, h: 0, screen: 'game' };

    private modeButtons: OptionButton[] = [];
    private diffButtons: OptionButton[] = [];
    private durButtons: OptionButton[] = [];
    private menuState: MenuState = { mode: 'classic', difficulty: 'normal', duration: 30, musicEnabled: true };
    private menuRuleLabel!: Label;
    private menuNoteLabel!: Label;
    private ruleCard1Title!: Label;
    private ruleCard1Sub!: Label;
    private ruleCard2Title!: Label;
    private ruleCard2Sub!: Label;
    private durationTitle!: Label;
    private musicLabel!: Label;
    private startButtonNode!: Node;
    private startPulseTime = 0;

    // classic HUD
    private hudTimerLabel!: Label;
    private hudTimerG!: Graphics;
    private hudTimerW = 226;
    private hudTimerH = 58;
    private hudTimerUrgent = false;
    private hudTimerPct = 1;
    private hudTimerSeconds = 30;
    private hudBlocksLabel!: Label;
    private hudCountersLabel!: Label;
    private hudDiffLabel!: Label;
    private hudHintLabel!: Label;

    // sword HUD
    private swordHpLabel!: Label;
    private swordHpG!: Graphics;
    private swordPw = 250;
    private swordHpRatio = 1;
    private swordHearts: Node[] = [];
    private swordCueNode!: Node;
    private swordCueArrowNode!: Node;
    private swordCueArrowG!: Graphics;
    private swordCueWeaponLabel!: Label;
    private swordCueWeaponG!: Graphics;
    private swordCueWeaponIconG!: Graphics;
    private swordCueLabel!: Label;
    private swordComboNode!: Node;
    private swordComboCount!: Label;
    private swordComboG!: Graphics;

    // pads
    private pads: Record<'strike' | 'block', { node: Node; g: Graphics; iconG: Graphics; label: Label; pressed: boolean; cue: boolean; pulse: number; size: number; x: number; y: number }> = {} as never;

    // result pause
    private resultCardNode!: Node;
    private resultCardG!: Graphics;
    private resultCardW = 342;
    private resultCardH = 430;
    private resultEyebrow!: Label;
    private resultTitle!: Label;
    private resultSub!: Label;
    private resultStatLabels: Label[] = [];
    private resultStatValues: Label[] = [];
    private resultBestTitle!: Label;
    private resultBestStats!: Label;
    private resultNewBestNode!: Node;
    private resultButtons: Array<{ id: string; node: Node; g: Graphics; label: Label; x: number; y: number; w: number; h: number; kind: 'primary' | 'ghost' }> = [];
    private pauseCardButtons: Array<{ id: string; node: Node; g: Graphics; label: Label; x: number; y: number; w: number; h: number; kind: 'primary' | 'ghost' }> = [];

    private countdownText = '';
    private countdownStyle: 'number' | 'go' = 'number';
    private countdownPop = 0;
    private callouts: Callout[] = [];
    private time = 0;

    constructor(canvas: Node) {
        this.canvas = canvas;
        this.designRoot = new Node('UIDesignRoot');
        this.designRoot.layer = canvas.layer;
        const rootT = this.designRoot.addComponent(UITransform);
        rootT.setContentSize(1280, 720);
        rootT.setAnchorPoint(0.5, 0.5);
        canvas.addChild(this.designRoot);
        this.setViewport(1280, 720);
    }

    // ------------------------------------------------------------ 坐标辅助

    /** 把设计中心坐标（左上角原点，x 右 / y 下）转为根设计节点本地坐标（中心原点）。 */
    private toRootLocal(cx: number, cy: number): { x: number; y: number } {
        return { x: cx - this.designW / 2, y: this.designH / 2 - cy };
    }

    private placeRoot(node: Node, cx: number, cy: number, w: number, h: number): void {
        const t = node.getComponent(UITransform);
        if (t) t.setContentSize(w, h);
        const p = this.toRootLocal(cx, cy);
        node.setPosition(p.x, p.y, 0);
    }

    private placeLocal(node: Node, cx: number, cy: number, w: number, h: number): void {
        const t = node.getComponent(UITransform);
        if (t) t.setContentSize(w, h);
        node.setPosition(cx, cy, 0);
    }

    private rootRect(parent: Node, name: string, cx: number, cy: number, w: number, h: number): { node: Node; g: Graphics } {
        const node = createUINode(parent, name, w, h);
        const g = node.addComponent(Graphics);
        this.placeRoot(node, cx, cy, w, h);
        return { node, g };
    }

    private localRect(parent: Node, name: string, cx: number, cy: number, w: number, h: number): { node: Node; g: Graphics } {
        const node = createUINode(parent, name, w, h);
        const g = node.addComponent(Graphics);
        this.placeLocal(node, cx, cy, w, h);
        return { node, g };
    }

    private rootLabel(parent: Node, name: string, text: string, fontSize: number, col: Color, cx: number, cy: number, w: number, h: number, opts: LblOpts = {}): Label {
        const label = createLabel(parent, name, text, fontSize, col, {
            width: w, height: h, align: opts.align ?? 'center', valign: 'center', bold: opts.bold,
            fontFamily: opts.font, wrap: opts.wrap, lineHeight: opts.lineHeight, outline: opts.outline, outlineWidth: 1.5,
        });
        this.placeRoot(label.node, cx, cy, w, h);
        return label;
    }

    private localLabel(parent: Node, name: string, text: string, fontSize: number, col: Color, cx: number, cy: number, w: number, h: number, opts: LblOpts = {}): Label {
        const label = createLabel(parent, name, text, fontSize, col, {
            width: w, height: h, align: opts.align ?? 'center', valign: 'center', bold: opts.bold,
            fontFamily: opts.font, wrap: opts.wrap, lineHeight: opts.lineHeight, outline: opts.outline, outlineWidth: 1.5,
        });
        this.placeLocal(label.node, cx, cy, w, h);
        return label;
    }

    private addHit(id: string, cx: number, cy: number, w: number, h: number, screen: HitRegion['screen']): HitRegion {
        const rect: HitRegion = { id, x: cx - w / 2, y: cy - h / 2, w, h, screen };
        this.hitRegions.push(rect);
        return rect;
    }

    // ------------------------------------------------------------ 视口

    setViewport(width: number, height: number): void {
        if (!(width > 0) || !(height > 0)) return;
        this.width = width;
        this.height = height;
        const nextLandscape = width >= height;
        this.landscape = nextLandscape;
        this.designW = nextLandscape ? 844 : 390;
        this.designH = nextLandscape ? 390 : 844;
        this.scale = Math.min(width / this.designW, height / this.designH);
        if (this.builtLandscape !== nextLandscape) {
            const prevScreen = this.activeScreen;
            const prevPause = this.pauseVisible;
            const prevHudKind = this.hudKind;
            const prevHudVisible = this.hudVisible;
            const prevControls = this.controlsVisible;
            const prevCountdown = this.countdownVisible;
            const prevPauseBtn = this.pauseBtnVisible;
            const prevMenu = this.menuState;
            const prevFlash = this.flashAlpha;
            const prevDamage = this.damageAlpha;
            this.build();
            this.builtLandscape = nextLandscape;
            this.activeScreen = prevScreen;
            this.pauseVisible = prevPause;
            this.hudKind = prevHudKind;
            this.hudVisible = prevHudVisible;
            this.controlsVisible = prevControls;
            this.countdownVisible = prevCountdown;
            this.pauseBtnVisible = prevPauseBtn;
            this.flashAlpha = prevFlash;
            this.damageAlpha = prevDamage;
            this.menuState = prevMenu;
            this.applyMenuState();
            this.drawAllPads();
            if (this.swordHearts.length) this.setSwordplayHearts(3, 3);
            this.applyAllVisibility();
        }
        this.designRoot.setScale(this.scale, this.scale, 1);
        this.designRoot.setPosition(0, 0, 0);
    }

    getDesignSize(): { w: number; h: number; landscape: boolean; scale: number } {
        return { w: this.designW, h: this.designH, landscape: this.landscape, scale: this.scale };
    }

    private toDesign(uiX: number, uiY: number): { x: number; y: number } {
        return {
            x: (uiX - this.width / 2) / this.scale + this.designW / 2,
            y: this.designH / 2 - (uiY - this.height / 2) / this.scale,
        };
    }

    // ------------------------------------------------------------ 构建

    private clearRoot(): void {
        for (const child of [...this.designRoot.children]) {
            child.removeFromParent();
            child.destroy();
        }
        this.hitRegions = [];
        this.modeButtons = [];
        this.diffButtons = [];
        this.durButtons = [];
        this.swordHearts = [];
        this.resultStatLabels = [];
        this.resultStatValues = [];
        this.resultButtons = [];
        this.pauseCardButtons = [];
        this.callouts = [];
        this.pauseVisible = false;
    }

    private build(): void {
        this.clearRoot();
        this.flashAlpha = 0;
        this.damageAlpha = 0;
        const W = this.designW;
        const H = this.designH;

        this.hudClassicNode = this.buildHudClassic(W, H);
        this.hudSwordNode = this.buildHudSword(W, H);
        this.controlsNode = this.buildControls(W, H);
        this.countdownNode = this.buildCountdown(W, H);
        this.menuNode = this.buildMenu(W, H);
        this.pauseNode = this.buildPause(W, H);
        this.resultNode = this.buildResult(W, H);
        this.pauseBtnNode = this.buildPauseButton();
        this.calloutLayer = createUINode(this.designRoot, 'Callouts', W, H);
        this.calloutLayer.setPosition(0, 0, 0);
        this.buildScreenFx(W, H);
        this.loadingNode = this.buildLoading(W, H);
        this.applyMenuState();
        this.applyAllVisibility();
    }

    private buildLoading(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Loading', W, H);
        root.setPosition(0, 0, 0);
        const bg = this.rootRect(root, 'LoadingBg', W / 2, H / 2, W, H).g;
        bg.fillColor = color(7, 11, 32, 255);
        bg.rect(-W / 2, -H / 2, W, H);
        bg.fill();
        bg.fillColor = rgba(0x162056, 120);
        bg.circle(0, H * 0.08, Math.min(W, H) * 0.44);
        bg.fill();
        const moon = createUINode(root, 'LoadingMoon', 58, 58);
        this.placeRoot(moon, W / 2, H / 2 - 50, 58, 58);
        drawIcon(moon.addComponent(Graphics), 'moon', 0, 0, 58, rgba(0xffe3a6));
        this.rootLabel(root, 'LoadingText', t('loading'), 13, rgba(0xb6c1e4), W / 2, H / 2 + 20, 320, 30);
        return root;
    }

    private buildScreenFx(W: number, H: number): void {
        const flash = this.rootRect(this.designRoot, 'Flash', W / 2, H / 2, W, H);
        this.flashNode = flash.node;
        this.flashG = flash.g;
        this.flashOpacity = this.flashNode.addComponent(UIOpacity);
        this.flashOpacity.opacity = 0;
        this.flashNode.active = false;
        const damage = this.rootRect(this.designRoot, 'Damage', W / 2, H / 2, W, H);
        this.damageNode = damage.node;
        this.damageG = damage.g;
        this.damageOpacity = this.damageNode.addComponent(UIOpacity);
        this.damageOpacity.opacity = 0;
        this.damageNode.active = false;
    }

    // ---- Menu
    private buildMenu(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Menu', W, H);
        root.setPosition(0, 0, 0);
        const bg = this.rootRect(root, 'MenuBg', W / 2, H / 2, W, H).g;
        bg.fillColor = color(4, 7, 20, 86);
        bg.rect(-W / 2, -H / 2, W, H);
        bg.fill();
        bg.fillColor = color(3, 5, 16, 96);
        bg.rect(-W / 2, -H / 2, W, H * 0.36);
        bg.fill();

        const L = this.landscape;
        const cx = W / 2;
        const P = L
            ? {
                tagY: 12, logoY: 38, logoFont: 32, sealX: cx + 184, sealY: 38,
                desc: false, descY: 0,
                rulesY: 84, rulesH: 42, rulesW: 540,
                note: false, noteY: 0, noteH: 0,
                modeLabelY: 113, modeY: 145, rowH: 34, rowX: (W - 540) / 2, rowW: 540, rowGapMode: 6, rowGapDiff: 5,
                diffLabelY: 169, diffY: 202,
                durLabelY: 226, durY: 259,
                pillY: 290, pillW: 440, pillH: 24,
                startY: 328, startW: 260, startH: 42,
                musicX: cx, musicY: 362, musicW: 112, musicH: 22,
            }
            : {
                tagY: 46, logoY: 80, logoFont: 36, sealX: 362, sealY: 78,
                desc: true, descY: 124,
                rulesY: 181, rulesH: 54, rulesW: 354,
                note: true, noteY: 238, noteH: 56,
                modeLabelY: 276, modeY: 309, rowH: 40, rowX: 18, rowW: 354, rowGapMode: 5, rowGapDiff: 4,
                diffLabelY: 338, diffY: 368,
                durLabelY: 397, durY: 427,
                pillY: 476, pillW: 354, pillH: 28,
                startY: 522, startW: 300, startH: 52,
                musicX: cx, musicY: 590, musicW: 132, musicH: 28,
            };

        // tagline + 两侧短线（按文字估算宽度，避免压字）
        const tagFont = L ? 9 : 11;
        const tagText = t('tagline');
        this.rootLabel(root, 'Tagline', tagText, tagFont, rgba(0xffd58c), cx, P.tagY, Math.min(W - 40, tagText.length * tagFont * 0.78), 18, { bold: true });
        const lines = this.rootRect(root, 'TagLines', cx, P.tagY, W, 18).g;
        lines.strokeColor = rgba(0x8a7650);
        lines.lineWidth = 1;
        const half = Math.min(W * 0.33, (tagText.length * tagFont * 0.34) + 8);
        lines.moveTo(-half - 36, 0); lines.lineTo(-half, 0); lines.stroke();
        lines.moveTo(half, 0); lines.lineTo(half + 36, 0); lines.stroke();

        // logo + seal
        const logoW = L ? 380 : 340;
        const logo = createUINode(root, 'Logo', logoW, P.logoFont * 1.25);
        this.placeRoot(logo, cx, P.logoY, logoW, P.logoFont * 1.25);
        createLabel(logo, 'LogoMain', t('logoMain'), P.logoFont, rgba(0xffe6aa), {
            width: logoW, height: P.logoFont * 1.25, bold: true, fontFamily: 'Georgia', align: 'center',
            outline: rgba(86, 26, 8, 190), outlineWidth: 2,
        });
        const sealW = 28;
        const sealH = 44;
        const seal = createUINode(root, 'Seal', sealW, sealH);
        this.placeRoot(seal, P.sealX, P.sealY, sealW, sealH);
        seal.setRotationFromEuler(0, 0, -4);
        drawRoundedRect(seal.addComponent(Graphics), -sealW / 2, -sealH / 2, sealW, sealH, 4, rgba(122, 22, 28), rgba(196, 86, 74), 1.5);
        createLabel(seal, 'SealText', 'V\nI\nG\nI\nL', 8, rgba(0xffb7a8), { width: sealW, height: sealH - 4, bold: true, align: 'center', lineHeight: 7.5 });

        if (P.desc) {
            this.rootLabel(root, 'MenuDesc', t('menuDesc'), 13, rgba(0xc3cbe9), cx, P.descY, 330, 46, { wrap: true, lineHeight: 19 });
        }

        this.buildRuleCards(root, cx, P.rulesY, P.rulesH, P.rulesW, L);

        this.menuNoteLabel = this.rootLabel(root, 'MenuNote', t('ruleNote'), 10, rgba(0x97a3c9), cx, P.noteY, 356, P.noteH, { wrap: true, lineHeight: 14 });
        this.menuNoteLabel.node.active = P.note;

        // mode
        this.rootLabel(root, 'ModeTitle', t('modeLabel'), L ? 9 : 10, rgba(208, 218, 248, 180), cx, P.modeLabelY, 250, 14, { bold: true });
        this.drawRowPanel(root, P.rowX, P.modeY, P.rowW, P.rowH);
        const modeSpecs: Array<{ id: GameMode; name: I18nKey; sub: I18nKey; accent: number }> = [
            { id: 'classic', name: 'modeClassic', sub: 'modeClassicSub', accent: 0xa8e4ff },
            { id: 'frenzy', name: 'modeFrenzyShort', sub: 'modeFrenzySub', accent: 0xff9b8a },
            { id: 'swordplay', name: 'modeSwordplay', sub: 'modeSwordplaySub', accent: 0xffcf6e },
        ];
        const mW = (P.rowW - P.rowGapMode * 2) / 3;
        for (let i = 0; i < 3; i++) {
            const spec = modeSpecs[i];
            const bx = P.rowX + i * (mW + P.rowGapMode) + mW / 2;
            this.modeButtons.push(this.makeOptionButton(root, `mode:${spec.id}`, `mode-${spec.id}`, t(spec.name), t(spec.sub), bx, P.modeY, mW, P.rowH - 4, spec.accent, 'menu'));
        }

        // difficulty
        this.rootLabel(root, 'DiffTitle', t('difficultyLabel'), L ? 9 : 10, rgba(208, 218, 248, 180), cx, P.diffLabelY, 250, 14, { bold: true });
        this.drawRowPanel(root, P.rowX, P.diffY, P.rowW, P.rowH);
        const diffSpecs: Array<{ id: DifficultyId; name: I18nKey; sub: I18nKey; accent: number }> = [
            { id: 'easy', name: 'diffEasy', sub: 'diffEasySub', accent: 0x9fe8c7 },
            { id: 'normal', name: 'diffNormal', sub: 'diffNormalSub', accent: 0xffd27a },
            { id: 'hard', name: 'diffHard', sub: 'diffHardSub', accent: 0xffa25c },
            { id: 'hell', name: 'diffHell', sub: 'diffHellSub', accent: 0xff5f7c },
        ];
        const dW = (P.rowW - P.rowGapDiff * 3) / 4;
        for (let i = 0; i < 4; i++) {
            const spec = diffSpecs[i];
            const bx = P.rowX + i * (dW + P.rowGapDiff) + dW / 2;
            this.diffButtons.push(this.makeOptionButton(root, `diff:${spec.id}`, `diff-${spec.id}`, t(spec.name), t(spec.sub), bx, P.diffY, dW, P.rowH - 4, spec.accent, 'menu'));
        }

        // duration / boss hp
        this.durationTitle = this.rootLabel(root, 'DurTitle', t('durationLabel'), L ? 9 : 10, rgba(208, 218, 248, 180), cx, P.durLabelY, 250, 14, { bold: true });
        this.drawRowPanel(root, P.rowX, P.durY, P.rowW, P.rowH);
        const durSpecs: Array<{ sec: DurationSec; name: string; sub: string }> = [
            { sec: 30, name: t('time30'), sub: t('time30Sub') },
            { sec: 60, name: t('time60'), sub: t('time60Sub') },
            { sec: 120, name: t('time120'), sub: t('time120Sub') },
            { sec: 300, name: t('time300'), sub: t('time300Sub') },
        ];
        for (let i = 0; i < 4; i++) {
            const spec = durSpecs[i];
            const bx = P.rowX + i * (dW + P.rowGapDiff) + dW / 2;
            this.durButtons.push(this.makeOptionButton(root, `dur:${spec.sec}`, `dur-${spec.sec}`, spec.name, spec.sub, bx, P.durY, dW, P.rowH - 4, 0xa8e4ff, 'menu'));
        }

        // round rule pill
        const pill = this.rootRect(root, 'RulePill', cx, P.pillY, P.pillW, P.pillH);
        drawPill(pill.g, P.pillW, P.pillH, rgba(10, 13, 30), rgba(0x6d5f46), 1);
        pill.g.fillColor = rgba(0xff5d76);
        pill.g.circle(-P.pillW / 2 + 16, 0, 2.5);
        pill.g.fill();
        this.menuRuleLabel = this.rootLabel(root, 'RulePillText', t('roundRule'), L ? 10 : 10.5, rgba(0xffdca6), cx + 6, P.pillY, P.pillW - 46, P.pillH);

        // start
        const start = this.rootRect(root, 'StartButton', cx, P.startY, P.startW, P.startH);
        this.startButtonNode = start.node;
        this.drawPrimaryButton(start.g, P.startW, P.startH);
        this.localLabel(start.node, 'StartLabel', t('start'), L ? 13 : 15, rgba(C.darkText), -8, 0, P.startW - 52, P.startH, { bold: true });
        const arrow = createUINode(start.node, 'StartArrow', 16, 16);
        arrow.setPosition(P.startW / 2 - 32, 0, 0);
        drawIcon(arrow.addComponent(Graphics), 'arrow', 0, 0, 15, rgba(C.darkText));
        this.addHit('menu:start', cx, P.startY, P.startW, P.startH, 'menu');

        // music
        const music = this.rootRect(root, 'MusicButton', P.musicX, P.musicY, P.musicW, P.musicH);
        drawPill(music.g, P.musicW, P.musicH, rgba(12, 17, 38), rgba(70, 86, 132), 1);
        this.musicLabel = this.localLabel(music.node, 'MusicLabel', `♪  ${t('bgmLabel')} ${t('bgmOn')}`, L ? 10 : 11, rgba(0xffd58c), 0, 0, P.musicW, P.musicH, { bold: true });
        this.addHit('menu:music', P.musicX, P.musicY, P.musicW, P.musicH, 'menu');

        root.active = false;
        return root;
    }

    private drawRowPanel(root: Node, x: number, cy: number, w: number, h: number): void {
        const { g } = this.rootRect(root, 'RowPanel', x + w / 2, cy, w + 8, h + 2);
        drawRoundedRect(g, -(w + 8) / 2, -(h + 2) / 2, w + 8, h + 2, 15, rgba(7, 10, 24, 160), rgba(160, 180, 255, 38), 1);
    }

    private buildRuleCards(root: Node, cx: number, cy: number, h: number, totalW: number, landscape: boolean): void {
        const gap = landscape ? 12 : 8;
        const cardW = (totalW - gap) / 2;
        const leftCx = cx - gap / 2 - cardW / 2;
        const rightCx = cx + gap / 2 + cardW / 2;
        const specs = [
            { cx: leftCx, iconHero: 'dagger' as const, heroAccent: 0xffe0a8, heroBg: 0x3e2a1c },
            { cx: rightCx, iconHero: 'shield' as const, heroAccent: 0xc9efff, heroBg: 0x102438 },
        ];
        const fontBig = landscape ? 10 : 12;
        const fontSub = landscape ? 8.5 : 10;
        for (let i = 0; i < 2; i++) {
            const { node, g } = this.rootRect(root, `RuleCard${i}`, specs[i].cx, cy, cardW, h);
            drawRoundedRect(g, -cardW / 2, -h / 2, cardW, h, 13, rgba(13, 17, 40), i === 0 ? rgba(0x7e6840) : rgba(0x4d6c86), 1);

            const badgeR = landscape ? 10 : 12;
            const flowY = landscape ? 0 : h / 2 - 13;
            const b1x = landscape ? -cardW / 2 + 24 : -26;
            const arx = landscape ? -cardW / 2 + 44 : 0;
            const b2x = landscape ? -cardW / 2 + 64 : 26;
            const badge1 = createUINode(node, 'BadgeEnemy', badgeR * 2, badgeR * 2);
            badge1.setPosition(b1x, flowY, 0);
            const b1 = badge1.addComponent(Graphics);
            b1.fillColor = rgba(255, 100, 130, 48);
            b1.circle(0, 0, badgeR);
            b1.fill();
            b1.strokeColor = rgba(255, 110, 135, 150);
            b1.lineWidth = 1;
            b1.circle(0, 0, badgeR);
            b1.stroke();
            drawIcon(b1, 'sword', 0, 0, badgeR * 1.15, rgba(0xff9aac));

            const arrowNode = createUINode(node, 'RuleArrow', 10, 10);
            arrowNode.setPosition(arx, flowY, 0);
            drawIcon(arrowNode.addComponent(Graphics), 'arrow', 0, 0, 10, rgba(200, 212, 255, 140));

            const badge2 = createUINode(node, 'BadgeHero', badgeR * 2, badgeR * 2);
            badge2.setPosition(b2x, flowY, 0);
            const b2 = badge2.addComponent(Graphics);
            b2.fillColor = rgba(specs[i].heroBg, 200);
            b2.circle(0, 0, badgeR);
            b2.fill();
            b2.strokeColor = rgba(specs[i].heroAccent, 170);
            b2.lineWidth = 1;
            b2.circle(0, 0, badgeR);
            b2.stroke();
            drawIcon(b2, specs[i].iconHero, 0, 0, badgeR * 1.1, rgba(specs[i].heroAccent));

            let title: Label;
            let sub: Label;
            if (landscape) {
                const textW = cardW - 96;
                const textCx = -cardW / 2 + 86 + textW / 2;
                title = this.localLabel(node, 'RuleTitle', '', fontBig, rgba(0xfff4e2), textCx, 6, textW, 12, { align: 'left', bold: true });
                sub = this.localLabel(node, 'RuleSub', '', fontSub, rgba(0xa9b4d8), textCx, -8, textW, 11, { align: 'left' });
            } else {
                title = this.localLabel(node, 'RuleTitle', '', fontBig, rgba(0xfff4e2), 0, -5, cardW - 14, 14, { bold: true });
                sub = this.localLabel(node, 'RuleSub', '', fontSub, rgba(0xa9b4d8), 0, -19, cardW - 14, 12);
            }
            if (i === 0) { this.ruleCard1Title = title; this.ruleCard1Sub = sub; }
            else { this.ruleCard2Title = title; this.ruleCard2Sub = sub; }
        }
    }

    private makeOptionButton(parent: Node, id: string, name: string, title: string, sub: string, cx: number, cy: number, w: number, h: number, accent: number, screen: HitRegion['screen']): OptionButton {
        const { node, g } = this.rootRect(parent, name, cx, cy, w, h);
        const nameLabel = this.localLabel(node, `${name}Name`, title, 12, rgba(0xaab4d6), 0, 5, w - 4, 15, { bold: true });
        const subLabel = this.localLabel(node, `${name}Sub`, sub, 8, rgba(0xaab4d6, 185), 0, -8, w - 4, 11);
        const rect = this.addHit(id, cx, cy, w, h, screen);
        return { id, rect, node, g, name: nameLabel, sub: subLabel, accent, active: false, w, h };
    }

    private drawOptionButton(btn: OptionButton): void {
        const { g, w, h } = btn;
        g.clear();
        if (btn.active) {
            g.fillColor = rgba(btn.accent, 70);
            g.roundRect(-w / 2, -h / 2, w, h, 10);
            g.fill();
            g.strokeColor = rgba(btn.accent, 220);
            g.lineWidth = 1.4;
            g.roundRect(-w / 2, -h / 2, w, h, 10);
            g.stroke();
            g.fillColor = rgba(btn.accent);
            g.roundRect(-7, -h / 2 + 3, 14, 2, 1);
            g.fill();
            btn.name.color = rgba(0xfffaf0);
            btn.sub.color = rgba(btn.accent);
        } else {
            btn.name.color = rgba(0xaab4d6);
            btn.sub.color = rgba(0xaab4d6, 185);
        }
    }

    private drawPrimaryButton(g: Graphics, w: number, h: number): void {
        g.clear();
        g.fillColor = rgba(120, 45, 10, 170);
        g.roundRect(-w / 2, -h / 2 - 4, w, h, h / 2);
        g.fill();
        g.fillColor = rgba(0xffc45c);
        g.roundRect(-w / 2, -h / 2, w, h, h / 2);
        g.fill();
        g.strokeColor = rgba(255, 248, 222);
        g.lineWidth = 1.2;
        g.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, (h - 4) / 2);
        g.stroke();
    }

    private drawGhostButton(g: Graphics, w: number, h: number): void {
        g.clear();
        drawPill(g, w, h, rgba(36, 44, 74), rgba(132, 148, 190), 1.2);
    }

    // ---- Classic HUD
    private buildHudClassic(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'HudClassic', W, H);
        root.setPosition(0, 0, 0);
        const L = this.landscape;
        const timerW = L ? 200 : 226;
        const timerH = L ? 46 : 58;
        const timerCx = W / 2;
        const timerCy = L ? 30 : 42;
        this.hudTimerW = timerW;
        this.hudTimerH = timerH;
        const timer = this.rootRect(root, 'HudTimer', timerCx, timerCy, timerW, timerH);
        this.hudTimerG = timer.g;
        const moon = createUINode(timer.node, 'HudMoon', 16, 16);
        moon.setPosition(-timerW / 2 + 22, timerH / 2 - (L ? 14 : 17), 0);
        drawIcon(moon.addComponent(Graphics), 'moon', 0, 0, 13, rgba(0xffe6aa));
        this.hudTimerLabel = this.localLabel(timer.node, 'HudTimerValue', '30', L ? 22 : 28, rgba(0xf8eedb), -8, (L ? 9 : 11), 70, L ? 26 : 32, { bold: true, font: 'Georgia' });
        this.localLabel(timer.node, 'HudTimerUnit', t('resultSeconds'), L ? 11 : 12, rgba(0x9ba6ca), 24, (L ? 4 : 5), 24, 16);

        const chipY = L ? 64 : 87;
        const chipH = L ? 22 : 26;
        const chipW = L ? 100 : 104;
        const gap = 6;
        const totalW = chipW * 3 + gap * 2;
        const startX = W / 2 - totalW / 2;
        const c1 = this.makeHudChip(root, 'ChipBlock', startX + chipW / 2, chipY, chipW, chipH, 'shield', t('hudBlocks'), 0xa8e4ff);
        this.hudBlocksLabel = c1.getChildByName('Value')!.getComponent(Label)!;
        const c2 = this.makeHudChip(root, 'ChipCounter', startX + chipW + gap + chipW / 2, chipY, chipW, chipH, 'dagger', t('hudCounters'), 0xffcf6e);
        this.hudCountersLabel = c2.getChildByName('Value')!.getComponent(Label)!;
        const c3 = this.makeHudChip(root, 'ChipDifficulty', startX + (chipW + gap) * 2 + chipW / 2, chipY, chipW, chipH, null, '', 0xffd27a);
        this.hudDiffLabel = c3.getChildByName('Text')!.getComponent(Label)!;

        this.hudHintLabel = this.rootLabel(root, 'HudHint', t('hudHint'), 10, rgba(0xa9b4d8, 220), W / 2, chipY + chipH / 2 + 15, W - 40, 16);
        this.hudHintLabel.node.active = !L;
        root.active = false;
        return root;
    }

    private makeHudChip(parent: Node, name: string, cx: number, cy: number, w: number, h: number, icon: 'shield' | 'dagger' | null, text: string, accent: number): Node {
        const { node, g } = this.rootRect(parent, name, cx, cy, w, h);
        drawPill(g, w, h, rgba(10, 14, 32), rgba(58, 72, 112), 1);
        if (icon) {
            const iconNode = createUINode(node, 'Icon', 14, 14);
            iconNode.setPosition(-w / 2 + 13, 0, 0);
            drawIcon(iconNode.addComponent(Graphics), icon, 0, 0, 12, rgba(accent));
            this.localLabel(node, 'Label', text, 8, rgba(accent), -4, 0, w - 56, 12, { align: 'left', bold: true });
            this.localLabel(node, 'Value', '0', 14, rgba(0xf8eedb), w / 2 - 12, 0, 20, 18, { align: 'right', bold: true });
        } else {
            this.localLabel(node, 'Text', '', 9, rgba(accent), 0, 0, w - 12, 14, { bold: true });
        }
        return node;
    }

    // ---- Sword HUD
    private buildHudSword(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'HudSword', W, H);
        root.setPosition(0, 0, 0);
        const L = this.landscape;
        const panelW = L ? 260 : 250;
        const panelCx = W / 2;
        const topY = L ? 10 : 16;
        this.swordPw = panelW;
        this.rootLabel(root, 'SwordEnemyLabel', t('swordEnemyLabel'), L ? 9 : 10, rgba(0xffd9c8), panelCx - panelW * 0.25, topY + 6, panelW * 0.5, 14, { align: 'left', bold: true });
        this.swordHpLabel = this.rootLabel(root, 'SwordHpLabel', '10 / 10', L ? 10 : 11, rgba(0xffe9c0), panelCx + panelW * 0.25, topY + 6, panelW * 0.5, 14, { align: 'right', bold: true });
        const bar = createUINode(root, 'SwordHpBar', panelW, 12);
        this.placeRoot(bar, panelCx, topY + (L ? 24 : 28), panelW, 12);
        this.swordHpG = bar.addComponent(Graphics);

        const heartSize = L ? 22 : 26;
        const hx0 = (L ? 16 : 14) + heartSize / 2;
        const hy = (L ? 54 : 60) + heartSize / 2;
        for (let i = 0; i < 3; i++) {
            const slot = createUINode(root, `HeartSlot${i}`, heartSize, heartSize);
            this.placeRoot(slot, hx0 + i * (heartSize + 5), hy, heartSize, heartSize);
            const g = slot.addComponent(Graphics);
            drawIcon(g, 'heart', 0, 0, heartSize, rgba(0xff5f7c));
            this.swordHearts.push(slot);
        }

        this.swordCueNode = createUINode(root, 'SwordCue', 160, 150);
        this.placeRoot(this.swordCueNode, W / 2, H * 0.33, 160, 150);
        const arrowNode = createUINode(this.swordCueNode, 'CueArrow', 80, 80);
        arrowNode.setPosition(0, 28, 0);
        this.swordCueArrowNode = arrowNode;
        this.swordCueArrowG = arrowNode.addComponent(Graphics);
        drawIcon(this.swordCueArrowG, 'arrow', 0, 0, L ? 62 : 72, rgba(0xffe6b0));
        const weaponNode = createUINode(this.swordCueNode, 'CueWeapon', 146, 24);
        weaponNode.setPosition(0, -24, 0);
        this.swordCueWeaponG = weaponNode.addComponent(Graphics);
        drawPill(this.swordCueWeaponG, 146, 24, rgba(28, 16, 10, 190), rgba(255, 214, 150, 160), 1);
        const cueIconNode = createUINode(weaponNode, 'CueWeaponIcon', 14, 14);
        cueIconNode.setPosition(-52, 0, 0);
        this.swordCueWeaponIconG = cueIconNode.addComponent(Graphics);
        drawIcon(this.swordCueWeaponIconG, 'dagger', 0, 0, 12, rgba(0xffd58a));
        this.swordCueWeaponLabel = this.localLabel(weaponNode, 'CueWeaponText', t('swordCueBlade'), 11, rgba(0xffe9c8), 8, 0, 112, 20, { bold: true });
        this.swordCueLabel = this.localLabel(this.swordCueNode, 'CueSwipe', t('swordCueSwipe'), 10, rgba(0xffe2b0), 0, -50, 120, 16, { bold: true, outline: rgba(8, 10, 22, 230) });
        this.swordCueNode.active = false;

        this.swordComboNode = createUINode(root, 'SwordCombo', 170, 82);
        this.placeRoot(this.swordComboNode, W / 2, H * 0.24, 170, 82);
        this.swordComboG = this.swordComboNode.addComponent(Graphics);
        this.swordComboCount = this.localLabel(this.swordComboNode, 'ComboCount', '×1', L ? 26 : 30, rgba(0xfff3d6), 0, 12, 120, 32, { bold: true, font: 'Georgia' });
        this.localLabel(this.swordComboNode, 'ComboLabel', t('swordComboLabel'), 10, rgba(0xffd9a0), 0, -18, 160, 16, { bold: true });
        this.swordComboNode.active = false;
        root.active = false;
        return root;
    }

    private drawSwordHpBar(): void {
        const w = this.swordPw;
        const h = 12;
        const g = this.swordHpG;
        g.clear();
        drawRoundedRect(g, -w / 2, -h / 2, w, h, 6, rgba(8, 10, 24), rgba(150, 78, 86), 1);
        const fillW = Math.max(0, (w - 2) * this.swordHpRatio);
        if (fillW > 1) {
            g.fillColor = rgba(0xff6a5c);
            g.roundRect(-w / 2 + 1, -h / 2 + 1, fillW, h - 2, 5);
            g.fill();
            g.fillColor = rgba(0xffd27a, 160);
            g.roundRect(-w / 2 + 1, -h / 2 + 1, fillW, (h - 2) * 0.45, 4);
            g.fill();
        }
        g.strokeColor = rgba(6, 8, 20, 160);
        g.lineWidth = 1;
        for (let i = 1; i < 10; i++) {
            const x = -w / 2 + (w * i) / 10;
            g.moveTo(x, -h / 2 + 1);
            g.lineTo(x, h / 2 - 1);
            g.stroke();
        }
    }

    // ---- Controls
    private buildControls(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Controls', W, H);
        root.setPosition(0, 0, 0);
        const L = this.landscape;
        const size = L ? 90 : 100;
        const bottom = L ? 48 : 96;
        const cy = H - bottom - size / 2;
        const specs: Array<{ kind: 'strike' | 'block'; cx: number; icon: 'dagger' | 'shield'; label: string; accent: number }> = [
            { kind: 'strike', cx: W * 0.25, icon: 'dagger', label: t('controlsStrike'), accent: 0xffe4b8 },
            { kind: 'block', cx: W * 0.75, icon: 'shield', label: t('controlsBlock'), accent: 0xdff4ff },
        ];
        for (const spec of specs) {
            const { node, g } = this.rootRect(root, `Pad-${spec.kind}`, spec.cx, cy, size, size);
            const iconNode = createUINode(node, 'PadIcon', size * 0.36, size * 0.36);
            iconNode.setPosition(0, 6, 0);
            const iconG = iconNode.addComponent(Graphics);
            const label = this.localLabel(node, 'PadLabel', spec.label, L ? 10 : 11, rgba(spec.accent), 0, -size * 0.28, size, 16, { bold: true });
            this.pads[spec.kind] = { node, g, iconG, label, pressed: false, cue: false, pulse: 0, size, x: spec.cx, y: cy };
            this.padHitRects[spec.kind] = this.addHit(`pad:${spec.kind}`, spec.cx, cy, size, size, 'game');
        }
        root.active = false;
        return root;
    }

    private drawAllPads(): void {
        this.drawPad('strike');
        this.drawPad('block');
    }

    private drawPad(kind: 'strike' | 'block'): void {
        const pad = this.pads[kind];
        if (!pad) return;
        const r = pad.size / 2;
        const g = pad.g;
        g.clear();
        const isStrike = kind === 'strike';
        const accent = isStrike ? 0xffc46e : 0xa0deff;
        const active = pad.pressed || pad.cue;
        g.fillColor = active ? rgba(accent, isStrike ? 66 : 60) : rgba(isStrike ? 0x2c1812 : 0x0c1c2c, 155);
        g.circle(0, 0, r - 1);
        g.fill();
        g.strokeColor = rgba(accent, active ? 235 : 140);
        g.lineWidth = 1.8;
        g.circle(0, 0, r - 1);
        g.stroke();
        if (active) {
            g.strokeColor = rgba(accent, 180);
            g.lineWidth = 1.4;
            g.circle(0, 0, r + 3 + pad.pulse * 3);
            g.stroke();
        }
        pad.iconG.clear();
        drawIcon(pad.iconG, isStrike ? 'dagger' : 'shield', 0, 0, pad.size * 0.34, rgba(accent));
    }

    // ---- Countdown / Pause button
    private buildCountdown(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Countdown', W, H);
        root.setPosition(0, 0, 0);
        this.countdownLabel = this.rootLabel(root, 'CountdownNumber', '3', 112, rgba(0xffe6aa), W / 2, H / 2, 340, 140, { bold: true, font: 'Georgia', outline: rgba(70, 22, 8, 200) });
        root.active = false;
        return root;
    }

    private buildPauseButton(): Node {
        const node = createUINode(this.designRoot, 'PauseBtn', 44, 44);
        const L = this.landscape;
        const size = L ? 40 : 44;
        const cx = (L ? 10 : 8) + size / 2;
        const cy = (L ? 10 : 12) + size / 2;
        this.placeRoot(node, cx, cy, size, size);
        const g = node.addComponent(Graphics);
        drawPill(g, size, size, rgba(8, 12, 28, 155), rgba(160, 180, 255, 60), 1);
        drawIcon(g, 'pause', 0, 0, 16, rgba(0xdfe6ff));
        this.pauseHitRect = this.addHit('game:pause', cx, cy, size, size, 'game');
        node.active = false;
        return node;
    }

    // ---- Pause overlay
    private buildPause(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Pause', W, H);
        root.setPosition(0, 0, 0);
        const bg = this.rootRect(root, 'PauseBg', W / 2, H / 2, W, H).g;
        bg.fillColor = color(3, 5, 16, 224);
        bg.rect(-W / 2, -H / 2, W, H);
        bg.fill();
        const L = this.landscape;
        const cw = L ? 360 : 316;
        const ch = L ? 250 : 330;
        const cx = W / 2;
        const cy = H / 2;
        const card = this.rootRect(root, 'PauseCard', cx, cy, cw, ch);
        drawRoundedRect(card.g, -cw / 2, -ch / 2, cw, ch, 22, rgba(17, 22, 50), rgba(86, 100, 145), 1.2);
        const moon = createUINode(card.node, 'PauseMoon', 36, 36);
        moon.setPosition(0, ch / 2 - 40, 0);
        drawIcon(moon.addComponent(Graphics), 'moon', 0, 0, 30, rgba(0xffe3a6));
        const title = this.localLabel(card.node, 'PauseTitle', t('pauseTitle'), 30, rgba(0xffe6aa), 0, ch / 2 - 82, cw, 36, { bold: true, font: 'Georgia' });
        void title;
        this.localLabel(card.node, 'PauseHint', t('pauseHint'), 11, rgba(0xc5cdea), 0, ch / 2 - 110, cw, 18);
        const bw = L ? 230 : 238;
        const bh = L ? 40 : 46;
        let ly = ch / 2 - (L ? 158 : 174);
        const defs: Array<{ id: string; text: string; kind: 'primary' | 'ghost' }> = [
            { id: 'resume', text: t('pauseResume'), kind: 'primary' },
            { id: 'restart', text: t('pauseRestart'), kind: 'ghost' },
            { id: 'home', text: t('backToTitle'), kind: 'ghost' },
        ];
        for (const def of defs) {
            const { node, g } = this.localRect(card.node, `Pause-${def.id}`, 0, ly, bw, bh);
            if (def.kind === 'primary') {
                this.drawPrimaryButton(g, bw, bh);
                this.localLabel(node, 'BtnLabel', def.text, L ? 13 : 14, rgba(C.darkText), 0, 0, bw, bh, { bold: true });
            } else {
                this.drawGhostButton(g, bw, bh);
                this.localLabel(node, 'BtnLabel', def.text, L ? 11 : 12, rgba(0xd5dcf5), 0, 0, bw, bh, { bold: true });
            }
            const designCy = cy - ly;
            this.pauseCardButtons.push({ id: def.id, node, g, label: node.getChildByName('BtnLabel')!.getComponent(Label)!, x: cx - bw / 2, y: designCy - bh / 2, w: bw, h: bh, kind: def.kind });
            this.addHit(`pause:${def.id}`, cx, designCy, bw, bh, 'pause');
            ly -= bh + (L ? 8 : 10);
        }
        root.active = false;
        return root;
    }

    // ---- Result overlay
    private buildResult(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Result', W, H);
        root.setPosition(0, 0, 0);
        const bg = this.rootRect(root, 'ResultBg', W / 2, H / 2, W, H).g;
        bg.fillColor = color(3, 6, 16, 200);
        bg.rect(-W / 2, -H / 2, W, H);
        bg.fill();
        const L = this.landscape;
        const cw = L ? 480 : 338;
        const ch = L ? 340 : 440;
        this.resultCardW = cw;
        this.resultCardH = ch;
        const cx = W / 2;
        const cy = H / 2;
        const card = this.rootRect(root, 'ResultCard', cx, cy, cw, ch);
        this.resultCardNode = card.node;
        this.resultCardG = card.g;

        this.resultEyebrow = this.localLabel(card.node, 'ResultEyebrow', '', L ? 9 : 10, rgba(255, 220, 170, 190), 0, ch / 2 - (L ? 22 : 28), cw, 16, { bold: true });
        this.resultTitle = this.localLabel(card.node, 'ResultTitle', '', L ? 30 : 38, rgba(0xffe6aa), 0, ch / 2 - (L ? 48 : 64), cw, L ? 36 : 46, { bold: true, font: 'Georgia' });
        this.resultSub = this.localLabel(card.node, 'ResultSub', '', L ? 11 : 12, rgba(0xc5cdea), 0, ch / 2 - (L ? 78 : 102), cw - 32, L ? 28 : 40, { wrap: true });

        const statsH = L ? 54 : 68;
        const statsY = ch / 2 - (L ? 118 : 152) - statsH / 2;
        const statsW = cw - 28;
        const stats = this.localRect(card.node, 'ResultStats', 0, statsY, statsW, statsH);
        drawRoundedRect(stats.g, -statsW / 2, -statsH / 2, statsW, statsH, 15, rgba(6, 9, 24), rgba(52, 64, 100), 1);
        for (let i = 0; i < 3; i++) {
            const sx = -statsW / 2 + (statsW / 3) * (i + 0.5);
            const value = this.localLabel(card.node, `StatValue${i}`, '0', L ? 20 : 26, rgba(0xffd27a), sx, statsY + (L ? 10 : 15), statsW / 3, L ? 26 : 30, { bold: true, font: 'Georgia' });
            const label = this.localLabel(card.node, `StatLabel${i}`, '', L ? 7 : 8, rgba(0x8e99bf), sx, statsY - statsH / 2 + (L ? 11 : 14), statsW / 3, 12, { bold: true });
            this.resultStatValues.push(value);
            this.resultStatLabels.push(label);
        }

        const bestY = statsY - statsH / 2 - (L ? 14 : 20);
        this.resultBestTitle = this.localLabel(card.node, 'ResultBestTitle', '', L ? 9 : 10, rgba(0xb4bedd), 0, bestY, cw - 24, 16);
        this.resultNewBestNode = this.localLabel(card.node, 'NewBest', t('newBest'), 8, rgba(0xffe0a8), 0, bestY - (L ? 16 : 18), 120, 16, { bold: true }).node;
        this.resultBestStats = this.localLabel(card.node, 'ResultBestStats', '', L ? 8 : 9, rgba(0x8791b4), 0, bestY - (L ? 16 : 20), cw - 30, 26, { wrap: true });

        const bw = L ? 200 : 236;
        const bh = L ? 36 : 44;
        let by = -ch / 2 + (L ? 92 : 116);
        const defs: Array<{ id: string; text: string; kind: 'primary' | 'ghost' }> = [
            { id: 'retry', text: t('playAgain'), kind: 'primary' },
            { id: 'home', text: t('backToTitle'), kind: 'ghost' },
        ];
        for (const def of defs) {
            const { node, g } = this.localRect(card.node, `Result-${def.id}`, 0, by, bw, bh);
            if (def.kind === 'primary') {
                this.drawPrimaryButton(g, bw, bh);
                this.localLabel(node, 'BtnLabel', def.text, L ? 12 : 14, rgba(C.darkText), 0, 0, bw, bh, { bold: true });
            } else {
                this.drawGhostButton(g, bw, bh);
                this.localLabel(node, 'BtnLabel', def.text, L ? 10 : 12, rgba(0xd5dcf5), 0, 0, bw, bh, { bold: true });
            }
            const designCy = cy - by;
            this.resultButtons.push({ id: def.id, node, g, label: node.getChildByName('BtnLabel')!.getComponent(Label)!, x: cx - bw / 2, y: designCy - bh / 2, w: bw, h: bh, kind: def.kind });
            this.addHit(`result:${def.id}`, cx, designCy, bw, bh, 'result');
            by -= bh + (def.kind === 'primary' ? 10 : 6);
        }
        root.active = false;
        return root;
    }

    // ------------------------------------------------------------ 可见性

    private applyAllVisibility(): void {
        if (!this.loadingNode) return;
        this.loadingNode.active = this.activeScreen === 'loading';
        this.menuNode.active = this.activeScreen === 'menu';
        this.resultNode.active = this.activeScreen === 'result';
        this.hudClassicNode.active = this.activeScreen === 'game' && this.hudVisible && this.hudKind === 'classic';
        this.hudSwordNode.active = this.activeScreen === 'game' && this.hudVisible && this.hudKind === 'swordplay';
        this.controlsNode.active = this.activeScreen === 'game' && this.controlsVisible;
        this.countdownNode.active = this.countdownVisible;
        this.pauseNode.active = this.pauseVisible;
        this.pauseBtnNode.active = this.activeScreen === 'game' && this.pauseBtnVisible && !this.pauseVisible;
        this.flashNode.active = this.flashAlpha > 0.01;
        this.damageNode.active = this.damageAlpha > 0.01;
    }

    setActiveScreen(screen: 'loading' | 'menu' | 'game' | 'result'): void {
        this.activeScreen = screen;
        if (screen !== 'game') {
            this.pauseBtnVisible = false;
            this.controlsVisible = false;
            this.pauseVisible = false;
        }
        this.applyAllVisibility();
    }

    showPause(visible: boolean): void {
        this.pauseVisible = visible;
        if (visible) this.pauseBtnVisible = false;
        this.applyAllVisibility();
    }

    setPauseButtonVisible(visible: boolean): void {
        this.pauseBtnVisible = visible && this.activeScreen === 'game';
        this.applyAllVisibility();
    }

    setHudKind(kind: 'classic' | 'swordplay'): void {
        this.hudKind = kind;
        this.applyAllVisibility();
    }

    setHudVisible(visible: boolean): void {
        this.hudVisible = visible;
        this.applyAllVisibility();
    }

    setControlsVisible(visible: boolean): void {
        this.controlsVisible = visible;
        if (visible) this.drawAllPads();
        this.applyAllVisibility();
    }

    setCountdown(text: string | null, style: 'number' | 'go' = 'number'): void {
        if (text === null) {
            this.countdownVisible = false;
        } else {
            this.countdownVisible = true;
            if (this.countdownText !== text || this.countdownStyle !== style) {
                this.countdownText = text;
                this.countdownStyle = style;
                this.countdownPop = 1;
            }
            this.countdownLabel.string = text;
            this.countdownLabel.fontSize = style === 'go' ? (this.landscape ? 52 : 60) : (this.landscape ? 88 : 112);
            this.countdownLabel.color = rgba(style === 'go' ? 0xffe0a0 : 0xffe6aa);
        }
        this.applyAllVisibility();
    }

    // ------------------------------------------------------------ 菜单状态

    setMenuState(state: MenuState): void {
        this.menuState = { ...state };
        this.applyMenuState();
    }

    private applyMenuState(): void {
        const s = this.menuState;
        for (const btn of this.modeButtons) {
            btn.active = btn.id === `mode:${s.mode}`;
            this.drawOptionButton(btn);
        }
        for (const btn of this.diffButtons) {
            btn.active = btn.id === `diff:${s.difficulty}`;
            this.drawOptionButton(btn);
        }
        const swordplay = s.mode === 'swordplay';
        if (this.durationTitle) this.durationTitle.string = t(swordplay ? 'durationLabelSwordplay' : 'durationLabel');
        for (const btn of this.durButtons) {
            const sec = Number(btn.id.split(':')[1]) as DurationSec;
            if (swordplay) {
                btn.name.string = String(SWORDPLAY_HP_TIERS[sec]);
                btn.sub.string = t('hpUnit');
            } else {
                btn.name.string = t(`time${sec}` as I18nKey);
                btn.sub.string = t(`time${sec}Sub` as I18nKey);
            }
            btn.active = sec === s.duration;
            this.drawOptionButton(btn);
        }
        if (this.menuRuleLabel) {
            this.menuRuleLabel.string = swordplay
                ? t('roundRuleSwordplay').replaceAll('{hp}', String(SWORDPLAY_HP_TIERS[s.duration]))
                : t('roundRule');
        }
        if (this.ruleCard1Title) {
            this.ruleCard1Title.string = t(swordplay ? 'swordRule1Main' : 'rule2Main');
            this.ruleCard1Sub.string = t(swordplay ? 'swordRule1Sub' : 'rule2Sub');
            this.ruleCard2Title.string = t(swordplay ? 'swordRule2Main' : 'rule1Main');
            this.ruleCard2Sub.string = t(swordplay ? 'swordRule2Sub' : 'rule1Sub');
            this.menuNoteLabel.string = t(swordplay ? 'swordRuleNote' : 'ruleNote');
        }
        if (this.musicLabel) {
            this.musicLabel.string = `♪  ${t('bgmLabel')} ${t(s.musicEnabled ? 'bgmOn' : 'bgmOff')}`;
            this.musicLabel.color = rgba(s.musicEnabled ? 0xffd58c : 0xb4bedd, s.musicEnabled ? 255 : 170);
        }
    }

    // ------------------------------------------------------------ 结算

    setResult(state: ResultState): void {
        const g = this.resultCardG;
        const cw = this.resultCardW;
        const ch = this.resultCardH;
        g.clear();
        drawRoundedRect(g, -cw / 2, -ch / 2, cw, ch, 22, rgba(15, 19, 44), rgba(86, 100, 145), 1.2);
        g.fillColor = rgba(state.victory ? 0xffd27a : 0xff4664, 200);
        g.roundRect(-cw * 0.3, ch / 2 - 3, cw * 0.6, 3, 1.5);
        g.fill();
        this.resultEyebrow.string = state.eyebrow;
        this.resultEyebrow.color = rgba(state.victory ? 0xffdcbe : 0xff96aa, 210);
        this.resultTitle.string = state.title;
        this.resultTitle.color = rgba(state.victory ? 0xffe6aa : 0xff7a8e);
        this.resultSub.string = state.sub;
        for (let i = 0; i < 3; i++) {
            this.resultStatLabels[i].string = state.statLabels[i];
            this.resultStatValues[i].string = state.statValues[i];
            this.resultStatValues[i].color = rgba(i === 0 ? 0xbfeeff : i === 1 ? 0xffd47e : state.swordplay ? 0xff8a9a : 0xf8eedb);
        }
        this.resultBestTitle.string = state.bestTitle;
        this.resultNewBestNode.active = state.newBest;
        this.resultBestStats.string = state.bestStats;
        this.resultBestStats.node.active = !state.newBest;
        this.setActiveScreen('result');
    }

    // ------------------------------------------------------------ 输入

    hitTest(uiX: number, uiY: number): string | null {
        const p = this.toDesign(uiX, uiY);
        if (this.pauseVisible) {
            for (const r of this.hitRegions) {
                if (r.screen === 'pause' && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
            }
            return 'pause:blocker';
        }
        if (this.activeScreen === 'menu' || this.activeScreen === 'result') {
            const screen = this.activeScreen;
            for (const r of this.hitRegions) {
                if (r.screen === screen && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
            }
            return null;
        }
        if (this.activeScreen === 'game') {
            if (this.pauseBtnVisible) {
                const r = this.pauseHitRect;
                if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
            }
            if (this.controlsVisible) {
                for (const r of [this.padHitRects.strike, this.padHitRects.block]) {
                    if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) return r.id;
                }
            }
        }
        return null;
    }

    getSwordSide(uiX: number): SwordplayWeapon {
        return uiX < this.width / 2 ? 'blade' : 'shield';
    }

    setPadPressed(kind: 'strike' | 'block', pressed: boolean): void {
        const pad = this.pads[kind];
        if (!pad) return;
        if (pad.pressed !== pressed) {
            pad.pressed = pressed;
            this.drawPad(kind);
        }
    }

    pulsePad(kind: 'strike' | 'block'): void {
        const pad = this.pads[kind];
        if (pad) pad.pulse = 1;
    }

    setCuePad(weapon: SwordplayWeapon | null): void {
        for (const kind of ['strike', 'block'] as const) {
            const pad = this.pads[kind];
            if (!pad) continue;
            const cue = (kind === 'strike' && weapon === 'blade') || (kind === 'block' && weapon === 'shield');
            if (pad.cue !== cue) {
                pad.cue = cue;
                this.drawPad(kind);
            }
        }
    }

    // ------------------------------------------------------------ HUD 更新

    setTimer(seconds: number, pct: number, urgent: boolean): void {
        this.hudTimerSeconds = seconds;
        this.hudTimerPct = Math.max(0, Math.min(1, pct));
        this.hudTimerUrgent = urgent;
        if (this.hudTimerLabel) {
            this.hudTimerLabel.string = String(seconds);
            this.hudTimerLabel.color = rgba(urgent ? 0xff8a8a : 0xf8eedb);
        }
        this.drawTimerPanel();
    }

    private drawTimerPanel(): void {
        if (!this.hudTimerG) return;
        const g = this.hudTimerG;
        const w = this.hudTimerW;
        const h = this.hudTimerH;
        g.clear();
        drawRoundedRect(g, -w / 2, -h / 2, w, h, 18, rgba(10, 14, 34), this.hudTimerUrgent ? rgba(255, 106, 122) : rgba(58, 74, 118), 1.2);
        const barW = w - 32;
        const barH = 6;
        const bx = -barW / 2;
        const by = -h / 2 + 10;
        drawRoundedRect(g, bx, by, barW, barH, 3, rgba(255, 255, 255, 24), null);
        if (this.hudTimerPct > 0.001) {
            g.fillColor = rgba(this.hudTimerUrgent ? 0xff5f6e : 0xffcf6e);
            g.roundRect(bx, by, barW * this.hudTimerPct, barH, 3);
            g.fill();
        }
    }

    setScore(blocks: number, counters: number, diffLabel: string): void {
        if (this.hudBlocksLabel) this.hudBlocksLabel.string = String(blocks);
        if (this.hudCountersLabel) this.hudCountersLabel.string = String(counters);
        if (this.hudDiffLabel) this.hudDiffLabel.string = diffLabel;
    }

    setHintFaded(faded: boolean): void {
        if (!this.hudHintLabel) return;
        this.hudHintLabel.node.active = !faded && !this.landscape;
    }

    setSwordplayHp(hp: number, maxHp: number, bump = false): void {
        if (!this.swordHpLabel) return;
        this.swordHpLabel.string = `${hp} / ${maxHp}`;
        this.swordHpRatio = Math.max(0, Math.min(1, hp / Math.max(1, maxHp)));
        this.drawSwordHpBar();
        if (bump) this.swordHpG.node.setScale(1.04, 1.15, 1);
    }

    setSwordplayHearts(hearts: number, maxHearts: number): void {
        for (let i = 0; i < this.swordHearts.length; i++) {
            const slot = this.swordHearts[i];
            const g = slot.getComponent(Graphics);
            if (!g) continue;
            g.clear();
            const full = i < hearts && i < maxHearts;
            drawIcon(g, 'heart', 0, 0, this.landscape ? 22 : 26, full ? rgba(0xff5f7c) : rgba(0x3a2947, 150));
            slot.setScale(full ? 1 : 0.86, full ? 1 : 0.86, 1);
        }
    }

    setSwordCue(visible: boolean, rotation: number, weapon: SwordplayWeapon, urgent: boolean): void {
        if (!this.swordCueNode) return;
        this.swordCueNode.active = visible;
        if (!visible) {
            this.setCuePad(null);
            return;
        }
        this.swordCueArrowNode.setRotationFromEuler(0, 0, rotation);
        const accent = weapon === 'blade' ? 0xffd58a : 0xbfe8ff;
        this.swordCueArrowG.clear();
        drawIcon(this.swordCueArrowG, 'arrow', 0, 0, this.landscape ? 62 : 72, rgba(urgent ? 0xffffff : accent));
        this.swordCueWeaponLabel.string = t(weapon === 'blade' ? 'swordCueBlade' : 'swordCueShield');
        this.swordCueWeaponLabel.color = rgba(urgent ? 0xfff4e2 : accent);
        this.swordCueLabel.color = rgba(accent);
        this.swordCueWeaponG.clear();
        drawPill(this.swordCueWeaponG, 146, 24, rgba(weapon === 'blade' ? 0x40240c : 0x0c2238, 205), rgba(accent, 200), 1);
        this.swordCueWeaponIconG.clear();
        drawIcon(this.swordCueWeaponIconG, weapon === 'blade' ? 'dagger' : 'shield', 0, 0, 12, rgba(accent));
        this.setCuePad(weapon);
    }

    setSwordCombo(visible: boolean, ratio: number, count = 1): void {
        if (!this.swordComboNode) return;
        this.swordComboNode.active = visible;
        if (!visible) return;
        this.swordComboCount.string = `×${count}`;
        const g = this.swordComboG;
        g.clear();
        const w = 164;
        const h = 78;
        drawRoundedRect(g, -w / 2, -h / 2, w, h, 18, rgba(28, 16, 30, 200), rgba(255, 200, 120, 160), 1.4);
        const barW = 120;
        const bx = -barW / 2;
        const by = -h / 2 + 10;
        drawRoundedRect(g, bx, by, barW, 4, 2, rgba(255, 255, 255, 40), null);
        if (ratio > 0) {
            g.fillColor = rgba(0xffcf6e);
            g.roundRect(bx, by, barW * Math.max(0, Math.min(1, ratio)), 4, 2);
            g.fill();
        }
    }

    // ------------------------------------------------------------ 反馈

    flash(kind: 'white' | 'cyan' | 'gold' | 'red'): void {
        const map = { white: 0xffffff, cyan: 0xa8e4ff, gold: 0xffd27a, red: 0xff4664 };
        this.flashColor = map[kind];
        this.flashAlpha = kind === 'white' ? 0.65 : 0.45;
        this.flashNode.active = true;
    }

    damage(): void {
        this.damageAlpha = 0.55;
        this.damageNode.active = true;
    }

    spawnCallout(text: string, kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash', pctX: number, pctY: number): void {
        if (!this.calloutLayer) return;
        const fontSize = kind === 'slash' ? 30 : 34;
        const col = kind === 'block' ? 0xc9f1ff : kind === 'counter' ? 0xffe2a0 : kind === 'perfect' ? 0xfff0c8 : kind === 'hit' ? 0xff9aab : 0xffe7b8;
        const label = createLabel(this.calloutLayer, `Callout-${kind}`, text, fontSize, rgba(col), {
            width: 360, height: fontSize * 1.25, bold: true, fontFamily: 'Georgia', outline: rgba(10, 10, 24, 200), outlineWidth: 2,
        });
        const cx = Math.max(0.18, Math.min(0.82, pctX / 100));
        const cy = Math.max(0.18, Math.min(0.72, pctY / 100));
        const x = (cx * this.designW) - this.designW / 2;
        const y = this.designH / 2 - cy * this.designH;
        label.node.setPosition(x, y, 0);
        label.node.setScale(0.4, 0.4, 1);
        this.callouts.push({ node: label.node, age: 0, duration: 1.04, startY: y, x });
    }

    // ------------------------------------------------------------ 每帧动画

    update(dt: number): void {
        this.time += dt;
        if (this.flashAlpha > 0 && this.flashG) {
            this.flashAlpha = Math.max(0, this.flashAlpha - dt * 3.2);
            const W = this.designW;
            const H = this.designH;
            this.flashG.clear();
            this.flashG.fillColor = rgba(this.flashColor, Math.round(this.flashAlpha * 180));
            this.flashG.rect(-W / 2, -H / 2, W, H);
            this.flashG.fill();
            this.flashOpacity.opacity = Math.round(this.flashAlpha * 255);
            if (this.flashAlpha <= 0) this.flashNode.active = false;
        }
        if (this.damageAlpha > 0 && this.damageG) {
            this.damageAlpha = Math.max(0, this.damageAlpha - dt * 0.8);
            const W = this.designW;
            const H = this.designH;
            this.damageG.clear();
            this.damageG.fillColor = rgba(0xff2846, Math.round(this.damageAlpha * 150));
            this.damageG.rect(-W / 2, -H / 2, W, H);
            this.damageG.fill();
            this.damageOpacity.opacity = Math.round(this.damageAlpha * 255);
            if (this.damageAlpha <= 0) this.damageNode.active = false;
        }
        if (this.countdownVisible) {
            this.countdownPop = Math.max(0, this.countdownPop - dt * 3.4);
            const s = 1 + 0.2 * Math.sin((1 - this.countdownPop) * Math.PI) * 0.6;
            this.countdownLabel.node.setScale(s, s, 1);
        }
        if (this.activeScreen === 'menu' && this.startButtonNode) {
            this.startPulseTime += dt;
            const s = 1 + Math.sin(this.startPulseTime * 2.6) * 0.018;
            this.startButtonNode.setScale(s, s, 1);
        }
        for (const kind of ['strike', 'block'] as const) {
            const pad = this.pads[kind];
            if (!pad) continue;
            if (pad.pulse > 0) {
                pad.pulse = Math.max(0, pad.pulse - dt * 5);
                const s = 1 - 0.08 * Math.sin(pad.pulse * Math.PI);
                pad.node.setScale(s, s, 1);
            } else {
                pad.node.setScale(1, 1, 1);
            }
        }
        for (let i = this.callouts.length - 1; i >= 0; i--) {
            const c = this.callouts[i];
            c.age += dt;
            const k = Math.min(1, c.age / c.duration);
            const eased = 1 - Math.pow(1 - k, 3);
            c.node.setPosition(c.x, c.startY + eased * 46, 0);
            const scale = k < 0.16 ? 0.5 + (k / 0.16) * 0.62 : 1.12 - Math.min(1, (k - 0.16) / 0.84) * 0.12;
            c.node.setScale(scale, scale, 1);
            const opNode = c.node.getComponent(UIOpacity) ?? c.node.addComponent(UIOpacity);
            opNode.opacity = Math.round(255 * (1 - Math.max(0, (k - 0.55) / 0.45)));
            if (k >= 1) {
                c.node.removeFromParent();
                c.node.destroy();
                this.callouts.splice(i, 1);
            }
        }
    }

    get activeScreenName(): string {
        return this.activeScreen;
    }

    isPauseVisible(): boolean {
        return this.pauseVisible;
    }


}
