import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'cn.wubantu.gamebladebark',
  appName: 'Blade & Bark',
  webDir: 'dist-ios',
  backgroundColor: '#050816',
  ios: {
    contentInset: 'never',
    scrollEnabled: false,
    zoomEnabled: false,
    backgroundColor: '#050816',
  },
};

export default config;
