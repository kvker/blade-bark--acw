/**
 * 原生 Cocos UI：加载屏、标题菜单、三模式/四难度/四档时长选择、经典/狂暴 HUD、剑斗 HUD、
 * 底部双键、倒计时、飘字、暂停、结算与屏幕闪光/受击反馈。
 * 界面英文单语；设计坐标见 layout（竖屏 390×844 / 横屏 844×390），按可见尺寸等比缩放并居中。
 */
import { Color, Graphics, Label, Node, Sprite, UIOpacity, UITransform } from 'cc';
import { t, type I18nKey } from '../platform/i18n';
import { SWORDPLAY_HP_TIERS, type DifficultyId, type DurationSec, type GameMode } from '../game/difficulty';
import { SWORD_ATTACK_DIRECTION, SWORD_ATTACK_WEAPON } from '../game/types';
import type { GameSnapshot, SwordDirection, SwordplayWeapon } from '../game/types';
import type { GameConfig } from '../config';
import { color, createLabel, createUINode, rgba, drawRoundedRect } from './widgets';
import { drawIcon } from './icons';
import { makeSkinSprite, setSkinSpriteFrame, type Insets, type SkinSpriteOpts } from './theme';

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
    bg: Sprite | null;
    insets: Insets;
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

const BTN_INSETS: Insets = [12, 5, 12, 5];
const BTN_INSETS_LANDSCAPE: Insets = [16, 5, 16, 5];
const PRIMARY_INSETS: Insets = [30, 8, 30, 8];
const GHOST_INSETS: Insets = [22, 8, 22, 8];
const PANEL_INSETS: Insets = [58, 58, 58, 58];
const SMALL_PANEL_INSETS: Insets = [14, 9, 14, 9];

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
    private hudTimerFill: Sprite | null = null;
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
    private swordHpFill: Sprite | null = null;
    private swordPw = 250;
    private swordHpRatio = 1;
    private swordHearts: Node[] = [];
    private swordHeartSprites: Array<Sprite | null> = [];
    private swordCueWeaponBg: Node | null = null;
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
    private pads: Record<'strike' | 'block', { node: Node; g: Graphics; bg: Sprite | null; label: Label; pressed: boolean; cue: boolean; pulse: number; size: number; x: number; y: number }> = {} as never;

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

    /** 在设计根坐标系（左上原点）放置一张主题图片。 */
    private rootSkin(parent: Node, key: string, w: number, h: number, cx: number, cy: number, opts: SkinSpriteOpts = {}): Node | null {
        const p = this.toRootLocal(cx, cy);
        return makeSkinSprite(parent, key, w, h, { ...opts, x: p.x, y: p.y });
    }

    /** 在父节点本地坐标（中心原点）放置一张主题图片。 */
    private localSkin(parent: Node, key: string, w: number, h: number, cx: number, cy: number, opts: SkinSpriteOpts = {}): Node | null {
        return makeSkinSprite(parent, key, w, h, { ...opts, x: cx, y: cy });
    }

    /** 给已有按钮/卡片节点加背景皮肤（插到最底层，保留文字与命中区）。 */
    private skinChild(parent: Node, key: string, w: number, h: number, opts: SkinSpriteOpts = {}): Sprite | null {
        const node = makeSkinSprite(parent, key, w, h, { ...opts, x: opts.x ?? 0, y: opts.y ?? 0 });
        return node ? node.getComponent(Sprite) : null;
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

    /** 可见视口在 designRoot 本地坐标下的覆盖尺寸（宽高比与设计稿不同时向两侧/上下扩展，用于全屏蒙版）。 */
    private coverW(): number {
        return Math.max(this.designW, this.width / Math.max(0.0001, this.scale));
    }

    private coverH(): number {
        return Math.max(this.designH, this.height / Math.max(0.0001, this.scale));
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
        this.swordHeartSprites = [];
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
        const coverW = this.coverW();
        const coverH = this.coverH();
        const bg = this.rootRect(root, 'LoadingBg', W / 2, H / 2, coverW, coverH).g;
        bg.fillColor = color(7, 11, 32, 255);
        bg.rect(-coverW / 2, -coverH / 2, coverW, coverH);
        bg.fill();
        bg.fillColor = rgba(0x162056, 120);
        bg.circle(0, H * 0.08, Math.min(W, H) * 0.44);
        bg.fill();
        this.rootSkin(root, 'ar_divider', Math.min(260, W - 80), 28, W / 2, H / 2 - 52, { name: 'LoadingOrnament' });
        this.rootSkin(root, 'ar_icon_crown', 40, 40, W / 2, H / 2 - 96, { name: 'LoadingCrown' });
        this.rootLabel(root, 'LoadingText', t('loading'), 13, rgba(0xf0dfbd), W / 2, H / 2 + 20, 320, 30);
        return root;
    }

    private buildScreenFx(W: number, H: number): void {
        const coverW = this.coverW();
        const coverH = this.coverH();
        const flash = this.rootRect(this.designRoot, 'Flash', W / 2, H / 2, coverW, coverH);
        this.flashNode = flash.node;
        this.flashG = flash.g;
        this.flashOpacity = this.flashNode.addComponent(UIOpacity);
        this.flashOpacity.opacity = 0;
        this.flashNode.active = false;
        const damage = this.rootRect(this.designRoot, 'Damage', W / 2, H / 2, coverW, coverH);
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
        const coverW = this.coverW();
        const coverH = this.coverH();
        const bg = this.rootRect(root, 'MenuBg', W / 2, H / 2, coverW, coverH).g;
        bg.fillColor = color(4, 7, 20, 112);
        bg.rect(-coverW / 2, -coverH / 2, coverW, coverH);
        bg.fill();
        bg.fillColor = color(3, 5, 16, 122);
        bg.rect(-coverW / 2, -coverH / 2, coverW, coverH * 0.36);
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
                diffLabelY: 173.5, diffY: 202,
                durLabelY: 230.5, durY: 259,
                pillY: 291, pillW: 440, pillH: 26,
                startY: 328, startW: 260, startH: 42,
                musicX: cx, musicY: 362, musicW: 112, musicH: 22,
            }
            : {
                tagY: 46, logoY: 80, logoFont: 36, sealX: 362, sealY: 78,
                desc: true, descY: 119,
                rulesY: 180, rulesH: 74, rulesW: 354,
                note: true, noteY: 241, noteH: 40,
                modeLabelY: 276, modeY: 309, rowH: 44, rowX: 18, rowW: 354, rowGapMode: 5, rowGapDiff: 4,
                diffLabelY: 338.5, diffY: 368,
                durLabelY: 397.5, durY: 427,
                pillY: 475, pillW: 354, pillH: 30,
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
        createLabel(logo, 'LogoMain', t('logoMain'), L ? 33 : 39, rgba(0xffe3a8), {
            width: logoW, height: P.logoFont * 1.3, bold: false, fontFamily: 'Gotfridus', align: 'center',
            outline: rgba(52, 18, 8, 220), outlineWidth: 2.5,
        });
        const crownSize = L ? 26 : 28;
        this.rootSkin(root, 'ar_icon_crown', crownSize, crownSize, P.sealX + (L ? 0 : 5), P.sealY, { name: 'SealCrown' });

        if (P.desc) {
            this.rootLabel(root, 'MenuDesc', t('menuDesc'), 13, rgba(0xc3cbe9), cx, P.descY, 330, 46, { wrap: true, lineHeight: 19 });
        }

        this.buildRuleCards(root, cx, P.rulesY, P.rulesH, P.rulesW, L);

        if (P.note) {
            const nb = this.rootRect(root, 'NoteBack', cx, P.noteY, 358, P.noteH + 8).g;
            drawRoundedRect(nb, -179, -(P.noteH + 8) / 2, 358, P.noteH + 8, 10, rgba(4, 7, 18, 172), rgba(206, 170, 98, 70), 1);
        }
        this.menuNoteLabel = this.rootLabel(root, 'MenuNote', t('ruleNote'), 9.5, rgba(0xd2c9ba), cx, P.noteY, 340, P.noteH, { wrap: true, lineHeight: 12.5, outline: rgba(4, 6, 16, 230) });
        this.menuNoteLabel.node.active = P.note;

        // mode
        const optH = L ? P.rowH - 2 : P.rowH;
        this.rootLabel(root, 'ModeTitle', t('modeLabel'), L ? 9 : 10, rgba(0xffd9a0, 235), cx, P.modeLabelY, 250, 14, { bold: true, outline: rgba(4, 6, 16, 220) });
        this.drawRowPanel(root, P.rowX, P.modeY, P.rowW, P.rowH, optH);
        const modeSpecs: Array<{ id: GameMode; name: I18nKey; sub: I18nKey; accent: number }> = [
            { id: 'classic', name: 'modeClassic', sub: 'modeClassicSub', accent: 0xa8e4ff },
            { id: 'frenzy', name: 'modeFrenzyShort', sub: 'modeFrenzySub', accent: 0xff9b8a },
            { id: 'swordplay', name: 'modeSwordplay', sub: 'modeSwordplaySub', accent: 0xffcf6e },
        ];
        const mW = (P.rowW - P.rowGapMode * 2) / 3;
        for (let i = 0; i < 3; i++) {
            const spec = modeSpecs[i];
            const bx = P.rowX + i * (mW + P.rowGapMode) + mW / 2;
            this.modeButtons.push(this.makeOptionButton(root, `mode:${spec.id}`, `mode-${spec.id}`, t(spec.name), t(spec.sub), bx, P.modeY, mW, optH, spec.accent, 'menu'));
        }

        // difficulty
        this.rootLabel(root, 'DiffTitle', t('difficultyLabel'), L ? 9 : 10, rgba(0xffd9a0, 235), cx, P.diffLabelY, 250, 14, { bold: true, outline: rgba(4, 6, 16, 220) });
        this.drawRowPanel(root, P.rowX, P.diffY, P.rowW, P.rowH, optH);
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
            this.diffButtons.push(this.makeOptionButton(root, `diff:${spec.id}`, `diff-${spec.id}`, t(spec.name), t(spec.sub), bx, P.diffY, dW, optH, spec.accent, 'menu'));
        }

        // duration / boss hp
        this.durationTitle = this.rootLabel(root, 'DurTitle', t('durationLabel'), L ? 9 : 10, rgba(0xffd9a0, 235), cx, P.durLabelY, 250, 14, { bold: true, outline: rgba(4, 6, 16, 220) });
        this.drawRowPanel(root, P.rowX, P.durY, P.rowW, P.rowH, optH);
        const durSpecs: Array<{ sec: DurationSec; name: string; sub: string }> = [
            { sec: 30, name: t('time30'), sub: t('time30Sub') },
            { sec: 60, name: t('time60'), sub: t('time60Sub') },
            { sec: 120, name: t('time120'), sub: t('time120Sub') },
            { sec: 300, name: t('time300'), sub: t('time300Sub') },
        ];
        for (let i = 0; i < 4; i++) {
            const spec = durSpecs[i];
            const bx = P.rowX + i * (dW + P.rowGapDiff) + dW / 2;
            this.durButtons.push(this.makeOptionButton(root, `dur:${spec.sec}`, `dur-${spec.sec}`, spec.name, spec.sub, bx, P.durY, dW, optH, 0xa8e4ff, 'menu'));
        }

        // round rule pill
        const pill = this.rootRect(root, 'RulePill', cx, P.pillY, P.pillW, P.pillH);
        this.skinChild(pill.node, 'noct_inset', P.pillW, P.pillH, { insets: [10, 8, 10, 8], opacity: 240 });
        this.menuRuleLabel = this.rootLabel(root, 'RulePillText', t('roundRule'), L ? 9.5 : 10, rgba(0xffe6b8), cx, P.pillY, P.pillW - 44, P.pillH);

        // start
        const start = this.rootRect(root, 'StartButton', cx, P.startY, P.startW, P.startH);
        this.startButtonNode = start.node;
        this.skinChild(start.node, 'ar_button_hover', P.startW, P.startH, { insets: PRIMARY_INSETS });
        this.localLabel(start.node, 'StartLabel', t('start'), L ? 13 : 15, rgba(0xfff4dc), -13, 0, P.startW - 56, P.startH, { font: 'Gotfridus' });
        const arrow = createUINode(start.node, 'StartArrow', 16, 16);
        arrow.setPosition(L ? 66 : 75, 0, 0);
        drawIcon(arrow.addComponent(Graphics), 'arrow', 0, 0, 14, rgba(0xffe2a8));
        this.addHit('menu:start', cx, P.startY, P.startW, P.startH, 'menu');

        // music
        const music = this.rootRect(root, 'MusicButton', P.musicX, P.musicY, P.musicW, P.musicH);
        this.skinChild(music.node, 'ar_button_small_normal', P.musicW, P.musicH, { insets: [22, 5, 22, 5] });
        this.musicLabel = this.localLabel(music.node, 'MusicLabel', `♪  ${t('bgmLabel')} ${t('bgmOn')}`, L ? 9 : 10, rgba(0xffe1a6), 0, 0, P.musicW - 22, P.musicH, { bold: true });
        this.addHit('menu:music', P.musicX, P.musicY, P.musicW, P.musicH, 'menu');

        root.active = false;
        return root;
    }

    private drawRowPanel(root: Node, x: number, cy: number, w: number, h: number, buttonH = h - 4): void {
        const ph = buttonH + 4;
        const panelH = Math.max(h + 2, ph);
        const { g } = this.rootRect(root, 'RowPanel', x + w / 2, cy, w + 8, panelH);
        drawRoundedRect(g, -(w + 8) / 2, -panelH / 2, w + 8, panelH, 12, rgba(5, 7, 20, 165), rgba(206, 170, 98, 120), 1);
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
            const { node } = this.rootRect(root, `RuleCard${i}`, specs[i].cx, cy, cardW, h);
            this.skinChild(node, 'bw_panel', cardW, h, { insets: SMALL_PANEL_INSETS, opacity: 238 });

            const badgeR = landscape ? 10 : 12;
            const flowY = h / 2 - 11 - badgeR;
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
                sub = this.localLabel(node, 'RuleSub', '', fontSub, rgba(0xc3cde6), 0, -18.5, cardW - 14, 12);
            }
            if (i === 0) { this.ruleCard1Title = title; this.ruleCard1Sub = sub; }
            else { this.ruleCard2Title = title; this.ruleCard2Sub = sub; }
        }
    }

    private makeOptionButton(parent: Node, id: string, name: string, title: string, sub: string, cx: number, cy: number, w: number, h: number, accent: number, screen: HitRegion['screen']): OptionButton {
        const { node, g } = this.rootRect(parent, name, cx, cy, w, h);
        // 安全区：按按钮内金框宽度收缩文字可占宽度，Cocos Label 的 SHRINK 兜底不同设备字体差异，避免左右溢出
        const compact = !this.landscape && w < 100;
        const insets: Insets = this.landscape ? BTN_INSETS_LANDSCAPE : BTN_INSETS;
        const padX = this.landscape ? 40 : (compact ? 28 : 32);
        const bg = this.skinChild(node, 'ar_button_normal', w, h, { insets });
        const nameFont = this.landscape ? 10.5 : (compact ? 10.4 : 11);
        const subFont = this.landscape ? 7 : (compact ? 6.8 : 7.2);
        const nameLabel = this.localLabel(node, `${name}Name`, title, nameFont, rgba(0xf0dfbd), 0, this.landscape ? 3.6 : 5.2, w - padX, 14, { bold: true });
        const subLabel = this.localLabel(node, `${name}Sub`, sub, subFont, rgba(0xcbb993, 235), 0, this.landscape ? -4.5 : -5.4, w - padX, 10);
        const rect = this.addHit(id, cx, cy, w, h, screen);
        return { id, rect, node, g, name: nameLabel, sub: subLabel, accent, active: false, w, h, bg, insets };
    }

    private drawOptionButton(btn: OptionButton): void {
        const { g, w, h } = btn;
        g.clear();
        if (btn.bg) {
            setSkinSpriteFrame(btn.bg, btn.active ? 'ar_button_hover' : 'ar_button_normal', btn.insets);
        }
        if (btn.active) {
            btn.name.color = rgba(0xfffbf0);
            btn.sub.color = rgba(btn.accent);
        } else {
            btn.name.color = rgba(0xe4d2ad);
            btn.sub.color = rgba(0xc4b18a);
        }
    }


    // ---- Classic HUD
    private buildHudClassic(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'HudClassic', W, H);
        root.setPosition(0, 0, 0);
        const L = this.landscape;
        // ar_name_plate 纹理上下各有约 15% 透明留白，9-slice 后可见牌面高度小于节点高度；
        // 加高节点并适度缩小 Gotfridus 数字，确保数字上下都有清晰留白、不贴金边。
        const timerW = L ? 200 : 226;
        const timerH = L ? 52 : 60;
        const timerCx = W / 2;
        const timerCy = L ? 24 : 36;
        this.hudTimerW = timerW;
        this.hudTimerH = timerH;
        const timer = this.rootRect(root, 'HudTimer', timerCx, timerCy, timerW, timerH);
        this.hudTimerG = timer.g;
        this.skinChild(timer.node, 'ar_name_plate', timerW, timerH, { insets: [36, L ? 6 : 8, 36, L ? 6 : 8] });
        // 王冠、倒计时数字与单位整体在牌面内水平/垂直居中；进度条独立放在牌面下方，避免把数字顶到上沿
        this.localSkin(timer.node, 'ar_icon_crown', L ? 16 : 20, L ? 16 : 20, -timerW / 2 + 31, 0, { name: 'HudMoon', back: false });
        this.hudTimerLabel = this.localLabel(timer.node, 'HudTimerValue', '30', L ? 18 : 24, rgba(0xfff1cf), L ? -3 : -4, 1, 70, L ? 26 : 34, { font: 'Gotfridus' });
        this.localLabel(timer.node, 'HudTimerUnit', t('resultSeconds'), L ? 9 : 10, rgba(0xd9c69f), L ? 14 : 19, 1, 24, 14, { bold: true });
        const barW = timerW - 36;
        const barH = L ? 5 : 6;
        const bar = createUINode(timer.node, 'HudTimerBar', barW, barH);
        bar.setPosition(0, -(timerH / 2 - (L ? 5 : 6)), 0);
        makeSkinSprite(bar, 'noct_progress_track', barW, barH, { insets: [12, 0, 12, 0], name: 'Track' });
        const fillNode = makeSkinSprite(bar, 'noct_progress_fill', barW - 4, Math.max(2, barH - 2), { fill: 1, name: 'Fill', color: rgba(0xffd27a) });
        this.hudTimerFill = fillNode ? fillNode.getComponent(Sprite) : null;

        const chipY = L ? 66 : 91;
        const chipH = L ? 22 : 28;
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
        const { node } = this.rootRect(parent, name, cx, cy, w, h);
        this.skinChild(node, 'noct_inset', w, h, { insets: [10, 8, 10, 8], opacity: 232 });
        if (icon) {
            const iconNode = createUINode(node, 'Icon', 15, 15);
            iconNode.setPosition(-w / 2 + 15, 0, 0);
            makeSkinSprite(iconNode, icon === 'shield' ? 'ar_icon_shield' : 'ar_icon_sword', 15, 15, { name: 'IconArt', x: 0, y: 0 });
            this.localLabel(node, 'Label', text, 7.5, rgba(accent), -2, 0, w - 56, 12, { align: 'left', bold: true });
            this.localLabel(node, 'Value', '0', 15, rgba(0xfff1cf), w / 2 - 14, 0, 22, 18, { align: 'right', bold: true });
        } else {
            this.localLabel(node, 'Text', '', 9, rgba(accent), 0, 0, w - 22, 14, { bold: true });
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
        const barH = L ? 28 : 34;
        const barCy = topY + (L ? 14 : 16) + barH / 2;
        const bar = createUINode(root, 'SwordHpBar', panelW, barH);
        this.placeRoot(bar, panelCx, barCy, panelW, barH);
        this.swordHpG = bar.addComponent(Graphics);
        makeSkinSprite(bar, 'ar_boss_frame', panelW, barH, { insets: [22, 10, 22, 10], name: 'BossFrame' });
        const fillNode = makeSkinSprite(bar, 'ar_boss_fill', panelW - 8, barH, { fill: 1, name: 'BossFill', x: 0, y: 0 });
        this.swordHpFill = fillNode ? fillNode.getComponent(Sprite) : null;

        const heartSize = L ? 24 : 28;
        const hx0 = (L ? 16 : 14) + heartSize / 2;
        const hy = topY + (L ? 14 : 16) + barH + 6 + heartSize / 2;
        for (let i = 0; i < 3; i++) {
            const slot = createUINode(root, `HeartSlot${i}`, heartSize, heartSize);
            this.placeRoot(slot, hx0 + i * (heartSize + 4), hy, heartSize, heartSize);
            const orb = makeSkinSprite(slot, 'ar_orb_full', heartSize, heartSize, { name: 'Orb', x: 0, y: 0 });
            this.swordHearts.push(slot);
            this.swordHeartSprites.push(orb ? orb.getComponent(Sprite) : null);
        }

        this.swordCueNode = createUINode(root, 'SwordCue', 160, 150);
        this.placeRoot(this.swordCueNode, W / 2, H * 0.33, 160, 150);
        const arrowNode = createUINode(this.swordCueNode, 'CueArrow', 80, 80);
        arrowNode.setPosition(0, 28, 0);
        this.swordCueArrowNode = arrowNode;
        this.swordCueArrowG = arrowNode.addComponent(Graphics);
        drawIcon(this.swordCueArrowG, 'arrow', 0, 0, L ? 62 : 72, rgba(0xffe6b0));
        const weaponNode = createUINode(this.swordCueNode, 'CueWeapon', 164, 28);
        weaponNode.setPosition(0, -26, 0);
        this.swordCueWeaponG = weaponNode.addComponent(Graphics);
        this.skinChild(weaponNode, 'ar_name_plate', 164, 28, { insets: [26, 5, 26, 5] });
        const cueIconNode = createUINode(weaponNode, 'CueWeaponIcon', 14, 14);
        cueIconNode.setPosition(-60, 0, 0);
        this.swordCueWeaponIconG = cueIconNode.addComponent(Graphics);
        drawIcon(this.swordCueWeaponIconG, 'dagger', 0, 0, 12, rgba(0xffd58a));
        this.swordCueWeaponLabel = this.localLabel(weaponNode, 'CueWeaponText', t('swordCueBlade'), 10.5, rgba(0xffe9c8), 10, 0, 122, 20, { bold: true });
        this.swordCueLabel = this.localLabel(this.swordCueNode, 'CueSwipe', t('swordCueSwipe'), 10, rgba(0xffe2b0), 0, -50, 120, 16, { bold: true, outline: rgba(8, 10, 22, 230) });
        this.swordCueNode.active = false;

        this.swordComboNode = createUINode(root, 'SwordCombo', 170, 82);
        this.placeRoot(this.swordComboNode, W / 2, H * 0.24, 170, 82);
        this.skinChild(this.swordComboNode, 'ar_banner_dark', 176, 78, { insets: [64, 16, 64, 16] });
        const comboBar = createUINode(this.swordComboNode, 'ComboBar', 170, 16);
        comboBar.setPosition(0, -29, 0);
        this.swordComboG = comboBar.addComponent(Graphics);
        this.swordComboCount = this.localLabel(this.swordComboNode, 'ComboCount', '×1', L ? 28 : 32, rgba(0xfff3d6), 0, 10, 120, 34, { font: 'Gotfridus' });
        this.localLabel(this.swordComboNode, 'ComboLabel', t('swordComboLabel'), 10, rgba(0xffd9a0), 0, -20, 160, 16, { bold: true });
        this.swordComboNode.active = false;
        root.active = false;
        return root;
    }

    private drawSwordHpBar(): void {
        if (this.swordHpG) this.swordHpG.clear();
        if (this.swordHpFill) {
            this.swordHpFill.fillRange = Math.max(0, Math.min(1, this.swordHpRatio));
            this.swordHpFill.color = rgba(this.swordHpRatio <= 0.3 ? 0xffb07a : 0xffffff);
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
            const bgNode = makeSkinSprite(node, spec.kind === 'strike' ? 'ui_pad_strike' : 'ui_pad_block', size, size, { name: 'PadArt' });
            const bg = bgNode ? bgNode.getComponent(Sprite) : null;
            const label = this.localLabel(node, 'PadLabel', spec.label, L ? 11 : 12, rgba(0xfff0d2), 0, -size / 2 - 10, size + 20, 16, { font: 'Gotfridus' });
            this.pads[spec.kind] = { node, g, bg, label, pressed: false, cue: false, pulse: 0, size, x: spec.cx, y: cy };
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
        if (pad.bg) {
            pad.bg.color = active ? rgba(0xfff2d8) : rgba(0xffffff);
            pad.bg.node.setScale(active ? 1.04 : 1, active ? 1.04 : 1, 1);
        }
        if (active) {
            g.strokeColor = rgba(accent, 220);
            g.lineWidth = 2.2;
            g.circle(0, 0, r + 2 + pad.pulse * 3);
            g.stroke();
            g.strokeColor = rgba(accent, 110);
            g.lineWidth = 1.2;
            g.circle(0, 0, r + 7 + pad.pulse * 5);
            g.stroke();
        }
    }

    // ---- Countdown / Pause button
    private buildCountdown(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Countdown', W, H);
        root.setPosition(0, 0, 0);
        this.countdownLabel = this.rootLabel(root, 'CountdownNumber', '3', 112, rgba(0xffe6aa), W / 2, H / 2, 340, 150, { font: 'Gotfridus', outline: rgba(48, 16, 8, 230) });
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
        makeSkinSprite(node, 'ar_action_blank', size, size, { name: 'PauseArt' });
        const iconNode = createUINode(node, 'PauseIcon', size, size);
        const g = iconNode.addComponent(Graphics);
        drawIcon(g, 'pause', 0, 0, 13, rgba(0xffe9bd));
        this.pauseHitRect = this.addHit('game:pause', cx, cy, size, size, 'game');
        node.active = false;
        return node;
    }

    // ---- Pause overlay
    private buildPause(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Pause', W, H);
        root.setPosition(0, 0, 0);
        const coverW = this.coverW();
        const coverH = this.coverH();
        const bg = this.rootRect(root, 'PauseBg', W / 2, H / 2, coverW, coverH).g;
        bg.fillColor = color(3, 5, 16, 224);
        bg.rect(-coverW / 2, -coverH / 2, coverW, coverH);
        bg.fill();
        const L = this.landscape;
        const cw = L ? 360 : 316;
        const ch = L ? 288 : 330;
        const cx = W / 2;
        const cy = H / 2;
        const card = this.rootRect(root, 'PauseCard', cx, cy, cw, ch);
        this.skinChild(card.node, 'ar_panel_medium', cw, ch, { insets: PANEL_INSETS });
        this.localSkin(card.node, 'ar_icon_skull', L ? 28 : 36, L ? 28 : 36, 0, ch / 2 - (L ? 28 : 42), { name: 'PauseSkull', back: false });
        const title = this.localLabel(card.node, 'PauseTitle', t('pauseTitle'), L ? 28 : 34, rgba(0xffe3a8), 0, ch / 2 - (L ? 68 : 94), cw - 24, 40, { font: 'Gotfridus', outline: rgba(30, 10, 6, 200) });
        void title;
        this.localLabel(card.node, 'PauseHint', t('pauseHint'), L ? 10 : 11, rgba(0xd8c9b0), 0, ch / 2 - (L ? 98 : 122), cw - 28, 18);
        const bw = L ? 226 : 238;
        const bh = L ? 40 : 44;
        let ly = ch / 2 - (L ? 138 : 178);
        const defs: Array<{ id: string; text: string; kind: 'primary' | 'ghost' }> = [
            { id: 'resume', text: t('pauseResume'), kind: 'primary' },
            { id: 'restart', text: t('pauseRestart'), kind: 'ghost' },
            { id: 'home', text: t('backToTitle'), kind: 'ghost' },
        ];
        for (const def of defs) {
            const { node, g } = this.localRect(card.node, `Pause-${def.id}`, 0, ly, bw, bh);
            if (def.kind === 'primary') {
                this.skinChild(node, 'ar_button_hover', bw, bh, { insets: PRIMARY_INSETS });
                this.localLabel(node, 'BtnLabel', def.text, L ? 13 : 14, rgba(0xfff5e0), 0, 0, bw - 20, bh, { font: 'Gotfridus' });
            } else {
                this.skinChild(node, 'noct_secondary_normal', bw, bh, { insets: GHOST_INSETS });
                this.localLabel(node, 'BtnLabel', def.text, L ? 10.5 : 11.5, rgba(0xf0e3ca), 0, 0, bw - 24, bh, { bold: true });
            }
            const designCy = cy - ly;
            this.pauseCardButtons.push({ id: def.id, node, g, label: node.getChildByName('BtnLabel')!.getComponent(Label)!, x: cx - bw / 2, y: designCy - bh / 2, w: bw, h: bh, kind: def.kind });
            this.addHit(`pause:${def.id}`, cx, designCy, bw, bh, 'pause');
            ly -= bh + (L ? 8 : 9);
        }
        root.active = false;
        return root;
    }

    // ---- Result overlay
    private buildResult(W: number, H: number): Node {
        const root = createUINode(this.designRoot, 'Result', W, H);
        root.setPosition(0, 0, 0);
        const coverW = this.coverW();
        const coverH = this.coverH();
        const bg = this.rootRect(root, 'ResultBg', W / 2, H / 2, coverW, coverH).g;
        bg.fillColor = color(3, 6, 16, 200);
        bg.rect(-coverW / 2, -coverH / 2, coverW, coverH);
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
        this.skinChild(card.node, 'ar_panel_large', cw, ch, { insets: PANEL_INSETS });

        this.resultEyebrow = this.localLabel(card.node, 'ResultEyebrow', '', L ? 9 : 10, rgba(255, 220, 170, 220), 0, ch / 2 - (L ? 24 : 34), cw - 48, 16, { bold: true });
        this.resultTitle = this.localLabel(card.node, 'ResultTitle', '', L ? 27 : 34, rgba(0xffe6aa), 0, ch / 2 - (L ? 52 : 70), cw - 36, L ? 36 : 46, { font: 'Gotfridus', outline: rgba(30, 10, 6, 210), outlineWidth: 2 });
        this.resultSub = this.localLabel(card.node, 'ResultSub', '', L ? 11 : 12, rgba(0xd8cbb6), 0, ch / 2 - (L ? 82 : 110), cw - 44, L ? 28 : 40, { wrap: true });

        const statsH = L ? 60 : 84;
        const statsY = ch / 2 - (L ? 122 : 158) - statsH / 2;
        const statsW = cw - 36;
        const stats = this.localRect(card.node, 'ResultStats', 0, statsY, statsW, statsH);
        this.skinChild(stats.node, 'noct_inset', statsW, statsH, { insets: [12, 8, 12, 8], opacity: 235 });
        // 数值与标签作为一组在统计框内垂直居中（框内扣除上下金边后上下留白对称）
        const valueDy = L ? 6 : 8;
        const labelDy = -(L ? 9 : 16);
        for (let i = 0; i < 3; i++) {
            const sx = -statsW / 2 + (statsW / 3) * (i + 0.5);
            const value = this.localLabel(card.node, `StatValue${i}`, '0', L ? 20 : 27, rgba(0xffd27a), sx, statsY + valueDy, statsW / 3, L ? 24 : 30, { font: 'Gotfridus' });
            const label = this.localLabel(card.node, `StatLabel${i}`, '', L ? 7 : 8, rgba(0xc9b89a), sx, statsY + labelDy, statsW / 3, 12, { bold: true });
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
                this.skinChild(node, 'ar_button_hover', bw, bh, { insets: PRIMARY_INSETS });
                this.localLabel(node, 'BtnLabel', def.text, L ? 13 : 14, rgba(0xfff5e0), 0, 0, bw - 20, bh, { font: 'Gotfridus' });
            } else {
                this.skinChild(node, 'noct_secondary_normal', bw, bh, { insets: GHOST_INSETS });
                this.localLabel(node, 'BtnLabel', def.text, L ? 10.5 : 11.5, rgba(0xf0e3ca), 0, 0, bw - 24, bh, { bold: true });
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
            this.countdownLabel.fontSize = style === 'go' ? (this.landscape ? 58 : 68) : (this.landscape ? 96 : 124);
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

    /** 清空场上飘字（结算卡片出现时避免击败提示继续盖在卡片上）。 */
    clearCallouts(): void {
        for (const c of this.callouts) {
            c.node.removeFromParent();
            c.node.destroy();
        }
        this.callouts = [];
    }

    setResult(state: ResultState): void {
        this.clearCallouts();
        const g = this.resultCardG;
        g.clear();
        void this.resultCardW;
        void this.resultCardH;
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
        if (this.hudTimerG) this.hudTimerG.clear();
        void this.hudTimerW;
        void this.hudTimerH;
        if (this.hudTimerFill) {
            this.hudTimerFill.fillRange = this.hudTimerPct;
            this.hudTimerFill.color = rgba(this.hudTimerUrgent ? 0xff6a70 : 0xffd27a);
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
            const sp = this.swordHeartSprites[i];
            const full = i < hearts && i < maxHearts;
            if (sp) setSkinSpriteFrame(sp, full ? 'ar_orb_full' : 'ar_orb_empty');
            slot.setScale(full ? 1 : 0.84, full ? 1 : 0.84, 1);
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
        const barW = 114;
        const bx = -barW / 2;
        const by = -2;
        drawRoundedRect(g, bx, by, barW, 4, 2, rgba(255, 255, 255, 46), null);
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
            width: 360, height: fontSize * 1.35, fontFamily: 'Gotfridus', outline: rgba(10, 10, 24, 230), outlineWidth: 2.2,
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
            const CW = this.coverW();
            const CH = this.coverH();
            this.flashG.clear();
            this.flashG.fillColor = rgba(this.flashColor, Math.round(this.flashAlpha * 180));
            this.flashG.rect(-CW / 2, -CH / 2, CW, CH);
            this.flashG.fill();
            this.flashOpacity.opacity = Math.round(this.flashAlpha * 255);
            if (this.flashAlpha <= 0) this.flashNode.active = false;
        }
        if (this.damageAlpha > 0 && this.damageG) {
            this.damageAlpha = Math.max(0, this.damageAlpha - dt * 0.8);
            const CW = this.coverW();
            const CH = this.coverH();
            this.damageG.clear();
            this.damageG.fillColor = rgba(0xff2846, Math.round(this.damageAlpha * 150));
            this.damageG.rect(-CW / 2, -CH / 2, CW, CH);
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
