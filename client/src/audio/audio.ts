import type { Rig } from '../weapon/rigs.ts';
import { cycleSound, reloadSound, SOUNDS } from './sounds.ts';

let ctx: AudioContext | null = null;
let master: AudioNode | null = null;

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
    gain.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
    master = gain;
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

/** Silahın atış sesi; pompalı ve sürgülü silahta kurma sesiyle birlikte. */
export function playShot(rig: Rig): void {
  play(rig.sound);
  if (rig.cycle && ctx?.state === 'running' && master) cycleSound(ctx, master, ctx.currentTime, rig.cycle);
}

export function playReload(rig: Rig, durationMs: number): void {
  if (ctx?.state === 'running' && master) reloadSound(ctx, master, ctx.currentTime, rig.reload, durationMs);
}
