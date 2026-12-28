/** 极简 vitest 兼容层：仅覆盖纯逻辑测试使用的 describe / it / expect 断言。 */
const assert = require('node:assert/strict');

const results = [];
const stack = [];

function describe(name, fn) {
    stack.push(name);
    try { fn(); } finally { stack.pop(); }
}

function formatCase(name, values) {
    let i = 0;
    return String(name).replace(/%%|%[sdif]/g, (m) => {
        if (m === '%%') return '%';
        const v = values[i++];
        return String(v);
    });
}

function it(name, fn) {
    const fullName = [...stack, name].join(' > ');
    try {
        const ret = fn();
        if (ret && typeof ret.then === 'function') {
            // 纯逻辑测试均为同步；若出现异步则记录失败
            results.push({ name: fullName, ok: false, error: new Error('异步测试不受该极简运行器支持') });
        } else {
            results.push({ name: fullName, ok: true });
        }
    } catch (error) {
        results.push({ name: fullName, ok: false, error });
    }
}

function deepEqual(a, b) {
    if (Object.is(a, b)) return true;
    if (typeof a !== typeof b || a === null || b === null) return false;
    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
        return a.every((v, i) => deepEqual(v, b[i]));
    }
    if (typeof a === 'object') {
        const ka = Object.keys(a);
        const kb = Object.keys(b);
        if (ka.length !== kb.length) return false;
        return ka.every((k) => Object.prototype.hasOwnProperty.call(b, k) && deepEqual(a[k], b[k]));
    }
    return false;
}

function matchObject(actual, expected) {
    if (expected === null || typeof expected !== 'object') return deepEqual(actual, expected);
    if (actual === null || typeof actual !== 'object') return false;
    if (Array.isArray(expected)) {
        if (!Array.isArray(actual) || actual.length !== expected.length) return false;
        return expected.every((v, i) => matchObject(actual[i], v));
    }
    return Object.keys(expected).every((k) => matchObject(actual[k], expected[k]));
}

function makeMatchers(actual, negate, label) {
    const check = (cond, message) => {
        if (negate ? cond : !cond) throw new assert.AssertionError({ message: `${negate ? 'not ' : ''}${message}`, actual, expected: undefined });
    };
    const m = {
        toBe(expected) { check(Object.is(actual, expected), `expected ${label} to be ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); return m; },
        toEqual(expected) { check(deepEqual(actual, expected), `expected ${label} to equal ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); return m; },
        toBeCloseTo(expected, digits = 2) {
            const tolerance = Math.pow(10, -digits) / 2;
            check(typeof actual === 'number' && Math.abs(actual - expected) < tolerance, `expected ${label} (${actual}) close to ${expected} (±${tolerance})`);
            return m;
        },
        toBeGreaterThan(expected) { check(actual > expected, `expected ${label} (${actual}) > ${expected}`); return m; },
        toBeGreaterThanOrEqual(expected) { check(actual >= expected, `expected ${label} (${actual}) >= ${expected}`); return m; },
        toBeLessThan(expected) { check(actual < expected, `expected ${label} (${actual}) < ${expected}`); return m; },
        toBeLessThanOrEqual(expected) { check(actual <= expected, `expected ${label} (${actual}) <= ${expected}`); return m; },
        toBeNull() { check(actual === null, `expected ${label} to be null, got ${JSON.stringify(actual)}`); return m; },
        toBeUndefined() { check(actual === undefined, `expected ${label} to be undefined`); return m; },
        toBeDefined() { check(actual !== undefined, `expected ${label} to be defined`); return m; },
        toBeTruthy() { check(!!actual, `expected ${label} to be truthy`); return m; },
        toBeFalsy() { check(!actual, `expected ${label} to be falsy`); return m; },
        toBeTypeOf(t) { check(typeof actual === t, `expected typeof ${label} (${typeof actual}) to be ${t}`); return m; },
        toContain(item) {
            const ok = typeof actual === 'string' ? actual.includes(item) : Array.isArray(actual) ? actual.includes(item) : false;
            check(ok, `expected ${label} to contain ${JSON.stringify(item)}`);
            return m;
        },
        toHaveLength(len) { check(actual != null && actual.length === len, `expected ${label} length ${actual && actual.length} to be ${len}`); return m; },
        toMatchObject(expected) { check(matchObject(actual, expected), `expected ${label} to match object ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`); return m; },
        toMatch(re) { check(re.test(String(actual)), `expected ${label} to match ${re}`); return m; },
        toThrow() {
            let threw = false;
            try { actual(); } catch { threw = true; }
            check(threw, `expected ${label} to throw`);
            return m;
        },
    };
    return m;
}

function expect(actual, label = 'value') {
    const matchers = makeMatchers(actual, false, label);
    matchers.not = makeMatchers(actual, true, label);
    return matchers;
}

it.each = (cases) => (name, fn) => {
    for (const item of cases) {
        const values = Array.isArray(item) ? item : [item];
        it(formatCase(name, values), () => fn(...values));
    }
};
const testAlias = Object.assign(function (name, fn) { return it(name, fn); }, { each: it.each });

module.exports = { describe, it, expect, test: testAlias, results };
