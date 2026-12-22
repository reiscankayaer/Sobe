interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  age: number;
}
interface Puff {
  x: number;
  y: number;
  vx: number;
  size: number;
  phase: number;
}

const FRAME_MS = 1000 / 40;

function smokeSprite(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d')!;
  // Üst üste binen yumuşak lekeler düzgün bir daire yerine duman öbeği gibi görünür.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const [x, y] = [64 + Math.cos(a) * 20, 64 + Math.sin(a) * 14];
    const g = ctx.createRadialGradient(x, y, 0, x, y, 42);
    g.addColorStop(0, 'rgba(190,160,130,.16)');
    g.addColorStop(1, 'rgba(120,100,85,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  return c;
}

/** Sahnenin önünde yükselen kıvılcımlar ve sürüklenen duman. Dönen fonksiyon durdurur. */
export function runParticles(canvas: HTMLCanvasElement, still: boolean): () => void {
  const ctx = canvas.getContext('2d')!;
  const smoke = smokeSprite();
  let [w, h] = [0, 0];
  const resize = () => {
    [w, h] = [canvas.clientWidth, canvas.clientHeight];
    [canvas.width, canvas.height] = [w, h];
  };
  resize();

  const spawn = (ember: Partial<Ember> = {}): Ember => ({
    x: w * (0.35 + Math.random() * 0.65),
    y: h * (0.75 + Math.random() * 0.3),
    vx: -14 + Math.random() * 20,
    vy: -(24 + Math.random() * 70),
    size: 0.6 + Math.random() * 1.6,
    life: 2.5 + Math.random() * 4,
    age: 0,
    ...ember,
  });
  const embers = Array.from({ length: 46 }, () => {
    const e = spawn({ y: h * Math.random() });
    return { ...e, age: Math.random() * e.life };
  });
  const puffs: Puff[] = Array.from({ length: 9 }, (_, i) => ({
    x: Math.random() * w,
    y: h * (0.8 + Math.random() * 0.25),
    vx: 6 + Math.random() * 12,
    size: h * (0.7 + Math.random() * 0.7),
    phase: i,
  }));

  const draw = (dt: number, time: number) => {
    ctx.clearRect(0, 0, w, h);
    for (const p of puffs) {
      p.x += p.vx * dt;
      if (p.x - p.size / 2 > w) p.x = -p.size / 2;
      ctx.globalAlpha = 0.55 + Math.sin(time * 0.4 + p.phase) * 0.25;
      ctx.drawImage(smoke, p.x - p.size / 2, p.y - p.size / 2, p.size, p.size * 0.7);
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    embers.forEach((e, i) => {
      e.age += dt;
      if (e.age > e.life) e = embers[i] = spawn();
      e.x += (e.vx + Math.sin(time * 1.6 + i) * 14) * dt;
      e.y += e.vy * dt;
      const k = e.age / e.life;
      ctx.globalAlpha = Math.min(1, k * 6) * (1 - k) * (0.7 + Math.random() * 0.3);
      ctx.strokeStyle = k < 0.5 ? '#ffc06a' : '#ff7a2a';
      ctx.lineWidth = e.size;
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x - e.vx * 0.05, e.y - e.vy * 0.07);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  };

  if (still) {
    draw(0, 0);
    return () => {};
  }

  let raf = 0;
  let last = performance.now();
  const step = (now: number) => {
    raf = requestAnimationFrame(step);
    if (now - last < FRAME_MS) return;
    draw(Math.min(0.1, (now - last) / 1000), now / 1000);
    last = now;
  };
  raf = requestAnimationFrame(step);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  return () => {
    cancelAnimationFrame(raf);
    observer.disconnect();
  };
}
