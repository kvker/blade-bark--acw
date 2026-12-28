/** Cocos 原生 UI 基础组件辅助（Label / Graphics / 面板绘制）。 */
import { Color, Graphics, Label, Layers, Node, UITransform } from 'cc';
import { uiTheme } from './theme';

export function rgba(hex: number, alpha = 255): Color {
    return new Color((hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff, alpha);
}

export function color(r: number, g: number, b: number, a = 255): Color {
    return new Color(r, g, b, a);
}

export function createUINode(parent: Node, name: string, w = 0, h = 0): Node {
    const node = new Node(name);
    node.layer = Layers.Enum.UI_2D;
    const t = node.addComponent(UITransform);
    t.setContentSize(w, h);
    t.setAnchorPoint(0.5, 0.5);
    parent.addChild(node);
    return node;
}

export interface LabelOpts {
    width?: number;
    height?: number;
    align?: 'left' | 'center' | 'right';
    valign?: 'top' | 'center' | 'bottom';
    bold?: boolean;
    fontFamily?: string;
    wrap?: boolean;
    lineHeight?: number;
    outline?: Color;
    outlineWidth?: number;
    anchor?: [number, number];
}

export function createLabel(parent: Node, name: string, text: string, fontSize: number, col: Color, opts: LabelOpts = {}): Label {
    const w = opts.width ?? Math.max(20, text.length * fontSize * 0.62 + 8);
    const h = opts.height ?? Math.ceil(fontSize * 1.35);
    const node = createUINode(parent, name, w, h);
    if (opts.anchor) {
        const t = node.getComponent(UITransform)!;
        t.setAnchorPoint(opts.anchor[0], opts.anchor[1]);
    }
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = opts.lineHeight ?? Math.round(fontSize * 1.28);
    label.color = col;
    const displayFont = opts.fontFamily === 'Gotfridus' ? uiTheme.displayFont() : null;
    if (displayFont) {
        // 标题/按钮/数值使用 Gotfridus 哥特字体（itch.io 免费素材，OFL）
        label.useSystemFont = false;
        label.font = displayFont;
    } else {
        label.useSystemFont = true;
        label.fontFamily = opts.fontFamily === 'Gotfridus' ? 'Georgia' : (opts.fontFamily ?? 'Arial');
    }
    label.isBold = opts.bold === true;
    label.horizontalAlign =
        opts.align === 'left' ? Label.HorizontalAlign.LEFT : opts.align === 'right' ? Label.HorizontalAlign.RIGHT : Label.HorizontalAlign.CENTER;
    label.verticalAlign =
        opts.valign === 'top' ? Label.VerticalAlign.TOP : opts.valign === 'bottom' ? Label.VerticalAlign.BOTTOM : Label.VerticalAlign.CENTER;
    label.enableWrapText = opts.wrap === true;
    label.overflow = opts.wrap ? Label.Overflow.CLAMP : Label.Overflow.SHRINK;
    if (opts.outline) {
        label.enableOutline = true;
        label.outlineColor = opts.outline;
        label.outlineWidth = opts.outlineWidth ?? 1.5;
    }
    return label;
}

export function setLabelRect(label: Label, width: number, height: number): void {
    const t = label.node.getComponent(UITransform);
    if (t) t.setContentSize(width, height);
}

/** 在本地坐标（以节点中心为原点）绘制圆角面板。 */
export function drawRoundedRect(
    g: Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    fill?: Color | null,
    stroke?: Color | null,
    lineWidth = 1.5,
): void {
    if (fill) {
        g.fillColor = fill;
        g.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
        g.fill();
    }
    if (stroke) {
        g.strokeColor = stroke;
        g.lineWidth = lineWidth;
        g.roundRect(x, y, w, h, Math.min(radius, w / 2, h / 2));
        g.stroke();
    }
}

export function drawPill(g: Graphics, w: number, h: number, fill: Color, stroke?: Color, lineWidth = 1.5): void {
    drawRoundedRect(g, -w / 2, -h / 2, w, h, h / 2, fill, stroke ?? null, lineWidth);
}
