import type { WeaponId } from '@lasertag/shared';
import { loadGun, type GunImages, type Layer } from './gunImages.ts';
import { aimFrame, aimHold, cycleMotion, reloadMotion, rest, smooth, type Motion } from './motion.ts';
import { RELOAD_CUES } from './reloadCues.ts';
import { RIGS, type Point, type Rig } from './rigs.ts';

const FRAME = { width: 1344, height: 756 };
/** Kesik kol ve dipçik kenarları, silah oynayınca görünmesin diye bu kadar uzatılır. */
const BLEED = 260;
const FLASH_S = 0.055;
/** Nişan görünüşünde nişangâhın düştüğü nokta ve bu noktanın altında ekrana sığan pay. */
const AIM = { x: 600, y: 330, below: 490 };
/** Nişana geçiş ve yan duruşa dönüş (saniye). */
const AIM_IN_S = 0.08;
const AIM_OUT_S = 0.24;
/** Ele alınca yapılan çevirme: bir açıdan ötekine geçiş ve açıda bekleme (saniye). */
const FLIP_S = 0.24;
const HOLD_S = 0.45;

function flashSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.translate(64, 64);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 60);
  glow.addColorStop(0, 'rgba(255,255,235,1)');
  glow.addColorStop(0.25, 'rgba(255,205,90,.85)');
  glow.addColorStop(0.6, 'rgba(255,90,38,.35)');
  glow.addColorStop(1, 'rgba(255,60,20,0)');
  ctx.fillStyle = glow;
  // Yıldız biçimli alev dilleri
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const r = i % 2 ? 20 : 44 + ((i * 7) % 5) * 4;
    ctx.lineTo(Math.cos((i / 20) * Math.PI * 2) * r, Math.sin((i / 20) * Math.PI * 2) * r);
  }
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/** Katmanı yerine çizer; karenin kenarına değiyorsa o kenarı dışarı uzatır. */
function drawLayer(ctx: CanvasRenderingContext2D, layer: Layer | undefined, bleed = BLEED): void {
  if (!layer) return;
  const { image, x, y } = layer;
  const { naturalWidth: w, naturalHeight: h } = image;
  ctx.drawImage(image, x, y);
  if (y + h >= FRAME.height - 1) ctx.drawImage(image, 0, h - 2, w, 1, x, y + h - 1, w, bleed);
  if (x + w >= FRAME.width - 1) ctx.drawImage(image, w - 2, 0, 1, h, x + w - 1, y, bleed, h);
  if (x <= 1) ctx.drawImage(image, 1, 0, 1, h, x + 1 - bleed, y, bleed, h);
}

function drawShell(ctx: CanvasRenderingContext2D, x: number, y: number, angle: number, size: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(size, size);
  const red = ctx.createLinearGradient(0, -13, 0, 13);
  red.addColorStop(0, '#7a2a2a');
  red.addColorStop(0.35, '#a54444');
  red.addColorStop(1, '#4a1515');
  ctx.fillStyle = red;
  ctx.fillRect(-44, -13, 66, 26);
  const brass = ctx.createLinearGradient(0, -14, 0, 14);
  brass.addColorStop(0, '#8a6a26');
  brass.addColorStop(0.35, '#f0cd74');
  brass.addColorStop(1, '#6a4c16');
  ctx.fillStyle = brass;
  ctx.fillRect(20, -14, 22, 28);
  ctx.restore();
}

interface Casing {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  size: number;
  shell: boolean;
}

/** Kameranın üstünde duran silah katmanı: kesilmiş kareleri birinci şahıs görünümünde oynatır. */
export class GunView {
  private readonly host: HTMLElement;
  private readonly canvas = document.createElement('canvas');
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly resizer: ResizeObserver;
  private readonly flash = flashSprite();
  private readonly images: Partial<Record<WeaponId, GunImages>> = {};
  private weapon: WeaponId;
  private width = 1;
  private height = 1;
  private pixelRatio = Math.min(devicePixelRatio, 2);
  private slow = { frames: 0, elapsed: 0 };

