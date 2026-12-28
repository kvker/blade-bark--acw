#!/usr/bin/env node
/** 用 PinK 自带 Cocos CLI 构建 projects/pink 的 web-mobile 版本。 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function findCocosCli() {
    const home = os.homedir();
    const candidates = [];
    if (process.env.COCOS_CLI_PATH) candidates.push(process.env.COCOS_CLI_PATH);
    const cocosRoot = path.join(home, 'Library', 'Application Support', 'cocos-default');
    if (fs.existsSync(cocosRoot)) {
        for (const entry of fs.readdirSync(cocosRoot).sort().reverse()) {
            if (/^cocos-/.test(entry)) {
                candidates.push(path.join(cocosRoot, entry, 'dist', 'cli.js'));
            }
        }
    }
    for (const file of candidates) {
        if (fs.existsSync(file)) return file;
    }
    return null;
}

const cli = findCocosCli();
if (!cli) {
    console.error('未找到 Cocos CLI（~/Library/Application Support/cocos-default/cocos-*/dist/cli.js）；设置 COCOS_CLI_PATH 后重试。');
    process.exit(1);
}

const platform = process.argv[2] || 'web-mobile';
const args = ['--no-interactive', 'build', '--project', projectRoot, '--platform', platform];
const wrapper = path.join(projectRoot, 'scripts', 'cocos-cli.cjs');
const pinkBin = '/Applications/PinK.app/Contents/MacOS/PinK';
let result;
if (fs.existsSync(pinkBin)) {
    // Cocos CLI 的 gl 原生模块按 Electron Node 24 ABI 编译，优先用 PinK 内置 Node。
    result = spawnSync(pinkBin, [wrapper, cli, ...args], {
        cwd: projectRoot,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: 'inherit',
    });
} else {
    result = spawnSync(process.execPath, [wrapper, cli, ...args], { cwd: projectRoot, stdio: 'inherit' });
}
process.exit(result.status ?? 1);
