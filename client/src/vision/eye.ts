import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import { useSyncExternalStore } from 'react';
import { CameraFailure, openCamera, type CameraError } from './camera.ts';
import { loadPose } from './pose.ts';

/** Kamera ve iskelet modelinin ortak durumu. Lobide hazırlanır, maçta kullanılır. */
type EyeState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; stream: MediaStream; pose: PoseLandmarker }
  | { status: 'error'; error: CameraError | 'MODEL' };

export const EYE_ERROR_TEXT: Record<CameraError | 'MODEL', string> = {
  INSECURE: 'Tarayıcı kamerayı yalnızca https:// ile başlayan adreste açar. Oyunu https adresinden aç.',
  DENIED: 'Kamera izni kapalı. Tarayıcının site ayarlarından kameraya izin verip tekrar dene.',
  NOT_FOUND: 'Bu cihazda kamera bulunamadı.',
  BUSY: 'Kamerayı başka bir uygulama kullanıyor. Onu kapatıp tekrar dene.',
  FAILED: 'Kamera açılamadı. Sayfayı yenileyip tekrar dene.',
  MODEL: 'Hedef algılama yüklenemedi. İnternet bağlantını kontrol edip tekrar dene.',
};

let state: EyeState = { status: 'idle' };
let pending: Promise<boolean> | null = null;
/** stop() sonrası tamamlanan eski açılışları geçersiz kılar. */
let generation = 0;
const listeners = new Set<() => void>();

function set(next: EyeState): void {
  state = next;
  listeners.forEach((l) => l());
}

export function useEye(): EyeState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

const release = (stream: MediaStream) => stream.getTracks().forEach((t) => t.stop());

async function open(gen: number): Promise<boolean> {
  set({ status: 'loading' });
  const posing = loadPose();
  // Kamera önce hata verirse model hatası yakalanmamış kalmasın.
  posing.catch(() => {});

  let stream: MediaStream | null = null;
  try {
    stream = await openCamera();
    const pose = await posing;
    if (gen !== generation) {
      release(stream);
      return false;
    }
    const opened = stream;
    // Sistem kamerayı geri alabilir (telefon araması gibi); sahne yeniden açar.
    opened.getVideoTracks()[0]?.addEventListener('ended', () => {
      if (gen === generation) stopEye();
    });
    set({ status: 'ready', stream: opened, pose });
    return true;
  } catch (err) {
    if (stream) release(stream);
    if (gen !== generation) return false;
    if (!(err instanceof CameraFailure)) console.error(err);
    set({ status: 'error', error: err instanceof CameraFailure ? err.code : 'MODEL' });
    return false;
  }
}

/** Kamerayı ve modeli hazırlar; hazırsa hemen true döner. */
export function prepareEye(): Promise<boolean> {
  if (state.status === 'ready') return Promise.resolve(true);
  if (!pending) {
    const mine = open(generation).finally(() => {
      if (pending === mine) pending = null;
    });
    pending = mine;
  }
  return pending;
}

export function stopEye(): void {
  generation++;
  pending = null;
  if (state.status === 'ready') release(state.stream);
  if (state.status !== 'idle') set({ status: 'idle' });
}
