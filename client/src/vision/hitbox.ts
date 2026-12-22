import type { HitZone } from '@lasertag/shared';

export type Zone = HitZone;

export interface Point {
  x: number;
  y: number;
}
/** MediaPipe eklem noktası: x ve y görüntüye göre 0–1 aralığında. */
export interface Landmark extends Point {
  visibility?: number;
}
export interface Limb {
  a: Point;
  b: Point;
  r: number;
  /** Omuzla dirsek arası; gövde görünmezse kıyafet rengi buradan okunur. */
  sleeve: boolean;
  /** Kalçayla diz arası; pantolon rengi buradan okunur. */
  thigh: boolean;
}
export interface Hitbox {
  /** Dönebilen elips; `angle` kafanın yatıklığı (radyan). Yüz görünmüyorsa null. */
  head: { center: Point; rx: number; ry: number; angle: number } | null;
  /** Gövde dörtgeni: sol omuz, sağ omuz, sağ kalça, sol kalça tarafı. */
  body: Point[] | null;
  /** Kalça kadrajda olduğu hâlde görünmüyor: gövdenin altı bir duvarın arkasında olabilir. */
  covered: boolean;
  /** Görünen kol ve bacak parçaları: a ile b arasında r kalınlığında çubuklar. */
  limbs: Limb[];
  /** Görüntüdeki büyüklük (px). Üst üste binen kişilerde yakındakini seçmek için. */
  size: number;
}
export interface Aim {
  zone: Zone;
  /** Vurulan kişinin poses dizisindeki sırası. */
  person: number;
}

const MIN_VISIBILITY = 0.5;
/** Açıkta duran kalça 0,95'in üstünde çıkar; bunun altı örtülü sayılır. */
const HIP_VISIBILITY = 0.7;
/** Örtülü gövdenin, renkle doğrulanamadığında vurulabilen üst kısmı (omuzdan kalçaya oran). */
const CHEST = 0.3;
const SHOULDERS = [11, 12] as const;
const HIPS = [23, 24] as const;
/** Eklem çiftleri ve gövde boyuna göre yarı kalınlıkları. */
const UPPER_ARMS = [
  [11, 13],
  [12, 14],
] as const;
const THIGHS = [
  [23, 25],
  [24, 26],
] as const;
const LIMBS = [
  { joints: UPPER_ARMS, r: 0.11 },
  {
    joints: [
      [13, 15],
      [14, 16],
      [15, 19],
      [16, 20],
    ],
    r: 0.09,
  },
  { joints: THIGHS, r: 0.16 },
  {
    joints: [
      [25, 27],
      [26, 28],
      [27, 31],
      [28, 32],
    ],
    r: 0.11,
  },
] as const;

const mid = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const visible = (l: Landmark) => (l.visibility ?? 1) >= MIN_VISIBILITY;

/**
 * Bir kişinin 33 eklem noktasından piksel cinsinden isabet bölgelerini çıkarır.
 * `zoom`: modelin baktığı alan karenin ortasındaki 1/zoom kadarıdır.
 */
export function buildHitbox(landmarks: Landmark[], width: number, height: number, zoom = 1): Hitbox | null {
  if (landmarks.length < 25) return null;
  // Oranlar bozulmasın diye geometri 0–1 yerine piksel uzayında kurulur.
  const px = landmarks.map((l) => ({ x: l.x * width, y: l.y * height }));

  const shoulder = mid(px[SHOULDERS[0]]!, px[SHOULDERS[1]]!);
  const hip = mid(px[HIPS[0]]!, px[HIPS[1]]!);
  const torso = Math.hypot(hip.x - shoulder.x, hip.y - shoulder.y);
  if (torso < 1) return null;

  // u: omuzdan kalçaya, v: ona dik (genişlik yönü).
  const u = { x: (hip.x - shoulder.x) / torso, y: (hip.y - shoulder.y) / torso };
  const v = { x: -u.y, y: u.x };

  const halfWidth = (pair: readonly [number, number]) => {
    const [a, b] = [px[pair[0]]!, px[pair[1]]!];
    const span = Math.abs((a.x - b.x) * v.x + (a.y - b.y) * v.y);
    // Yan duran kişide omuzlar üst üste biner; gövde yine de bir kalınlığa sahiptir.
    return Math.max((span / 2) * 1.15, torso * 0.2);
  };

  // Kalça kadraj dışında kalabilir (yakın mesafe); model yerini tahmin eder, omuz yeterlidir.
  const hasBody = SHOULDERS.some((i) => visible(landmarks[i]!));
  let body: Point[] | null = null;
  if (hasBody) {
    const [ws, wh] = [halfWidth(SHOULDERS), halfWidth(HIPS)];
    const at = (c: Point, side: number): Point => ({ x: c.x + v.x * side, y: c.y + v.y * side });
    body = [at(shoulder, ws), at(shoulder, -ws), at(hip, -wh), at(hip, wh)];
  }

  const inView = ({ x, y }: Point) => Math.max(Math.abs(x - 0.5), Math.abs(y - 0.5)) < 0.5 / zoom;
  const covered = HIPS.some((i) => inView(landmarks[i]!) && (landmarks[i]!.visibility ?? 1) < HIP_VISIBILITY);

  // İki ucu da görünmeyen parça duvar veya kadraj dışındadır; modelin tahmini vurulamaz.
  const limbs = LIMBS.flatMap(({ joints, r }) =>
    joints
      .filter((pair) => pair.every((i) => landmarks[i] && visible(landmarks[i])))
      .map(([a, b]): Limb => ({
        a: px[a]!,
        b: px[b]!,
        r: r * torso,
        sleeve: joints === UPPER_ARMS,
        thigh: joints === THIGHS,
      })),
  );

  return { head: buildHead(landmarks, px, torso), body, covered, limbs, size: torso };
}

