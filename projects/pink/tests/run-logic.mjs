#!/usr/bin/env node
/**
 * 纯逻辑测试运行器：使用本机 Cocos 引擎自带的 typescript 将 assets/scripts 下的
 * 规则模块与 tests/logic/*.test.ts 转译为 CommonJS，再用内置的极简 vitest 兼容层执行。
 * 运行：node tests/run-logic.mjs
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

function resolveTypeScript() {
    const candidates = [];
    if (process.env.PINK_TS_PATH) candidates.push(process.env.PINK_TS_PATH);
    if (process.env.COCOS_ENGINE_PATH) candidates.push(path.join(process.env.COCOS_ENGINE_PATH, 'node_modules', 'typescript'));
    const home = os.homedir();
    const cocosRoot = path.join(home, 'Library', 'Application Support', 'cocos-default');
    if (fs.existsSync(cocosRoot)) {
        for (const entry of fs.readdirSync(cocosRoot)) {
            if (/^cocos-/.test(entry)) {
                candidates.push(path.join(cocosRoot, entry, 'node_modules', 'typescript'));
                candidates.push(path.join(cocosRoot, entry, 'packages', 'engine', 'node_modules', 'typescript'));
            }
        }
    }
    candidates.push(path.join(projectRoot, 'node_modules', 'typescript'));
    for (const candidate of candidates) {
        if (candidate && fs.existsSync(path.join(candidate, 'lib', 'typescript.js'))) return candidate;
    }
    throw new Error('找不到 typescript 包；请设置 PINK_TS_PATH 或 COCOS_ENGINE_PATH');
}

const ts = require(resolveTypeScript());
const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pink-logic-'));
process.on('exit', () => { try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch { /* ignore */ } });

function transpile(srcFile, dstFile) {
    const source = fs.readFileSync(srcFile, 'utf8');
    const output = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true, experimentalDecorators: true },
        fileName: srcFile,
    }).outputText;
    fs.mkdirSync(path.dirname(dstFile), { recursive: true });
    fs.writeFileSync(dstFile, output);
}

// 编译纯逻辑模块
const sourceFiles = [
    ['assets/scripts/config.ts', 'assets/scripts/config.js'],
    ['assets/scripts/render/easing.ts', 'assets/scripts/render/easing.js'],
    ['assets/scripts/render/swordHitReact.ts', 'assets/scripts/render/swordHitReact.js'],
];
for (const name of ['types', 'rng', 'difficulty', 'best', 'timeline', 'engine', 'swordplay']) {
    sourceFiles.push([`assets/scripts/game/${name}.ts`, `assets/scripts/game/${name}.js`]);
}
for (const [srcRel, dstRel] of sourceFiles) {
    transpile(path.join(projectRoot, srcRel), path.join(tmpRoot, dstRel));
}
const logicDir = path.join(projectRoot, 'tests', 'logic');
for (const file of fs.readdirSync(logicDir).filter((f) => f.endsWith('.test.ts'))) {
    transpile(path.join(logicDir, file), path.join(tmpRoot, 'tests', 'logic', file.replace(/\.ts$/, '.js')));
}

const Module = require('node:module');
const shimPath = path.join(projectRoot, 'tests', 'vitest-shim.cjs');
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, ...rest) {
    if (request === 'vitest') return shimPath;
    return origResolve.call(this, request, parent, ...rest);
};

const shim = require(shimPath);
const testDirOut = path.join(tmpRoot, 'tests', 'logic');
for (const file of fs.readdirSync(testDirOut).filter((f) => f.endsWith('.test.js')).sort()) {
    require(path.join(testDirOut, file));
}

let passed = 0;
let failed = 0;
for (const r of shim.results) {
    if (r.ok) { passed += 1; continue; }
    failed += 1;
    console.error(`FAIL: ${r.name}`);
    console.error(`  ${r.error && r.error.message ? r.error.message : r.error}`);
}
console.log(`\n逻辑测试：${passed} passed, ${failed} failed, 共 ${shim.results.length} 项`);
if (failed > 0) process.exit(1);
