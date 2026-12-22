import type { WeaponId } from '@lasertag/shared';
import type { SOUNDS } from '../audio/sounds.ts';

export type Point = readonly [x: number, y: number];

/** Atıştan sonra elle kurulan sürgünün veya pompanın anları (saniye). */
export interface Cycle {
  reach: number;
  open: number;
  back: number;
  close: number;
  home: number;
}

/** Bir silahın katmanlarını hareket ettiren ölçüler. Noktalar 1344×756'lık kareye göredir. */
export interface Rig {
  sound: keyof typeof SOUNDS;
  /** Ekran boyuna göre kare boyu, namlu ucunun yatay yeri ve karenin aşağı kayması. */
  view: { scale: number; x: number; drop: number };
  muzzle: Point;
  flash: number;
  kick: number;
  /** Kovanın çıktığı yer; kovan atmayan silahta yoktur. */
  port?: Point;
  casing: 'brass' | 'shell';
  /** Sol elin silahı tuttuğu yer. */
  grip: Point;
  reload: 'mag' | 'shells' | 'break';
  /** Elin şarjörü (veya fişek yuvasını) tuttuğu yer. */
  load: Point;
  /** Şarjörün çıkış yönü. */
  magDir?: Point;
  /** Sürgünün yolu; el `hand` noktasından çeker. El kavrama yerindeyse (pompa) `hand` yoktur. */
  bolt: { travel: Point; hand?: Point; behind?: boolean };
  /** Kırılan namlunun menteşesi ve açısı. */
  hinge?: { at: Point; angle: number };
  cycle?: Cycle;
  /** Son mermiden sonra sürgü geride kalır; doldurmanın sonunda kapanır. */
  holdOpen?: boolean;
  /** Sol kol gövdenin arkasında durur. */
  armBehind?: boolean;
  /** Ele alınca gösterilen açılar. `mirror`, ana karenin aynadaki halidir. */
  turns: readonly ('turn' | 'turnFlipped' | 'mirror')[];
}

const PUMP: Cycle = { reach: 0, open: 0.16, back: 0.3, close: 0.48, home: 0.52 };
const BOLT: Cycle = { reach: 0.14, open: 0.42, back: 0.6, close: 0.84, home: 1.08 };

export const RIGS: Record<WeaponId, Rig> = {
  pistol: {
    sound: 'pistol',
    view: { scale: 0.95, x: 0.55, drop: 0.04 },
    muzzle: [512, 285],
    flash: 1,
    kick: 1,
    port: [790, 470],
    casing: 'brass',
    grip: [800, 580],
    reload: 'mag',
    load: [850, 660],
    magDir: [-0.1, 1],
    bolt: { travel: [40, 38], hand: [860, 560] },
    holdOpen: true,
    armBehind: true,
    turns: ['mirror'],
  },
  double: {
    sound: 'shotgun',
    view: { scale: 0.86, x: 0.49, drop: 0.17 },
    muzzle: [262, 215],
    flash: 1.5,
    kick: 1.7,
    casing: 'shell',
    grip: [530, 420],
    reload: 'break',
    load: [690, 440],
    bolt: { travel: [0, 0] },
    hinge: { at: [628, 445], angle: -0.42 },
    turns: ['turnFlipped'],
  },
  smg: {
    sound: 'smg',
    view: { scale: 0.84, x: 0.53, drop: 0.13 },
    muzzle: [476, 195],
    flash: 0.8,
    kick: 0.45,
    port: [860, 250],
    casing: 'brass',
    grip: [600, 300],
    reload: 'mag',
    load: [805, 690],
    magDir: [-0.15, 1],
    bolt: { travel: [110, 32], hand: [730, 215] },
    turns: ['turn', 'turnFlipped'],
  },
  pump: {
    sound: 'shotgun',
    view: { scale: 0.86, x: 0.47, drop: 0.18 },
    muzzle: [255, 260],
    flash: 1.5,
    kick: 1.6,
    port: [690, 330],
    casing: 'shell',
    grip: [530, 390],
    reload: 'shells',
    load: [780, 455],
    bolt: { travel: [64, 13] },
    cycle: PUMP,
    turns: ['turn', 'turnFlipped'],
  },
  ak: {
    sound: 'rifle',
    view: { scale: 0.9, x: 0.56, drop: 0.04 },
    muzzle: [540, 348],
    flash: 1.1,
    kick: 0.7,
    port: [960, 370],
    casing: 'brass',
    grip: [730, 450],
    reload: 'mag',
    load: [810, 660],
    magDir: [-0.3, 1],
    bolt: { travel: [70, 14], hand: [900, 470], behind: true },
    turns: ['mirror'],
  },
  rifle: {
    sound: 'rifle',
    view: { scale: 0.9, x: 0.56, drop: 0.04 },
    muzzle: [577, 343],
    flash: 0.9,
    kick: 0.55,
    port: [930, 400],
    casing: 'brass',
    grip: [730, 500],
    reload: 'mag',
    load: [835, 690],
    magDir: [-0.3, 1],
    bolt: { travel: [70, 13], hand: [1045, 430] },
    holdOpen: true,
    turns: ['turn', 'mirror'],
  },
  dp12: {
    sound: 'shotgun',
    view: { scale: 0.8, x: 0.47, drop: 0.2 },
    muzzle: [230, 290],
    flash: 1.5,
    kick: 1.5,
    port: [860, 400],
    casing: 'shell',
    grip: [590, 520],
    reload: 'shells',
    load: [770, 500],
    bolt: { travel: [62, 14] },
    cycle: { reach: 0, open: 0.12, back: 0.24, close: 0.4, home: 0.44 },
    turns: ['turn', 'mirror'],
  },
  scar: {
    sound: 'rifle',
    view: { scale: 0.9, x: 0.56, drop: 0.04 },
    muzzle: [542, 350],
    flash: 1,
    kick: 0.7,
    port: [900, 380],
    casing: 'brass',
    grip: [720, 440],
    reload: 'mag',
    load: [840, 680],
    magDir: [-0.22, 1],
    bolt: { travel: [118, 22], hand: [765, 372] },
    holdOpen: true,
    turns: ['turn', 'mirror'],
  },
  sniper: {
    sound: 'sniper',
    view: { scale: 0.92, x: 0.54, drop: 0.1 },
    muzzle: [528, 283],
    flash: 1.4,
    kick: 1.7,
    port: [1020, 400],
    casing: 'brass',
    grip: [740, 460],
    reload: 'mag',
    load: [870, 580],
    magDir: [-0.1, 1],
    bolt: { travel: [58, 22], hand: [1090, 455] },
    cycle: BOLT,
    turns: ['turn', 'turnFlipped'],
  },
  heavy: {
    sound: 'sniper',
    view: { scale: 0.88, x: 0.42, drop: 0.24 },
    muzzle: [108, 185],
    flash: 1.8,
    kick: 2.1,
    port: [840, 370],
    casing: 'brass',
    grip: [490, 390],
    reload: 'mag',
    load: [650, 580],
    magDir: [-0.12, 1],
    bolt: { travel: [82, 20], hand: [795, 460] },
    cycle: { reach: 0.2, open: 0.55, back: 0.78, close: 1.08, home: 1.4 },
    turns: ['turnFlipped'],
  },
};
