// 构建期注入的常量（vite define）与微信小游戏全局对象声明。
declare const __WX_LOCALE__: string;
declare const __WX_APP_ID__: string;
declare const __WX_BANNER_AD_UNIT_ID__: string;
declare const __WX_INTERSTITIAL_AD_UNIT_ID__: string;
declare const __WX_REWARDED_AD_UNIT_ID__: string;

declare const wx: any;
declare const GameGlobal: any;

interface Window {
  __daodun?: any;
  wx?: any;
}
