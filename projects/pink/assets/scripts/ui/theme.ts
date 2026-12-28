/**
 * UI 主题资源：itch.io 免费/商用授权素材（Ashen Relic 主面板与 HUD、Nocturne 次级面板/铭牌、Bevelwick 小面板、Gotfridus 字体）。
 * 资源位于 assets/resources/ui/art 与 assets/resources/ui/fonts，由 GameRoot 在启动前预加载。
 */
import { Color, Font, ImageAsset, Layers, Node, Sprite, SpriteFrame, UIOpacity, UITransform, resources } from 'cc';

export type Insets = readonly [number, number, number, number]; // left, top, right, bottom（设计像素）

export interface SkinSpriteOpts {
    x?: number;
    y?: number;
    /** 9 宫格边距（设计像素）；提供时使用 SLICED */
    insets?: Insets;
    /** 0..1 横向填充（提供时使用 FILLED，用于进度条） */
    fill?: number;
    color?: Color;
    opacity?: number;
    name?: string;
    /** 是否插到父节点最底层（默认 true） */
    back?: boolean;
    scale?: number;
}

class UiTheme {
    private readonly images = new Map<string, ImageAsset>();
    private readonly frames = new Map<string, SpriteFrame>();
    private font: Font | null = null;
    private loaded = false;

    get isLoaded(): boolean {
        return this.loaded;
    }

    setImage(key: string, img: ImageAsset): void {
        this.images.set(key, img);
    }

    setFont(font: Font | null): void {
        this.font = font;
    }

    markLoaded(): void {
        this.loaded = true;
    }

    displayFont(): Font | null {
        return this.font;
    }

    has(key: string): boolean {
        return this.images.has(key);
    }

    frame(key: string, insets?: Insets): SpriteFrame | null {
        const img = this.images.get(key);
        if (!img) return null;
        const id = insets ? `${key}|${insets.join(',')}` : key;
        let sf = this.frames.get(id);
        if (!sf) {
            sf = SpriteFrame.createWithImage(img);
            if (insets) {
                sf.insetLeft = insets[0];
                sf.insetTop = insets[1];
                sf.insetRight = insets[2];
                sf.insetBottom = insets[3];
            }
            this.frames.set(id, sf);
        }
        return sf;
    }
}

export const uiTheme = new UiTheme();

/** 启动时预加载全部 UI 主题图片与 Gotfridus 字体；失败不阻塞，会自动回退到原 Graphics 基础样式。 */
export const UI_ART_KEYS: readonly string[] = ["ar_action_blank", "ar_banner_dark", "ar_boss_fill", "ar_boss_frame", "ar_button_hover", "ar_button_normal", "ar_button_small_normal", "ar_divider", "ar_icon_crown", "ar_icon_shield", "ar_icon_skull", "ar_icon_sword", "ar_name_plate", "ar_orb_empty", "ar_orb_full", "ar_panel_large", "ar_panel_medium", "bw_panel", "noct_inset", "noct_progress_fill", "noct_progress_track", "noct_secondary_normal", "ui_pad_block", "ui_pad_strike"] as const;

/** 启动时预加载全部 UI 主题图片与 Gotfridus 字体；失败不阻塞，会自动回退到原 Graphics 基础样式。 */
export function preloadUiTheme(onDone: () => void): void {
    let pending = UI_ART_KEYS.length + 1;
    let failed = 0;
    const done = (): void => {
        pending -= 1;
        if (pending <= 0) {
            if (failed > 0) console.warn(`[ui-theme] ${failed} 个 UI 素材加载失败，部分元素使用回退样式`);
            uiTheme.markLoaded();
            onDone();
        }
    };
    for (const key of UI_ART_KEYS) {
        resources.load(`ui/art/${key}`, ImageAsset, (err, img) => {
            if (!err && img) uiTheme.setImage(key, img);
            else failed += 1;
            done();
        });
    }
    resources.load('ui/fonts/Gotfridus', Font, (err, font) => {
        if (!err && font) uiTheme.setFont(font);
        else failed += 1;
        done();
    });
}

/** 在 parent 下创建一张主题图片（SIMPLE / SLICED / FILLED）。缺图时返回 null。 */
export function makeSkinSprite(parent: Node, key: string, w: number, h: number, opts: SkinSpriteOpts = {}): Node | null {
    const sf = uiTheme.frame(key, opts.insets);
    if (!sf) return null;
    const node = new Node(opts.name ?? `Skin:${key}`);
    node.layer = Layers.Enum.UI_2D;
    const t = node.addComponent(UITransform);
    t.setContentSize(w, h);
    t.setAnchorPoint(0.5, 0.5);
    const sp = node.addComponent(Sprite);
    sp.sizeMode = Sprite.SizeMode.CUSTOM;
    sp.spriteFrame = sf;
    if (opts.fill !== undefined) {
        sp.type = Sprite.Type.FILLED;
        sp.fillType = Sprite.FillType.HORIZONTAL;
        sp.fillStart = 0;
        sp.fillRange = Math.max(0, Math.min(1, opts.fill));
    } else if (opts.insets) {
        sp.type = Sprite.Type.SLICED;
    } else {
        sp.type = Sprite.Type.SIMPLE;
    }
    // Sprite 赋值 SpriteFrame 时可能按纹理尺寸改节点大小，最后强制回目标尺寸
    t.setContentSize(w, h);
    if (opts.color) sp.color = opts.color;
    if (opts.opacity !== undefined) {
        const op = node.addComponent(UIOpacity);
        op.opacity = opts.opacity;
    }
    node.setPosition(opts.x ?? 0, opts.y ?? 0, 0);
    if (opts.scale !== undefined) node.setScale(opts.scale, opts.scale, 1);
    if (opts.back === false) parent.addChild(node);
    else {
        parent.addChild(node);
        node.setSiblingIndex(0);
    }
    return node;
}

/** 在已有 Sprite 节点上切换图片与填充（用于进度条、选中态按钮）。 */
export function setSkinSpriteFrame(sprite: Sprite, key: string, insets?: Insets): boolean {
    const sf = uiTheme.frame(key, insets);
    if (!sf) return false;
    sprite.spriteFrame = sf;
    sprite.type = insets ? Sprite.Type.SLICED : Sprite.Type.SIMPLE;
    return true;
}

