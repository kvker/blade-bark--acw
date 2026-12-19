/** 场景中敌我站位与场地尺寸（世界单位）。 */
export const LAYOUT = {
  playerZ: 1.9,
  enemyZ: -2.05,
  arenaRadius: 2.5,
  /** 双方交手的中点，用于刀光与提示文字定位。 */
  clashZ: -0.08,
} as const;
