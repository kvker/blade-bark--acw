/** 暂停 / 继续 的纯函数：继续时短暂准备倒计时（三模式一致，1.5s 内显示 3 → 2 → 1，期间不推进对局、不计时）。 */
export const RESUME_COUNTDOWN_SEC = 1.5;

/** 剩余秒数 → 准备倒计时数字（3 / 2 / 1）；≤ 0 返回 0 表示倒计时结束。 */
export function resumeCountdownNumber(remaining: number): number {
  if (!Number.isFinite(remaining) || remaining <= 0) return 0;
  return Math.max(1, Math.min(3, Math.ceil(remaining / (RESUME_COUNTDOWN_SEC / 3) - 0.0001)));
}
