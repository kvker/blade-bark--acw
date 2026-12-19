import { defineConfig, type Plugin } from 'vitest/config';
import enLocale from './locales/en.json' with { type: 'json' };
import zhLocale from './locales/zh.json' with { type: 'json' };

// 构建目标平台：youtube（默认，Playables）/ facebook（Instant Games）/ crazygames / poki / y8 / gamemonetize / gamedistribution（GameDistribution）/ taptap（TapTap H5 小游戏）/ web（无平台 SDK 兜底）
type BuildPlatform = 'youtube' | 'facebook' | 'crazygames' | 'poki' | 'y8' | 'gamemonetize' | 'gamedistribution' | 'taptap' | 'web';
const VALID_PLATFORMS: BuildPlatform[] = ['youtube', 'facebook', 'crazygames', 'poki', 'y8', 'gamemonetize', 'gamedistribution', 'taptap', 'web'];
const env = (globalThis as unknown as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
const rawPlatform = env.GAME_PLATFORM ?? 'youtube';
if (!VALID_PLATFORMS.includes(rawPlatform as BuildPlatform)) {
  throw new Error(`不支持的 GAME_PLATFORM: ${rawPlatform}`);
}
const PLATFORM: BuildPlatform = rawPlatform as BuildPlatform;

// 文本语言配置：不同打包方式通过 GAME_LOCALE 选择 locales/<locale>.json，并输出为 dist/i18n.json
const rawLocale = env.GAME_LOCALE ?? 'en';
if (rawLocale !== 'en' && rawLocale !== 'zh') {
  throw new Error(`不支持的 GAME_LOCALE: ${rawLocale}`);
}
const LOCALE: 'en' | 'zh' = rawLocale;

// 平台 SDK 必须位于游戏模块之前；非目标平台不加载对方 SDK。
const SDK_SCRIPT: Record<BuildPlatform, string> = {
  youtube: '<script src="https://youtube.com/game_api/v1"></script>',
  facebook: '<script src="https://connect.facebook.net/en_US/fbinstant.8.0.js"></script>',
  crazygames: '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
  poki: '<script src="https://game-cdn.poki.com/scripts/v2/poki-sdk.js"></script>',
  y8: '<script src="https://cdn.y8.com/minimal-sdk/2-0/y8.min.js" async></script>',
  gamemonetize: '',
  gamedistribution: '',
  // TapTap H5 宿主会在页面加载阶段自动注入全局 tap 对象，无需（也不应）外链任何 SDK 脚本
  taptap: '<!-- taptap 构建：宿主自动注入 tap 全局对象，不加载外部平台 SDK -->',
  web: '<!-- web 构建：不加载平台 SDK -->',
};

function localeConfigPlugin(): Plugin {
  const json = JSON.stringify(LOCALE === 'zh' ? zhLocale : enLocale, null, 2);
  return {
    name: 'locale-config',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req as unknown as { url?: string }).url ?? '';
        if (url === '/i18n.json' || url.startsWith('/i18n.json?')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(json);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'i18n.json', source: json });
    },
  };
}

function platformSdkPlugin(): Plugin {
  return {
    name: 'platform-sdk-injection',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes('<!--PLATFORM_SDK-->')) {
          throw new Error('index.html 缺少 <!--PLATFORM_SDK--> 占位符');
        }
        const sdkHtml =
          PLATFORM === 'gamemonetize'
            ? `<script>window.SDK_OPTIONS={gameId:${JSON.stringify(env.GM_GAME_ID ?? '')},onEvent:function(a){window.dispatchEvent(new CustomEvent('gm-sdk-event',{detail:a}));}};</script>\n    <script src="https://api.gamemonetize.com/sdk.js" async></script>`
            : PLATFORM === 'gamedistribution'
              ? `<script>window.GD_OPTIONS={gameId:${JSON.stringify(env.GD_GAME_ID ?? '')},onEvent:function(a){window.dispatchEvent(new CustomEvent('gd-sdk-event',{detail:a}));}};</script>\n    <script src="https://html5.api.gamedistribution.com/main.min.js" id="gamedistribution-jssdk" async></script>`
              : SDK_SCRIPT[PLATFORM];
        return html.replace('<!--PLATFORM_SDK-->', sdkHtml);
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [platformSdkPlugin(), localeConfigPlugin()],
  define: {
    __PLATFORM__: JSON.stringify(PLATFORM),
    __FB_INTERSTITIAL_PLACEMENT_ID__: JSON.stringify(env.FB_INTERSTITIAL_PLACEMENT_ID ?? ''),
    __FB_REWARDED_PLACEMENT_ID__: JSON.stringify(env.FB_REWARDED_PLACEMENT_ID ?? ''),
    __Y8_APP_ID__: JSON.stringify(env.Y8_APP_ID ?? ''),
    __Y8_GAME_ID__: JSON.stringify(env.Y8_GAME_ID ?? ''),
    __GM_GAME_ID__: JSON.stringify(env.GM_GAME_ID ?? ''),
  },
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 900,
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
