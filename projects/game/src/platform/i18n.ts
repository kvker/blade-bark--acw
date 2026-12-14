export type Lang = 'zh' | 'en';

const zh = {
  loading: '点亮火把中…',
  logoZh: '刀盾狗',
  logoEn: 'BLADE & BARK',
  tagline: '暗夜拼刀 · 一刀即败',
  menuDesc: '血月之下，吸血鬼拔剑而来。看穿前摇，见招拆招。',
  rule1Main: '敌刺',
  rule1Sub: '举盾格挡',
  rule2Main: '敌劈',
  rule2Sub: '刺击抢攻',
  ruleNote: '按住右侧盾牌挡刺击 · 竖劈前摇时点按左侧匕首抢攻',
  roundRule: '一刀即败 · 撑满 30 秒获胜',
  start: '开始守夜',
  startHint: '点击开始，或按 Enter',
  controlsStrike: '刺击',
  controlsBlock: '盾挡',
  controlsStrikeAria: '刺击：点按出刀抢攻',
  controlsBlockAria: '盾挡：按住举盾',
  hudBlocks: '格挡',
  hudCounters: '抢攻',
  hudHint: '敌刺 → 举盾　·　敌劈 → 刺击',
  go: '开始！',
  calloutBlockMain: '格挡！',
  calloutBlockSub: 'BLOCK!',
  calloutCounterMain: '抢攻！',
  calloutCounterSub: 'COUNTER!',
  calloutStrikeMain: '刺击！',
  calloutStrikeSub: 'STRIKE!',
  defeatImpaled: '被刺击命中',
  defeatShieldBroken: '举盾挡不住竖劈',
  defeatSliced: '被竖劈劈中',
  resultVictoryTitle: '守夜成功',
  resultVictorySub: '你撑过了血月之夜',
  resultDefeatTitle: '守夜失败',
  resultBlocks: '格挡',
  resultCounters: '抢攻',
  resultSurvived: '坚持',
  resultSeconds: '秒',
  best: '个人最佳',
  newBest: '新纪录！',
  playAgain: '再来一局',
  backToTitle: '返回标题',
  pauseTitle: '暂停',
  pauseHint: '点击任意处继续守夜',
  difficultyLabel: '选择难度',
  diffEasy: '简单',
  diffEasySub: '×2 慢放',
  diffNormal: '普通',
  diffNormalSub: '标准',
  diffHard: '困难',
  diffHardSub: '×0.75 加速',
  diffHell: '地狱',
  diffHellSub: '×0.5 极速',
  roundLabel: '守夜倒计时',
} as const;

type Key = keyof typeof zh;

const en: Record<Key, string> = {
  loading: 'Lighting the torches…',
  logoZh: '刀盾狗',
  logoEn: 'BLADE & BARK',
  tagline: 'A DUEL UNDER THE BLOOD MOON',
  menuDesc: 'A vampire draws his blade beneath the blood moon. Read the wind-up. Answer in kind.',
  rule1Main: 'THRUST',
  rule1Sub: 'Hold Shield',
  rule2Main: 'CLEAVE',
  rule2Sub: 'Tap Dagger',
  ruleNote: 'Hold Shield to block a thrust. Tap Dagger during a cleave wind-up to counter.',
  roundRule: 'One hit ends it all — survive 30 seconds.',
  start: 'BEGIN THE VIGIL',
  startHint: 'Click to start, or press Enter',
  controlsStrike: 'STRIKE',
  controlsBlock: 'BLOCK',
  controlsStrikeAria: 'Strike: tap to counter a cleave',
  controlsBlockAria: 'Block: hold to raise the shield',
  hudBlocks: 'BLOCKS',
  hudCounters: 'COUNTERS',
  hudHint: 'THRUST → BLOCK　·　CLEAVE → STRIKE',
  go: 'GO!',
  calloutBlockMain: 'BLOCK!',
  calloutBlockSub: '格挡！',
  calloutCounterMain: 'COUNTER!',
  calloutCounterSub: '抢攻！',
  calloutStrikeMain: 'STRIKE!',
  calloutStrikeSub: '刺击！',
  defeatImpaled: 'Impaled by the thrust',
  defeatShieldBroken: 'Your shield shattered',
  defeatSliced: 'Cleaved in two',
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
  backToTitle: 'TITLE',
  pauseTitle: 'PAUSED',
  pauseHint: 'Tap anywhere to resume the vigil',
  difficultyLabel: 'DIFFICULTY',
  diffEasy: 'EASY',
  diffEasySub: '×2 SLOW',
  diffNormal: 'NORMAL',
  diffNormalSub: 'STANDARD',
  diffHard: 'HARD',
  diffHardSub: '×0.75 FAST',
  diffHell: 'HELL',
  diffHellSub: '×0.5 FRENZY',
  roundLabel: 'TIME LEFT',
};

const MAPS: Record<Lang, Record<Key, string>> = { zh, en };

let current: Lang = 'zh';

export function resolveLang(tag: string | null | undefined): Lang {
  const normalized = (tag ?? '').toLowerCase();
  return normalized.startsWith('zh') ? 'zh' : 'en';
}

export function setLang(lang: Lang): void {
  current = lang;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }
}

export function getLang(): Lang {
  return current;
}

export function t(key: Key): string {
  return MAPS[current][key];
}

/** 主语言用当前语言，副语言用另一种（飘字里的双语小标）。 */
export function tSub(key: Key): string {
  return MAPS[current === 'zh' ? 'en' : 'zh'][key];
}

export type { Key as I18nKey };