function buildHead(landmarks: Landmark[], px: Point[], torso: number): Hitbox['head'] {
  const face = px.slice(0, 11);
  if (!landmarks.slice(0, 11).some(visible)) return null;

  const eyes = mid(px[2]!, px[5]!);
  const mouth = mid(px[9]!, px[10]!);
  // Kulakların ortası, önden de profilden de kafatasının merkezine denk gelir.
  const ears = mid(px[7]!, px[8]!);
  // En uzak yüz noktası önden kulaktır, profilde burundur; ikisi de kafa yarıçapını verir.
  const reach = Math.max(...face.map((p) => Math.hypot(p.x - ears.x, p.y - ears.y)));
  const rx = Math.max(reach * 1.1, torso * 0.17);

  // Kafatası kulak hizasının üstüne daha çok uzanır; merkez biraz yukarı kayar.
  const len = Math.hypot(eyes.x - mouth.x, eyes.y - mouth.y);
  const up = len > 0.5 ? { x: (eyes.x - mouth.x) / len, y: (eyes.y - mouth.y) / len } : { x: 0, y: -1 };
  return {
    center: { x: ears.x + up.x * rx * 0.2, y: ears.y + up.y * rx * 0.2 },
    rx,
    ry: rx * 1.3,
    angle: Math.atan2(up.x, -up.y),
  };
}

export function zoneAt(box: Hitbox, p: Point): Zone | null {
  if (box.head) {
    const { center, rx, ry, angle } = box.head;
    const [dx, dy] = [p.x - center.x, p.y - center.y];
    const x = dx * Math.cos(angle) + dy * Math.sin(angle);
    const y = -dx * Math.sin(angle) + dy * Math.cos(angle);
    if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) return 'head';
  }
  // Gövdenin önündeki kol gövde sayılır.
  if (box.body && insideConvex(box.body, p)) return 'body';
  return box.limbs.some((limb) => distanceTo(limb, p) <= limb.r) ? 'limb' : null;
}

/** Gövdenin omuzlardan başlayan üst kısmı; yarı örtülü kişide kıyafet buradan okunur. */
export function chestOf([a, b, c, d]: Point[]): Point[] {
  const down = (from: Point, to: Point): Point => ({
    x: from.x + (to.x - from.x) * CHEST,
    y: from.y + (to.y - from.y) * CHEST,
  });
  return [a!, b!, down(b!, c!), down(a!, d!)];
}

/** Nokta gövdenin omuzlara yakın üst kısmında mı? */
export function onChest([a, b, c, d]: Point[], p: Point): boolean {
  const [top, hip] = [mid(a!, b!), mid(c!, d!)];
  const [ux, uy] = [hip.x - top.x, hip.y - top.y];
  return (p.x - top.x) * ux + (p.y - top.y) * uy <= CHEST * (ux * ux + uy * uy);
}

function distanceTo({ a, b }: Limb, p: Point): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1);
  const along = Math.min(1, Math.max(0, t));
  return Math.hypot(p.x - a.x - dx * along, p.y - a.y - dy * along);
}

function insideConvex(poly: Point[], p: Point): boolean {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const [a, b] = [poly[i]!, poly[(i + 1) % poly.length]!];
    const cross = (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
    if (cross === 0) continue;
    if (sign !== 0 && Math.sign(cross) !== sign) return false;
    sign = Math.sign(cross);
  }
  return true;
}

/** Nişan noktasındaki hedef. Üst üste binen kişilerden kameraya yakın (büyük) olan seçilir. */
export function findAim(boxes: (Hitbox | null)[], p: Point): Aim | null {
  let best: Aim | null = null;
  let bestSize = 0;
  boxes.forEach((box, person) => {
    if (!box || box.size <= bestSize) return;
    const zone = zoneAt(box, p);
    if (!zone) return;
    best = { zone, person };
    bestSize = box.size;
  });
  return best;
}
