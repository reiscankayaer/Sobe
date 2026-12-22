import { RELOAD_CUES } from '../weapon/reloadCues.ts';
import type { Rig } from '../weapon/rigs.ts';

// Her ses, verilen anda çalacak düğümleri kurar. Silah sesleri, gerçek kayıtlar inene kadar buradan çalar.
type Out = AudioNode;

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noise(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buf);
  }
  return buf;
}

/** Ani başlayıp üstel sönen ses zarfı. */
function envelope(ctx: BaseAudioContext, out: Out, t: number, peak: number, decay: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
  g.connect(out);
  return g;
}

interface Burst {
  peak: number;
  decay: number;
  type: BiquadFilterType;
  from: number;
  to?: number;
  q?: number;
}
function burst(ctx: BaseAudioContext, out: Out, t: number, b: Burst): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = b.type;
  filter.Q.value = b.q ?? 0.7;
  filter.frequency.setValueAtTime(b.from, t);
  if (b.to) filter.frequency.exponentialRampToValueAtTime(b.to, t + b.decay);
  src.connect(filter).connect(envelope(ctx, out, t, b.peak, b.decay));
  // Rastgele başlangıç, ardışık atışların birebir aynı duyulmasını önler.
  src.start(t, Math.random() * 0.4, b.decay + 0.05);
}

interface Tone {
  peak: number;
  decay: number;
  from: number;
  to?: number;
  type?: OscillatorType;
}
function tone(ctx: BaseAudioContext, out: Out, t: number, o: Tone): void {
  const osc = ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.from, t);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.decay);
  osc.connect(envelope(ctx, out, t, o.peak, o.decay));
  osc.start(t);
  osc.stop(t + o.decay + 0.02);
}

/** Metalik tık: kısa gürültü ve tiz tınlama. */
function clack(ctx: BaseAudioContext, out: Out, t: number, pitch: number, peak: number): void {
  burst(ctx, out, t, { peak, decay: 0.045, type: 'bandpass', from: pitch, q: 2.5 });
  tone(ctx, out, t, { peak: peak * 0.35, decay: 0.05, from: pitch * 0.8, to: pitch * 0.6, type: 'square' });
}

export const SOUNDS = {
  /** Çatlama + patlama gövdesi + göğüs vuruşu + dışarıda sönen kuyruk. */
  pistol(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 0.9, decay: 0.05, type: 'highpass', from: 2200 });
    burst(ctx, out, t, { peak: 1, decay: 0.2, type: 'lowpass', from: 5200, to: 320 });
    tone(ctx, out, t, { peak: 1, decay: 0.16, from: 170, to: 42 });
    burst(ctx, out, t + 0.03, { peak: 0.2, decay: 0.55, type: 'lowpass', from: 1300, to: 180 });
  },
  /** Seri atışta üst üste binmesin diye kısa ve kuru. */
  rifle(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 0.75, decay: 0.03, type: 'highpass', from: 3200 });
    burst(ctx, out, t, { peak: 0.95, decay: 0.12, type: 'lowpass', from: 6500, to: 500 });
    tone(ctx, out, t, { peak: 0.8, decay: 0.09, from: 210, to: 60 });
    burst(ctx, out, t + 0.02, { peak: 0.13, decay: 0.32, type: 'lowpass', from: 1600, to: 260 });
  },
  /** Hafif ve tiz; çok hızlı atıldığı için kuyruğu yok denecek kadar kısa. */
  smg(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 0.6, decay: 0.025, type: 'highpass', from: 3600 });
    burst(ctx, out, t, { peak: 0.75, decay: 0.085, type: 'lowpass', from: 5600, to: 700 });
    tone(ctx, out, t, { peak: 0.55, decay: 0.06, from: 260, to: 90 });
  },
  /** Geniş, tok patlama. */
  shotgun(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 1, decay: 0.09, type: 'highpass', from: 1400 });
    burst(ctx, out, t, { peak: 1, decay: 0.3, type: 'lowpass', from: 3800, to: 200 });
    tone(ctx, out, t, { peak: 1, decay: 0.24, from: 140, to: 34 });
    burst(ctx, out, t + 0.04, { peak: 0.28, decay: 0.8, type: 'lowpass', from: 1000, to: 140 });
  },
  /** Derin patlama ve uzun yankı. */
  sniper(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 1, decay: 0.07, type: 'highpass', from: 1700 });
    burst(ctx, out, t, { peak: 1, decay: 0.38, type: 'lowpass', from: 4200, to: 160 });
    tone(ctx, out, t, { peak: 1, decay: 0.32, from: 120, to: 30 });
    burst(ctx, out, t + 0.05, { peak: 0.32, decay: 1.3, type: 'lowpass', from: 900, to: 110 });
  },
  draw(ctx: BaseAudioContext, out: Out, t: number) {
    burst(ctx, out, t, { peak: 0.14, decay: 0.18, type: 'bandpass', from: 900, to: 1900, q: 0.8 });
    clack(ctx, out, t + 0.3, 1500, 0.35);
  },
  /** Yazarkasa: çekmece ve iki tiz çınlama. */
  buy(ctx: BaseAudioContext, out: Out, t: number) {
    clack(ctx, out, t, 1400, 0.4);
    tone(ctx, out, t + 0.07, { peak: 0.4, decay: 0.3, from: 2093, type: 'triangle' });
    tone(ctx, out, t + 0.15, { peak: 0.4, decay: 0.45, from: 2794, type: 'triangle' });
  },
  heal(ctx: BaseAudioContext, out: Out, t: number) {
    [520, 660, 880].forEach((from, i) => tone(ctx, out, t + i * 0.09, { peak: 0.3, decay: 0.22, from, type: 'sine' }));
  },
  empty(ctx: BaseAudioContext, out: Out, t: number) {
    clack(ctx, out, t, 2600, 0.35);
  },
  hit(ctx: BaseAudioContext, out: Out, t: number) {
    tone(ctx, out, t, { peak: 0.5, decay: 0.05, from: 1900, to: 1500, type: 'triangle' });
    tone(ctx, out, t + 0.045, { peak: 0.4, decay: 0.05, from: 2300, to: 1900, type: 'triangle' });
  },
  headshot(ctx: BaseAudioContext, out: Out, t: number) {
    tone(ctx, out, t, { peak: 0.55, decay: 0.07, from: 2600, to: 2300, type: 'triangle' });
    tone(ctx, out, t + 0.05, { peak: 0.5, decay: 0.28, from: 3520 });
    tone(ctx, out, t + 0.05, { peak: 0.2, decay: 0.2, from: 5280 });
  },
  kill(ctx: BaseAudioContext, out: Out, t: number) {
    [660, 880, 1320].forEach((f, i) =>
      tone(ctx, out, t + 0.1 + i * 0.075, { peak: 0.4, decay: 0.2, from: f, type: 'triangle' }),
    );
  },
  hurt(ctx: BaseAudioContext, out: Out, t: number) {
    tone(ctx, out, t, { peak: 0.9, decay: 0.22, from: 130, to: 45 });
    burst(ctx, out, t, { peak: 0.6, decay: 0.12, type: 'lowpass', from: 900, to: 200 });
  },
  tick(ctx: BaseAudioContext, out: Out, t: number) {
    tone(ctx, out, t, { peak: 0.45, decay: 0.12, from: 780, type: 'triangle' });
  },
  start(ctx: BaseAudioContext, out: Out, t: number) {
    tone(ctx, out, t, { peak: 0.5, decay: 0.6, from: 1170, type: 'triangle' });
    tone(ctx, out, t, { peak: 0.25, decay: 0.6, from: 1755, type: 'triangle' });
  },
} as const;

