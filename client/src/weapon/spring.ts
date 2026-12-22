/** Ağırlığı olan bir değer: hedefe gecikmeyle gider, itilince sarsılır ve durulur. */
export class Spring {
  value = 0;
  private speed = 0;
  private readonly stiffness: number;
  private readonly damping: number;

  constructor(stiffness: number, damping: number) {
    this.stiffness = stiffness;
    this.damping = damping;
  }

  push(speed: number): void {
    this.speed += speed;
  }

  step(target: number, dt: number): number {
    // Adım bölünür; yavaş karelerde yay patlamaz.
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.speed += (this.stiffness * (target - this.value) - this.damping * this.speed) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
}
