import { GAME, WEAPONS, type WeaponId, type WeaponSpec } from '@lasertag/shared';

export type TriggerResult = 'fired' | 'empty' | 'blocked';

/** Bir silahın şarjör ve atış hızı kuralları. Zamanı dışarıdan alır, böylece test edilebilir. */
export class Magazine {
  readonly spec: WeaponSpec;
  ammo: number;
  private readyAt = -Infinity;
  private reloadEndsAt: number | null = null;

  constructor(weapon: WeaponId) {
    this.spec = WEAPONS[weapon];
    this.ammo = this.spec.magazineSize;
  }

  get reloading(): boolean {
    return this.reloadEndsAt !== null;
  }

  pull(now: number): TriggerResult {
    this.settle(now);
    if (this.reloading || now < this.readyAt) return 'blocked';
    if (this.ammo === 0) return 'empty';
    this.readyAt = now + this.spec.fireCooldownMs;
    this.ammo--;
    return 'fired';
  }

  /** Başlatabildiyse true. Dolu şarjör değiştirilmez. */
  startReload(now: number): boolean {
    this.settle(now);
    if (this.reloading || this.ammo === this.spec.magazineSize) return false;
    this.reloadEndsAt = now + this.spec.reloadMs;
    return true;
  }

  /** Silah ele alındı: kısa süre ateş edemez. */
  draw(now: number): void {
    this.readyAt = Math.max(this.readyAt, now + GAME.switchMs);
  }

  /** Silah bırakıldı: yarım kalan şarjör değişimi iptal olur. */
  holster(now: number): void {
    this.settle(now);
    this.reloadEndsAt = null;
  }

  refill(): void {
    this.reloadEndsAt = null;
    this.ammo = this.spec.magazineSize;
  }

  /** Süresi dolan şarjör değişimini tamamlar. */
  settle(now: number): void {
    if (this.reloadEndsAt === null || now < this.reloadEndsAt) return;
    this.refill();
  }
}
