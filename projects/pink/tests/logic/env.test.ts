import { describe, expect, it } from 'vitest';
import { isWebDomEnv, parseQueryUint } from '../../assets/scripts/platform/env';

describe('网页 DOM 环境判定（isWebDomEnv）', () => {
    it('真浏览器且 window/document 事件监听可用时启用 DOM 逻辑', () => {
        expect(isWebDomEnv({
            isBrowser: true,
            hasWindow: true,
            hasDocument: true,
            hasWindowAddEventListener: true,
            hasDocumentAddEventListener: true,
        })).toBe(true);
    });

    it('OpenPaaS/SUD sp 运行时（cc.sys.isBrowser=false，但 window/document 存在）跳过 DOM 逻辑', () => {
        expect(isWebDomEnv({
            isBrowser: false,
            hasWindow: true,
            hasDocument: true,
            hasWindowAddEventListener: true,
            hasDocumentAddEventListener: true,
        })).toBe(false);
    });

    it('缺少事件监听或 window/document 时不启用 DOM 逻辑', () => {
        const base = { isBrowser: true, hasWindow: true, hasDocument: true, hasWindowAddEventListener: true, hasDocumentAddEventListener: true };
        expect(isWebDomEnv({ ...base, hasWindow: false })).toBe(false);
        expect(isWebDomEnv({ ...base, hasDocument: false })).toBe(false);
        expect(isWebDomEnv({ ...base, hasWindowAddEventListener: false })).toBe(false);
        expect(isWebDomEnv({ ...base, hasDocumentAddEventListener: false })).toBe(false);
    });
});

describe('URL query 解析（parseQueryUint，不依赖 URLSearchParams）', () => {
    it('解析 ?seed=：支持开头、中间、末尾与多个参数', () => {
        expect(parseQueryUint('?seed=123', 'seed')).toBe(123);
        expect(parseQueryUint('?foo=1&seed=456789&bar=2', 'seed')).toBe(456789);
        expect(parseQueryUint('?seed=0', 'seed')).toBe(0);
        expect(parseQueryUint('?xseed=1&seed=7', 'seed')).toBe(7);
        expect(parseQueryUint('seed=42', 'seed')).toBe(42);
    });

    it('非法/缺失返回 null，且不会误匹配其它参数', () => {
        expect(parseQueryUint('', 'seed')).toBe(null);
        expect(parseQueryUint('?foo=1', 'seed')).toBe(null);
        expect(parseQueryUint('?xseed=1', 'seed')).toBe(null);
        expect(parseQueryUint('?seed=abc', 'seed')).toBe(null);
        expect(parseQueryUint('?seed=12x', 'seed')).toBe(null);
        expect(parseQueryUint('?seed=-1', 'seed')).toBe(null);
    });

    it('即使全局没有 URLSearchParams（sp 运行时）也能正常解析', () => {
        const g = globalThis as unknown as { URLSearchParams?: unknown };
        const saved = g.URLSearchParams;
        try {
            g.URLSearchParams = undefined;
            expect(parseQueryUint('?seed=20261229', 'seed')).toBe(20261229);
        } finally {
            g.URLSearchParams = saved;
        }
    });
});
