/**
 * 在 PinK 内置 Electron Node 中运行 Cocos CLI 的包装脚本。
 * Electron 以 ELECTRON_RUN_AS_NODE=1 运行时 process.defaultApp 为 true，Commander 会只剥离一个参数，
 * 导致 CLI 路径被当作子命令；这里在加载前修正 process.argv。
 */
const cliPath = process.argv[2];
if (!cliPath) {
    console.error('用法：cocos-cli.cjs <cocos-cli.js> [...args]');
    process.exit(1);
}
process.argv = [process.argv[0], ...process.argv.slice(3)];
require(cliPath);
