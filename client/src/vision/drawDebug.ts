import { PoseLandmarker } from '@mediapipe/tasks-vision';
import type { Aim, Hitbox, Landmark, Point } from './hitbox.ts';

const HEAD = '#e8371f';
const BODY = '#e08c1c';
const LIMB = '#5fb2e6';

function path(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath();
  points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
}

/** İskelet ve isabet bölgelerini video ile aynı piksel uzayında çizer. */
export function drawDebug(
  ctx: CanvasRenderingContext2D,
  people: Landmark[][],
  boxes: (Hitbox | null)[],
  aim: Aim | null,
): void {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  const unit = height / 360;

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = unit;
  for (const lm of people) {
    ctx.beginPath();
    for (const { start, end } of PoseLandmarker.POSE_CONNECTIONS) {
      const [a, b] = [lm[start]!, lm[end]!];
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
    }
    ctx.stroke();
  }

  boxes.forEach((box, person) => {
    if (!box) return;
    const hit = (zone: Aim['zone']) => aim?.person === person && aim.zone === zone;
    const outline = (color: string, filled: boolean) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = unit * 2;
      ctx.stroke();
      if (!filled) return;
      ctx.fillStyle = `${color}66`;
      ctx.fill();
    };
    const limbHit = hit('limb');
    for (const { a, b, r } of box.limbs) {
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      ctx.beginPath();
      ctx.arc(a.x, a.y, r, angle + Math.PI / 2, angle - Math.PI / 2);
      ctx.arc(b.x, b.y, r, angle - Math.PI / 2, angle + Math.PI / 2);
      ctx.closePath();
      outline(LIMB, limbHit);
    }
    if (box.body) {
      path(ctx, box.body);
      outline(BODY, hit('body'));
    }
    if (box.head) {
      const { center, rx, ry, angle } = box.head;
      ctx.beginPath();
      ctx.ellipse(center.x, center.y, rx, ry, angle, 0, Math.PI * 2);
      outline(HEAD, hit('head'));
    }
  });
}
