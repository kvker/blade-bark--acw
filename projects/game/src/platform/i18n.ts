/**
 * 游戏运行时界面文案：面向海外用户，仅提供英文单语。
 *
 * 维护说明：动态 UI 文案（菜单、HUD、飘字、结算、暂停、按钮 aria-label）统一从这里取；
 * 但 index.html 的 <title>、meta description、静态 aria-label 与 data-i18n 节点的兜底文本
 * 属于页面固有部分，不在运行时由本文件覆盖——修改这些文案时需要与下方 TEXT 同步。
 */
const TEXT = {
  loading: 'Lighting the torches…',
  canvasAria: 'Blade & Bark 3D arena',
  logoMain: 'BLADE & BARK',
  logoSeal: 'VIGIL',
  tagline: 'A DUEL UNDER THE BLOOD MOON',
  menuDesc: 'A vampire draws his blade beneath the blood moon. Read the wind-up. Answer in kind.',
  rule1Main: 'THRUST',
  rule1Sub: 'Hold Shield',
  rule2Main: 'CLEAVE',
  rule2Sub: 'Tap Dagger',
  ruleNote: 'Hold Shield to block a thrust. Tap Dagger during a cleave wind-up to counter.',
  roundRule: 'One hit ends it all — survive the round.',
  difficultyLabel: 'DIFFICULTY',
  diffEasy: 'EASY',
  diffEasySub: '×2 SLOW',
  diffNormal: 'NORMAL',
  diffNormalSub: 'STANDARD',
  diffHard: 'HARD',
  diffHardSub: '×0.75 FAST',
  diffHell: 'HELL',
  diffHellSub: '×0.5 FRENZY',
  durationLabel: 'ROUND TIME',
  time30: '30s',
  time30Sub: '0:30',
  time60: '60s',
  time60Sub: '1:00',
  time120: '120s',
  time120Sub: '2:00',
  time300: '300s',
  time300Sub: '5:00',
  start: 'BEGIN THE VIGIL',
  controlsStrike: 'STRIKE',
  controlsBlock: 'BLOCK',
  controlsStrikeAria: 'Strike: tap to counter a cleave',
  controlsBlockAria: 'Block: hold to raise the shield',
  hudBlocks: 'BLOCKS',
  hudCounters: 'COUNTERS',
  hudHint: 'THRUST → BLOCK  ·  CLEAVE → STRIKE',
  go: 'GO!',
  calloutBlock: 'BLOCK!',
  calloutCounter: 'COUNTER!',
  calloutImpaled: 'IMPALED!',
  calloutShieldBroken: 'GUARD BROKEN!',
  calloutSliced: 'CLEAVED!',
  defeatImpaled: 'Impaled by the thrust.',
  defeatShieldBroken: 'Your shield shattered.',
  defeatSliced: 'Cleaved in two.',
  resultVictoryEyebrow: 'THE BLOOD MOON FADES',
  resultDefeatEyebrow: 'THE NIGHT CLAIMS YOU',
  resultVictoryTitle: 'VIGIL KEPT',
  resultVictorySub: 'You outlasted the blood moon.',
  resultDefeatTitle: 'DEFEATED',
  resultBlocks: 'BLOCKS',
  resultCounters: 'COUNTERS',
  resultSurvived: 'SURVIVED',
  resultSeconds: 's',
  best: 'PERSONAL BEST',
  newBest: 'NEW BEST!',
  playAgain: 'PLAY AGAIN',
  backToTitle: 'MAIN MENU',
  pauseTitle: 'PAUSED',
  pauseHint: 'Tap anywhere to resume the vigil',
} as const;

export type I18nKey = keyof typeof TEXT;

export function t(key: I18nKey): string {
  return TEXT[key];
}
