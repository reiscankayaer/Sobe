import { RELOAD_CUES } from './reloadCues.ts';
import type { Point, Rig } from './rigs.ts';

/** Katmanların dinlenme halinden farkı (kare pikseli, radyan). */
export interface Motion {
  arm: { x: number; y: number };
  mag: { x: number; y: number; angle: number };
  /** Sürgü: 0 kapalı, 1 sonuna kadar çekili. */
  bolt: number;
  /** Kırılan namlu: 0 kapalı, 1 açık. */
  open: number;
  /** Elde fişek var. */
  shell: boolean;
  /** Sol el kavrama yerinde; değilse silahın arkasında kalan parmaklar çizilmez. */
  gripping: boolean;
  /** Sol kol gövdenin arkasından uzanır. */
  armBehind: boolean;
  /** Silahın bütün olarak kayması ve eğilmesi. */
  x: number;
  y: number;
  angle: number;
}

/** Ele alınan şeyin ekranın altına inmesine yeten yol. */
const AWAY = 480;

export const smooth = (from: number, to: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** `a`da yükselir, `b`de iner. */
const during = (a0: number, a1: number, b0: number, b1: number, x: number) => smooth(a0, a1, x) - smooth(b0, b1, x);

export function rest(rig: Rig): Motion {
  return {
    arm: { x: 0, y: 0 },
    mag: { x: 0, y: 0, angle: 0 },
    bolt: 0,
    open: 0,
    shell: false,
    gripping: true,
    armBehind: rig.armBehind ?? false,
    x: 0,
    y: 0,
    angle: 0,
  };
}

function reach(m: Motion, rig: Rig, to: Point, amount: number): void {
  if (amount > 0.02) m.gripping = false;
  m.arm.x += (to[0] - rig.grip[0]) * amount;
  m.arm.y += (to[1] - rig.grip[1]) * amount;
}
function pull(m: Motion, rig: Rig, amount: number): void {
  m.bolt = amount;
  m.arm.x += rig.bolt.travel[0] * amount;
  m.arm.y += rig.bolt.travel[1] * amount;
  m.x += amount * 10;
}

/** Şarjör düşer, el aşağıdan yenisini getirip takar ve sürgüyü çeker. */
function magazine(rig: Rig, p: number): Motion {
  const cue = RELOAD_CUES.mag;
  const m = rest(rig);
  const [dx, dy] = rig.magDir ?? [0, 1];
  const away = during(0.2, 0.36, 0.42, cue.in, p);
  const falling = Math.min(1, Math.max(0, (p - cue.out) / 0.24));
  // Eski şarjör serbest düşer; yenisi elle birlikte gelir.
  const drop = p < 0.4 ? falling * falling * AWAY * 1.2 : away * AWAY;
  m.mag = { x: dx * drop, y: dy * drop, angle: p < 0.4 ? falling * 0.7 : away * -0.25 };

  reach(m, rig, rig.load, during(0, cue.out - 0.02, cue.in + 0.04, 0.73, p));
  m.arm.x += dx * AWAY * away;
  m.arm.y += dy * AWAY * away;
  if (rig.bolt.hand) reach(m, rig, rig.bolt.hand, during(cue.in + 0.04, 0.74, 0.91, 1, p));
  pull(m, rig, during(cue.back - 0.04, cue.back, cue.forward - 0.02, cue.forward + 0.01, p));
  if (rig.bolt.behind) m.armBehind = p > cue.in + 0.06 && p < 0.95;
  if (rig.armBehind) m.armBehind = !(p > cue.in + 0.08 && p < 0.94);

  const seat = during(cue.in - 0.02, cue.in, cue.in, cue.in + 0.09, p);
  const tilt = during(0, cue.out, 0.68, 0.8, p);
  m.angle = tilt * 0.13 - during(0.7, 0.77, 0.9, 1, p) * 0.06;
  m.y = -tilt * 26 - seat * 20;
  return m;
}

/** Fişekler tek tek sürülür, ardından pompa çekilir. */
function shells(rig: Rig, p: number): Motion {
  const cue = RELOAD_CUES.shells;
  const m = rest(rig);
  const loading = during(0, 0.08, cue.until, cue.until + 0.09, p);
  reach(m, rig, rig.load, loading);
  if (p < cue.until) {
    const u = ((p / cue.until) * cue.count) % 1;
    const away = during(0, 0.32, 0.4, 0.74, u);
    m.arm.x -= away * 70;
    m.arm.y += away * AWAY;
    m.shell = u > 0.36 && u < cue.push + 0.04;
    const push = during(0.76, cue.push, 0.92, 1, u);
    m.arm.x += push * 16;
    m.arm.y -= push * 14;
    m.y -= push * 7;
  }
  pull(m, rig, during(cue.back - 0.05, cue.back, cue.forward - 0.05, cue.forward, p));
  m.angle += loading * 0.12;
  m.y -= loading * 30;
  return m;
}

/** Namlu kırılır, iki fişek birden konur, silek hareketiyle kapanır. */
function breakOpen(rig: Rig, p: number): Motion {
  const cue = RELOAD_CUES.break;
  const m = rest(rig);
  m.open = during(cue.open - 0.08, cue.open + 0.02, cue.close - 0.08, cue.close, p);
  const onBarrel = 1 - during(0.17, 0.24, 0.6, 0.72, p);
  if (rig.hinge) {
    // El, kundakla birlikte menteşenin çevresinde döner.
    const a = rig.hinge.angle * m.open;
    const [gx, gy] = [rig.grip[0] - rig.hinge.at[0], rig.grip[1] - rig.hinge.at[1]];
    m.arm.x += (gx * Math.cos(a) - gy * Math.sin(a) - gx) * onBarrel;
    m.arm.y += (gx * Math.sin(a) + gy * Math.cos(a) - gy) * onBarrel;
  }
  reach(m, rig, rig.load, 1 - onBarrel);
  const away = during(0.18, 0.32, 0.36, 0.5, p);
  m.arm.x -= away * 80;
  m.arm.y += away * AWAY;
  m.shell = p > 0.33 && p < cue.in + 0.02;
  const snap = during(cue.close - 0.02, cue.close, cue.close, cue.close + 0.1, p);
  m.angle = m.open * 0.1 + snap * 0.05;
  m.y = -m.open * 16 - snap * 16;
  return m;
}

const RELOADS = { mag: magazine, shells, break: breakOpen };

/** Doldurmanın `p` (0–1) anındaki duruş. `empty`: son mermi atıldı, sürgü geride bekliyor. */
export function reloadMotion(rig: Rig, p: number, empty = false): Motion {
  const m = RELOADS[rig.reload](rig, p);
  if (empty && rig.holdOpen && p < RELOAD_CUES.mag.forward - 0.02) m.bolt = 1;
  return m;
}

/** Mekanizmanın silahı sarstığı doldurma anları ve sertlikleri. */
export function reloadJolts(rig: Rig): readonly (readonly [at: number, force: number])[] {
  if (rig.reload === 'mag') {
    const { out, in: seat, back, forward } = RELOAD_CUES.mag;
    return [
      [out, -0.4],
      [seat, 1],
      [back, 0.35],
      [forward, -0.7],
    ];
  }
  if (rig.reload === 'shells') {
    const { count, until, push, back, forward } = RELOAD_CUES.shells;
    const pushes = Array.from({ length: count }, (_, i) => [((i + push) / count) * until, 0.4] as const);
    return [...pushes, [back, 0.6], [forward, -0.8]];
  }
  const { open, in: seat, close } = RELOAD_CUES.break;
  return [
    [open, 0.6],
    [seat, 0.4],
    [close, -1.2],
  ];
}

/** Kendi kuran silahın sürgüsü (saniye): gazla hızla geri gider, yayla kapanır. */
const BLOWBACK_S = { back: 0.022, home: 0.075 };
export const blowback = (t: number): number =>
  t < BLOWBACK_S.back ? smooth(0, BLOWBACK_S.back, t) : 1 - smooth(BLOWBACK_S.back, BLOWBACK_S.home, t);

/** Atıştan `t` saniye sonra elle kurulan silahın duruşu. */
export function cycleMotion(rig: Rig, t: number): Motion {
  const m = rest(rig);
  const { cycle, bolt } = rig;
  if (!cycle || t >= cycle.home) return m;
  if (bolt.hand) {
    const hand = during(cycle.reach, cycle.open - 0.04, cycle.close, cycle.home, t);
    reach(m, rig, bolt.hand, hand);
    m.angle += hand * 0.05;
  }
  pull(m, rig, during(cycle.open, cycle.back, cycle.back + 0.04, cycle.close, t));
  return m;
}

/** Nişandayken gösterilecek kare: `count` kareden sürgünün o anki yerine uyanı. */
export function aimFrame(rig: Rig, m: Motion, count: number): number {
  // Sürgü kolu önce kalkar (1), sonra çekilir (2).
  if (rig.cycle && rig.bolt.hand) return Math.min(count - 1, m.bolt > 0.5 ? 2 : m.gripping ? 0 : 1);
  return Math.round(m.bolt * (count - 1));
}

/** Son atıştan sonra silahın nişanda kaldığı süre (saniye); elle kurma nişanda biter. */
export const aimHold = (rig: Rig): number => Math.max(0.7, (rig.cycle?.home ?? 0) + 0.35);
