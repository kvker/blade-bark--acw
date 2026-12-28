/** 用 Graphics 绘制的简易矢量图标（替代原 HTML 中的 SVG symbol）。 */
import { Color, Graphics } from 'cc';

export type IconKind = 'dagger' | 'shield' | 'sword' | 'moon' | 'heart' | 'arrow' | 'pause' | 'music';

export function drawIcon(g: Graphics, kind: IconKind, cx: number, cy: number, size: number, col: Color): void {
    const r = size / 2;
    g.fillColor = col;
    g.strokeColor = col;
    switch (kind) {
        case 'dagger': {
            // 刀身菱形 + 护手 + 柄
            g.moveTo(cx, cy + r);
            g.lineTo(cx + r * 0.32, cy + r * 0.12);
            g.lineTo(cx + r * 0.25, cy - r * 0.18);
            g.lineTo(cx - r * 0.25, cy - r * 0.18);
            g.lineTo(cx - r * 0.32, cy + r * 0.12);
            g.close();
            g.fill();
            g.fillRect(cx - r * 0.6, cy - r * 0.34, r * 1.2, r * 0.2);
            g.fillRect(cx - r * 0.13, cy - r * 0.78, r * 0.26, r * 0.46);
            g.circle(cx, cy - r * 0.86, r * 0.16);
            g.fill();
            break;
        }
        case 'shield': {
            g.moveTo(cx, cy + r);
            g.lineTo(cx + r * 0.85, cy + r * 0.68);
            g.lineTo(cx + r * 0.78, cy - r * 0.08);
            g.quadraticCurveTo(cx + r * 0.55, cy - r * 0.72, cx, cy - r);
            g.quadraticCurveTo(cx - r * 0.55, cy - r * 0.72, cx - r * 0.78, cy - r * 0.08);
            g.lineTo(cx - r * 0.85, cy + r * 0.68);
            g.close();
            g.lineWidth = Math.max(1.5, r * 0.14);
            g.stroke();
            g.circle(cx, cy - r * 0.05, r * 0.22);
            g.fill();
            break;
        }
        case 'sword': {
            g.moveTo(cx, cy + r);
            g.lineTo(cx + r * 0.22, cy + r * 0.7);
            g.lineTo(cx + r * 0.16, cy - r * 0.2);
            g.lineTo(cx - r * 0.16, cy - r * 0.2);
            g.lineTo(cx - r * 0.22, cy + r * 0.7);
            g.close();
            g.fill();
            g.fillRect(cx - r * 0.55, cy - r * 0.36, r * 1.1, r * 0.16);
            g.fillRect(cx - r * 0.11, cy - r * 0.9, r * 0.22, r * 0.56);
            break;
        }
        case 'moon': {
            g.circle(cx, cy, r * 0.82);
            g.fill();
            break;
        }
        case 'heart': {
            g.circle(cx - r * 0.38, cy + r * 0.18, r * 0.46);
            g.circle(cx + r * 0.38, cy + r * 0.18, r * 0.46);
            g.fill();
            g.moveTo(cx - r * 0.8, cy + r * 0.02);
            g.lineTo(cx + r * 0.8, cy + r * 0.02);
            g.lineTo(cx, cy - r * 0.85);
            g.close();
            g.fill();
            break;
        }
        case 'arrow': {
            g.lineWidth = Math.max(1.5, r * 0.24);
            g.moveTo(cx - r * 0.75, cy);
            g.lineTo(cx + r * 0.65, cy);
            g.stroke();
            g.moveTo(cx + r * 0.2, cy + r * 0.55);
            g.lineTo(cx + r * 0.8, cy);
            g.lineTo(cx + r * 0.2, cy - r * 0.55);
            g.lineWidth = Math.max(1.5, r * 0.24);
            g.stroke();
            break;
        }
        case 'pause': {
            g.fillRect(cx - r * 0.42, cy - r * 0.62, r * 0.32, r * 1.24);
            g.fillRect(cx + r * 0.1, cy - r * 0.62, r * 0.32, r * 1.24);
            break;
        }
        case 'music': {
            g.circle(cx - r * 0.35, cy - r * 0.45, r * 0.28);
            g.circle(cx + r * 0.35, cy - r * 0.2, r * 0.28);
            g.fill();
            g.lineWidth = Math.max(1.2, r * 0.14);
            g.moveTo(cx - r * 0.1, cy - r * 0.45);
            g.lineTo(cx - r * 0.1, cy + r * 0.6);
            g.lineTo(cx + r * 0.6, cy + r * 0.8);
            g.lineTo(cx + r * 0.6, cy - r * 0.2);
            g.stroke();
            break;
        }
    }
}
