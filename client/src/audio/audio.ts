import type { WeaponId } from '@lasertag/shared';
import { RIGS } from '../weapon/rigs.ts';
import { cycleParts, partSamples, reloadParts, shotSample } from './samples.ts';
import { cycleSound, reloadSound, SOUNDS } from './sounds.ts';

let ctx: AudioContext | null = null;
let master: AudioNode | null = null;
/** Silahların hattı: sıkıştırıcıdan geçmez, ilk patlama ezilmez. */
let guns: AudioNode | null = null;

/** Üst üste binen atışları tavanda tutar; tavana yakın kısım gerçek patlama gibi çatlar. */
function hardClip(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(2049);
  for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh((i / 1024 - 1) * 2) / Math.tanh(2);
  return curve;
}

/** Tarayıcılar sesi yalnızca kullanıcı dokunuşuyla açar; ilk dokunuşta ve kesintiden sonra çağrılır. */
function unlock(): void {
  if (!ctx) {
    // iPhone'da sessiz tuşu açıkken de oyun sesi duyulsun (Safari 16.4+).
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';

    ctx = new AudioContext({ latencyHint: 'interactive' });
    const gain = ctx.createGain();
    gain.gain.value = 0.55;
    // Üst üste binen atışlarda hoparlör çatlamasını önler.
    // Sıkıştırıcı sesi kısar; isabet ve hasar sesleri atışların altında kaybolmasın diye geri yükseltilir.
    const makeup = ctx.createGain();
    makeup.gain.value = 2.2;
    gain.connect(ctx.createDynamicsCompressor()).connect(makeup).connect(ctx.destination);
    master = gain;

    const drive = ctx.createGain();
    drive.gain.value = 1.35;
    const clip = ctx.createWaveShaper();
    clip.curve = hardClip();
    drive.connect(clip).connect(ctx.destination);
    guns = drive;
  }
  // iOS telefon araması sonrası standart dışı 'interrupted' durumuna da geçebilir.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
}

export function installAudioUnlock(): void {
  for (const type of ['pointerdown', 'touchend', 'click', 'keydown']) {
    document.addEventListener(type, unlock, { capture: true, passive: true });
  }
}

export function play(name: keyof typeof SOUNDS): void {
  // Ses kapalıyken planlanan sesler açılınca topluca çalmasın.
  if (ctx?.state === 'running' && master) SOUNDS[name](ctx, master, ctx.currentTime);
}

/** Silahın gerçek kaydı; henüz inmediyse sentez sesi. Pompalı ve sürgülüde kurma sesiyle birlikte. */
export function playShot(id: WeaponId): void {
  if (ctx?.state !== 'running' || !master || !guns) return;
  const rig = RIGS[id];
  if (!shotSample(ctx, guns, id)) play(rig.sound);
  if (rig.cycle && !partSamples(ctx, guns, id, cycleParts(rig))) cycleSound(ctx, master, ctx.currentTime, rig.cycle);
}

export function playReload(id: WeaponId, durationMs: number): void {
  if (ctx?.state !== 'running' || !master || !guns) return;
  const { reload } = RIGS[id];
  if (!partSamples(ctx, guns, id, reloadParts(reload, durationMs)))
    reloadSound(ctx, master, ctx.currentTime, reload, durationMs);
}