  private raf = 0;
  private last = performance.now();
  private time = 0;
  /** Geri tepme yayı: konum ve hız. */
  private kick = 0;
  private kickSpeed = 0;
  private side = 0;
  private boltBack = 0;
  private flashLeft = 0;
  private flashAngle = 0;
  private sinceShot = Infinity;
  private reload: { elapsed: number; duration: number } | null = null;
  /** Silah değişimi: eski silah iner, yenisi kalkar. */
  private swap: { next: WeaponId; elapsed: number; duration: number } | null = null;
  /** Ele alınca silahı çevirip bakma; ateş, şarjör ve dürbün keser. */
  private inspecting: number | null = null;
  /** Nişan alma: 0 yan duruş, 1 göz nişangâhta. Ateş düğmesi basılıyken ve atıştan hemen sonra sürer. */
  private aim = 0;
  private triggerHeld = false;
  private casings: Casing[] = [];
  private scoped = false;

  constructor(host: HTMLElement, weapon: WeaponId) {
    this.host = host;
    this.weapon = weapon;
    this.fetch(weapon);
    this.inspecting = 0;
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
    host.append(this.canvas);
    this.resizer = new ResizeObserver(() => {
      this.width = host.clientWidth;
      this.height = host.clientHeight;
      this.resize();
    });
    this.resizer.observe(host);
    this.raf = requestAnimationFrame(this.frame);
  }

  select(next: WeaponId, durationMs: number): void {
    this.fetch(next);
    this.reload = null;
    this.inspecting = null;
    this.swap = { next, elapsed: 0, duration: durationMs / 1000 };
  }

  inspect(): void {
    if (this.reload || this.swap || this.inspecting !== null) return;
    this.inspecting = 0;
  }

  /** Dürbünden bakarken silah çizilmez. */
  setScoped(scoped: boolean): void {
    this.scoped = scoped;
    if (scoped) this.inspecting = null;
  }

  /** Ateş düğmesi basılı tutuldukça silah nişanda kalır. */
  setTrigger(held: boolean): void {
    this.triggerHeld = held;
    if (held) this.inspecting = null;
  }

  fire(): void {
    const rig = RIGS[this.weapon];
    this.inspecting = null;
    this.sinceShot = 0;
    this.kickSpeed += 15 * rig.kick;
    this.side = (Math.random() - 0.5) * 2;
    this.boltBack = rig.cycle ? 0 : 1;
    this.flashLeft = FLASH_S;
    this.flashAngle = Math.random() * Math.PI * 2;
    // Pompalı ve sürgülü silahta kovan, kurma sırasında çıkar.
    if (!rig.cycle) this.eject();
  }

  startReload(durationMs: number): void {
    this.inspecting = null;
    this.reload = { elapsed: 0, duration: durationMs / 1000 };
  }