/** Sürgünün geri çekilip bırakılması. */
function rack(ctx: BaseAudioContext, out: Out, back: number, forward: number): void {
  clack(ctx, out, back, 2000, 0.45);
  burst(ctx, out, back, { peak: 0.14, decay: 0.1, type: 'bandpass', from: 2400, to: 1200, q: 1.2 });
  clack(ctx, out, forward, 1300, 0.6);
}
function seat(ctx: BaseAudioContext, out: Out, t: number, pitch: number): void {
  clack(ctx, out, t, pitch, 0.6);
  tone(ctx, out, t, { peak: 0.5, decay: 0.08, from: 160, to: 70 });
}

/** Doldurma sesi; anları animasyonla aynı tablodan okur. */
export function reloadSound(ctx: BaseAudioContext, out: Out, t: number, kind: Rig['reload'], durationMs: number): void {
  const at = (cue: number) => t + (cue * durationMs) / 1000;
  if (kind === 'mag') {
    const cue = RELOAD_CUES.mag;
    clack(ctx, out, at(cue.out), 1500, 0.4);
    burst(ctx, out, at(cue.out) + 0.03, { peak: 0.12, decay: 0.16, type: 'bandpass', from: 1800, to: 700, q: 1 });
    seat(ctx, out, at(cue.in), 1000);
    rack(ctx, out, at(cue.back), at(cue.forward));
  } else if (kind === 'shells') {
    const cue = RELOAD_CUES.shells;
    for (let i = 0; i < cue.count; i++) seat(ctx, out, at(((i + cue.push) / cue.count) * cue.until), 1500 + i * 60);
    rack(ctx, out, at(cue.back), at(cue.forward));
  } else {
    const cue = RELOAD_CUES.break;
    clack(ctx, out, at(cue.open), 1100, 0.5);
    seat(ctx, out, at(cue.in), 1500);
    seat(ctx, out, at(cue.close), 800);
  }
}

/** Atıştan sonra sürgünün veya pompanın çekilmesi. */
export function cycleSound(ctx: BaseAudioContext, out: Out, t: number, cycle: NonNullable<Rig['cycle']>): void {
  rack(ctx, out, t + cycle.open, t + cycle.close);
}
