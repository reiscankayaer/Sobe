/** Kafa, gövde, kol veya bacak. */
export const HIT_ZONES = ['head', 'body', 'limb'] as const;
export type HitZone = (typeof HIT_ZONES)[number];

export type WeaponKind = 'pistol' | 'shotgun' | 'auto' | 'sniper';

export interface WeaponSpec {
  kind: WeaponKind;
  label: string;
  /** 0 ise herkeste baştan vardır. */
  price: number;
  magazineSize: number;
  /** Bir merminin vurduğu bölgeye göre hasarı; `limb` kol ve bacaktır. */
  damage: Record<HitZone, number>;
  /** İki atış arasındaki en kısa süre. */
  fireCooldownMs: number;
  reloadMs: number;
  /** Tetik basılı tutulunca seri ateş eder. */
  auto: boolean;
  /** Dürbün büyütmesi; 1 ise dürbün yoktur. */
  zoom: number;
}

/** Mağazada bu sırayla (ucuzdan pahalıya) görünür. */
export const WEAPONS = {
  pistol: {
    kind: 'pistol',
    label: 'Desert Eagle',
    price: 0,
    magazineSize: 12,
    damage: { head: 45, body: 20, limb: 12 },
    fireCooldownMs: 220,
    reloadMs: 1_800,
    auto: false,
    zoom: 1,
  },
  double: {
    kind: 'shotgun',
    label: 'Çifte',
    price: 700,
    magazineSize: 2,
    damage: { head: 90, body: 60, limb: 36 },
    fireCooldownMs: 350,
    reloadMs: 2_400,
    auto: false,
    zoom: 1,
  },
  smg: {
    kind: 'auto',
    label: 'Uzi',
    price: 800,
    magazineSize: 32,
    damage: { head: 24, body: 10, limb: 6 },
    fireCooldownMs: 80,
    reloadMs: 1_900,
    auto: true,
    zoom: 1,
  },
  pump: {
    kind: 'shotgun',
    label: 'Pompalı',
    price: 1_000,
    magazineSize: 6,
    damage: { head: 80, body: 45, limb: 27 },
    fireCooldownMs: 850,
    reloadMs: 2_800,
    auto: false,
    zoom: 1,
  },
  ak: {
    kind: 'auto',
    label: 'AK-47',
    price: 1_400,
    magazineSize: 30,
    damage: { head: 40, body: 15, limb: 9 },
    fireCooldownMs: 110,
    reloadMs: 2_400,
    auto: true,
    zoom: 1,
  },
  rifle: {
    kind: 'auto',
    label: 'M4',
    price: 1_500,
    magazineSize: 30,
    damage: { head: 34, body: 13, limb: 8 },
    fireCooldownMs: 90,
    reloadMs: 2_200,
    auto: true,
    zoom: 1,
  },
  dp12: {
    kind: 'shotgun',
    label: 'DP-12',
    price: 1_800,
    magazineSize: 14,
    damage: { head: 80, body: 45, limb: 27 },
    fireCooldownMs: 600,
    reloadMs: 3_200,
    auto: false,
    zoom: 1,
  },
  scar: {
    kind: 'auto',
    label: 'SCAR',
    price: 1_900,
    magazineSize: 20,
    damage: { head: 45, body: 18, limb: 11 },
    fireCooldownMs: 120,
    reloadMs: 2_300,
    auto: true,
    zoom: 1,
  },
  sniper: {
    kind: 'sniper',
    label: 'AWM',
    price: 2_400,
    magazineSize: 5,
    damage: { head: 100, body: 75, limb: 45 },
    fireCooldownMs: 1_300,
    reloadMs: 2_800,
    auto: false,
    zoom: 2.5,
  },
  heavy: {
    kind: 'sniper',
    label: 'AX-50',
    price: 4_000,
    magazineSize: 5,
    damage: { head: 100, body: 100, limb: 60 },
    fireCooldownMs: 1_700,
    reloadMs: 3_200,
    auto: false,
    zoom: 3,
  },
} as const satisfies Record<string, WeaponSpec>;

export type WeaponId = keyof typeof WEAPONS;
export const WEAPON_IDS = Object.keys(WEAPONS) as WeaponId[];
export const DEFAULT_WEAPON: WeaponId = 'pistol';

/** Mağazada satılan her şey. */
export type ShopItem = WeaponId | 'medkit';
/** Oyuncu iki silah taşır: tabanca ve bir ana silah. */
export const isMain = (id: WeaponId): boolean => WEAPONS[id].kind !== 'pistol';