  cancelReload(): void {
    this.reload = null;
  }

  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.resizer.disconnect();
    this.canvas.remove();
  }

  private fetch(weapon: WeaponId): void {
    loadGun(weapon).then(
      (images) => (this.images[weapon] = images),
      // Görsel inmezse oyun silah görüntüsü olmadan sürer.
      console.error,
    );
  }

  private resize(): void {
    this.canvas.width = Math.round(this.width * this.pixelRatio);
    this.canvas.height = Math.round(this.height * this.pixelRatio);
  }

  /** Karenin ekrandaki ölçeği ve sol üst köşesi. */
  private place(rig: Rig): { scale: number; x: number; y: number } {
    const height = Math.min(this.height, this.width * 0.62) * rig.view.scale;
    const scale = height / FRAME.height;
    return {
      scale,
      x: this.width * rig.view.x - rig.muzzle[0] * scale,
      y: this.height - height * (1 - rig.view.drop),
    };
  }

  private eject(): void {
    const rig = RIGS[this.weapon];
    if (!rig.port || this.scoped) return;
    this.throwCasing(rig, rig.port, 1);
    if (!this.aiming()) return;
    const casing = this.casings.at(-1)!;
    casing.x = this.width / 2 + this.aimScale() * 70;
    casing.y = this.height / 2 + this.aimScale() * 130;
  }

  private aiming(): boolean {
    if (this.reload || this.swap) return false;
    return this.triggerHeld || this.sinceShot < aimHold(RIGS[this.weapon]);
  }

  private aimScale(): number {
    return this.height / 2 / AIM.below;
  }

  private throwCasing(rig: Rig, from: Point, direction: 1 | -1): void {
    const { scale, x, y } = this.place(rig);
    const unit = this.height;
    this.casings.push({
      x: x + from[0] * scale,
      y: y + from[1] * scale,
      vx: direction * (0.5 + Math.random() * 0.35) * unit,
      vy: -(0.75 + Math.random() * 0.35) * unit,
      angle: Math.random() * 6,
      spin: 12 + Math.random() * 10,
      size: scale * (rig.casing === 'shell' ? 0.95 : rig.cycle ? 0.8 : 0.5),
      shell: rig.casing === 'shell',
    });
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    // Uzun duraklamalarda (sekme gizlenince) yay patlamasın diye adım sınırlanır.
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.adaptResolution(now - this.last);
    this.last = now;
    this.time += dt;
    this.draw(dt);
  };

  /** Kare hızı düşük kalırsa silahın çözünürlüğünü kademeli azaltır. */
  private adaptResolution(frameMs: number): void {
    // Sekme gizliyken oluşan uzun aralar yavaşlık sayılmaz.
    if (this.pixelRatio <= 1 || frameMs > 250) return;
    this.slow.frames++;
    this.slow.elapsed += frameMs;
    if (this.slow.elapsed < 2_000) return;
    if (this.slow.elapsed / this.slow.frames > 30) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
      this.resize();
    }
    this.slow = { frames: 0, elapsed: 0 };
  }

  private draw(dt: number): void {
    // Sert geri tepme, taşmadan dönüş. Adım bölünür; yavaş karelerde yay kararlı kalır.
    for (let i = 0; i < 4; i++) {
      this.kickSpeed += (-620 * this.kick - 42 * this.kickSpeed) * (dt / 4);
      this.kick += this.kickSpeed * (dt / 4);
    }
    this.boltBack = Math.max(0, this.boltBack - dt / 0.09);
    const lowered = this.advanceSwap(dt);
    const rig = RIGS[this.weapon];
    const motion = this.advanceAction(rig, dt);

    const { ctx } = this;
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    const images = this.images[this.weapon];
    this.aim = this.aiming() ? Math.min(1, this.aim + dt / AIM_IN_S) : Math.max(0, this.aim - dt / AIM_OUT_S);
    // Nişandayken nişangâhtan yalnızca orta nokta kalır; çizgiler arpacığı örtmez.
    this.host.toggleAttribute('data-aiming', this.aim > 0.5 && !this.scoped);
    // Alev, silah nişana yerleşirken harcanmasın.
    if (!this.aiming() || this.aim > 0.6) this.flashLeft -= dt;
    if (!images || this.scoped) {
      this.casings = [];
      return;
    }
    if (this.inspecting === null || !this.drawInspect(rig, images, dt)) {
      const aim = smooth(0, 1, this.aim);
      if (aim < 0.65) this.drawTurning(aim, () => this.drawHeld(rig, images, motion, lowered));
      if (aim > 0.3) this.drawAim(rig, images, motion, aim);
    }
    this.drawCasings(dt);
  }

  /** Silahın ne kadar inik olduğunu döndürür (0: yerinde, 1: ekranın altında). */
  private advanceSwap(dt: number): number {
    if (!this.swap) return 0;
    this.swap.elapsed += dt;
    const p = this.swap.elapsed / this.swap.duration;
    if (p >= 0.4 && this.weapon !== this.swap.next) {
      this.weapon = this.swap.next;
      this.sinceShot = Infinity;
      this.boltBack = 0;
    }
    if (p < 1) return p < 0.4 ? smooth(0, 0.4, p) : 1 - smooth(0.4, 1, p);
    this.swap = null;
    if (!this.reload) this.inspecting = 0;
    return 0;
  }

  private advanceAction(rig: Rig, dt: number): Motion {
    if (this.reload) {
      const before = this.reload.elapsed / this.reload.duration;
      this.reload.elapsed += dt;
      const p = this.reload.elapsed / this.reload.duration;
      const { open } = RELOAD_CUES.break;
      if (rig.reload === 'break' && before < open && p >= open) {
        this.throwCasing(rig, rig.load, 1);
        this.throwCasing(rig, rig.load, 1);
      }
      if (p < 1) return reloadMotion(rig, p);
      this.reload = null;
    }
    const before = this.sinceShot;
    this.sinceShot += dt;
    if (rig.cycle && before < rig.cycle.back && this.sinceShot >= rig.cycle.back) this.eject();
    const motion = cycleMotion(rig, this.sinceShot);
    motion.bolt = Math.max(motion.bolt, this.boltBack);
    return motion;
  }

  /** Yan duran silah, namlusu nişangâha dönüyormuş gibi ortaya doğru daralır. */
  private drawTurning(aim: number, held: () => void): void {
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = 1 - smooth(0.35, 0.65, aim);
    ctx.translate(this.width / 2, 0);
    ctx.scale(1 - aim * 0.8, 1);
    ctx.translate(-this.width / 2, -aim * this.height * 0.04);
    held();
    ctx.restore();
  }

  /** Gez, göz, arpacık: silahın arkasından bakış. */
  private drawAim(rig: Rig, images: GunImages, motion: Motion, aim: number): void {
    const image = images.aim[aimFrame(rig, motion, images.aim.length)];
    if (!image) return;
    const { ctx } = this;
    const scale = this.aimScale();
    const settle = 1 - aim;
    ctx.save();
    ctx.globalAlpha = smooth(0.3, 0.6, aim);
    ctx.translate(this.width / 2, this.height / 2);
    ctx.scale(scale, scale);
    // Pompa veya sürgü çekilirken silah hafifçe iner ve yatar; tepmede kalkıp göze yaklaşır.
    const work = rig.cycle ? motion.bolt : 0;
    ctx.translate(settle * 130 + this.side * this.kick * 14, settle * 90 + work * 26 - this.kick * 110);
    ctx.rotate(settle * 0.25 + work * 0.05 + this.side * this.kick * 0.06);
    const near = 1 + this.kick * 0.3;
    ctx.scale(near, near);
    if (this.flashLeft > 0 && aim > 0.6) {
      const size = 300 * rig.flash;
      ctx.save();
      ctx.translate(0, 34);
      ctx.rotate(this.flashAngle);
      ctx.drawImage(this.flash, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.translate(-AIM.x, -AIM.y);
    const { naturalWidth: w, naturalHeight: h } = image;
    ctx.drawImage(image, 0, 0);
    // Alttan kesilen kollar, silah oynayınca boşluk bırakmasın.
    ctx.drawImage(image, 0, h - 2, w, 1, 0, h - 1, w, BLEED);
    ctx.restore();
  }

  private drawHeld(rig: Rig, images: GunImages, motion: Motion, lowered: number): void {
    const { ctx } = this;
    const { scale, x, y } = this.place(rig);
    const sway = Math.sin(this.time * 1.7) * 4;
    const bob = Math.sin(this.time * 2.3) * 3.5 + 3.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Silah, sağ elin çevresinde döner.
    const pivot: Point = [1000, 700];
    ctx.translate(
      pivot[0] + sway + motion.x + this.kick * 90,
      pivot[1] + bob + motion.y + this.kick * 34 + lowered * 620,
    );
    ctx.rotate(motion.angle + this.kick * 0.11 + this.side * this.kick * 0.03 - lowered * 0.5);
    // Geri tepmede silah kameraya yaklaşır.
    ctx.scale(1 + this.kick * 0.06, 1 + this.kick * 0.06);
    ctx.translate(-pivot[0], -pivot[1]);
    this.drawParts(rig, images, motion);
    if (this.flashLeft > 0) {
      const size = 330 * rig.flash;
      ctx.translate(rig.muzzle[0], rig.muzzle[1]);
      ctx.rotate(this.flashAngle);
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.flash, -size / 2, -size / 2, size, size);
    }
    ctx.restore();
  }

  private drawParts(rig: Rig, images: GunImages, m: Motion): void {
    const { ctx } = this;
    const at = (dx: number, dy: number, layer: Layer | undefined) => {
      ctx.save();
      ctx.translate(dx, dy);
      drawLayer(ctx, layer);
      ctx.restore();
    };
    const arm = () => {
      if (m.shell) drawShell(ctx, rig.grip[0] + m.arm.x + 34, rig.grip[1] + m.arm.y - 74, 0.25, 1);
      at(m.arm.x, m.arm.y, images.arm);
    };
    const barrel = () => {
      if (!rig.hinge) return at(rig.bolt.travel[0] * m.bolt, rig.bolt.travel[1] * m.bolt, images.bolt);
      ctx.save();
      ctx.translate(rig.hinge.at[0], rig.hinge.at[1]);
      ctx.rotate(rig.hinge.angle * m.open);
      ctx.translate(-rig.hinge.at[0], -rig.hinge.at[1]);
      drawLayer(ctx, images.bolt);
      ctx.restore();
    };

    if (m.gripping) at(m.arm.x, m.arm.y, images.back);
    if (images.mag) {
      const { image, x, y } = images.mag;
      const [cx, cy] = [x + image.naturalWidth / 2, y + image.naturalHeight / 2];
      ctx.save();
      ctx.translate(cx + m.mag.x, cy + m.mag.y);
      ctx.rotate(m.mag.angle);
      ctx.drawImage(image, x - cx, y - cy);
      ctx.restore();
    }
    if (m.armBehind) arm();
    if (rig.hinge) barrel();
    drawLayer(ctx, images.body);
    if (!rig.hinge) barrel();
    if (!m.armBehind) arm();
  }

  /** Bitince false döner. */
  private drawInspect(rig: Rig, images: GunImages, dt: number): boolean {
    this.inspecting! += dt;
    const t = this.inspecting!;
    const step = Math.floor(t / (FLIP_S + HOLD_S));
    if (step > rig.turns.length || (step === rig.turns.length && t - step * (FLIP_S + HOLD_S) >= FLIP_S)) {
      this.inspecting = null;
      return false;
    }
    const local = t - step * (FLIP_S + HOLD_S);
    const q = Math.min(1, local / FLIP_S);
    const view = rig.turns[q < 0.5 ? step - 1 : step];
    const other = rig.turns[q < 0.5 ? step : step - 1];
    const faces = (v: typeof view) => v === 'mirror' || v === 'turnFlipped';
    const flips = faces(view) !== faces(other);
    // Yön değişiyorsa silah kendi ekseninde döner gibi daralıp genişler.
    const turn = Math.sin(q * Math.PI);
    const squash = flips ? Math.max(0.06, Math.abs(Math.cos(q * Math.PI))) : 1 - turn * 0.22;
    const drift = Math.sin((local / (FLIP_S + HOLD_S)) * Math.PI);

    const { ctx } = this;
    const index = q < 0.5 ? step - 1 : step;
    ctx.save();
    const middle = this.width * (flips ? 0.5 : 0.72);
    ctx.translate(middle, turn * this.height * 0.05);
    ctx.scale(squash, 1);
    ctx.rotate((faces(view) ? -1 : 1) * (turn * 0.1 + drift * 0.03));
    ctx.translate(-middle, 0);
    if (view === undefined || view === 'mirror') {
      if (view) {
        ctx.translate(this.width, 0);
        ctx.scale(-1, 1);
      }
      this.drawHeld(rig, images, rest(rig), 0);
    } else {
      const layer = index === 0 ? images.turn1 : images.turn2;
      const height = Math.min(this.height, this.width * 0.62) * 0.96;
      const scale = height / FRAME.height;
      ctx.translate(
        view === 'turn' ? this.width * 1.03 - FRAME.width * scale : -this.width * 0.03,
        this.height - height * 0.95,
      );
      ctx.scale(scale, scale);
      drawLayer(ctx, layer, 60);
    }
    ctx.restore();
    return true;
  }

  private drawCasings(dt: number): void {
    const { ctx } = this;
    this.casings = this.casings.filter((c) => c.y < this.height + 40);
    for (const c of this.casings) {
      c.vy += 3.4 * this.height * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.angle += c.spin * dt;
      if (c.shell) {
        drawShell(ctx, c.x, c.y, c.angle, c.size);
        continue;
      }
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.scale(c.size, c.size);
      ctx.fillStyle = '#7d5a1c';
      ctx.fillRect(-32, -9, 64, 18);
      ctx.fillStyle = '#eec566';
      ctx.fillRect(-32, -6, 64, 7);
      ctx.restore();
    }
  }
}
