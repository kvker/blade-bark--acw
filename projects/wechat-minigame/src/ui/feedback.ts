/** 屏幕反馈：飘字、闪光与受击红晕（全部画在 Canvas HUD 上，不用 DOM/CSS 动画）。 */
import type { Callout, FlashState } from './draw';

export class Feedback {
  callouts: Callout[] = [];
  flashState: FlashState | null = null;
  damageAge: number | null = null;

  spawnCallout(kind: 'block' | 'counter' | 'hit' | 'perfect' | 'slash', text: string, x: number, y: number): void {
    this.callouts.push({ kind, text, x, y, age: 0, life: 1.2 });
    if (this.callouts.length > 4) this.callouts.splice(0, this.callouts.length - 4);
  }

  flash(kind: 'white' | 'cyan' | 'gold' | 'red'): void {
    this.flashState = { kind, age: 0, duration: kind === 'white' ? 0.22 : 0.3 };
  }

  damage(): void {
    this.damageAge = 0;
  }

  clear(): void {
    this.callouts = [];
    this.flashState = null;
    this.damageAge = null;
  }

  update(dt: number): void {
    for (const c of this.callouts) c.age += dt;
    this.callouts = this.callouts.filter((c) => c.age < c.life);
    if (this.flashState) {
      this.flashState.age += dt;
      if (this.flashState.age >= this.flashState.duration) this.flashState = null;
    }
    if (this.damageAge !== null) {
      this.damageAge += dt;
      if (this.damageAge >= 0.5) this.damageAge = null;
    }
  }
}
