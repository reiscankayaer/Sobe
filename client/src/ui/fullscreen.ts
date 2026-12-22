import { useSyncExternalStore } from 'react';

const touch = matchMedia('(pointer: coarse)').matches;
const supported = 'requestFullscreen' in Element.prototype;
/** Ana ekrandan açılmış uygulama; tarayıcı çubuğu yoktur. */
const installed =
  matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhone tarayıcıda tam ekrana izin vermez; tek yol oyunu ana ekrana eklemektir. */
export const needsInstall = touch && !supported && !installed;

/** Android'de tam ekran ve yatay kilit. Dokunma olayı içinde çağrılmalıdır. */
export async function enterFullscreen(): Promise<void> {
  if (!touch) return;
  try {
    if (supported && !document.fullscreenElement && !installed) {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    }
    const orientation = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
    // Telefonun döndürme kilidi açık olsa bile ekranı yan çevirir.
    await orientation.lock?.('landscape');
  } catch {
    // Tam ekran bir iyileştirmedir; reddedilirse oyun normal pencerede sürer.
  }
}

/** Oyundayken tam ekrandan çıkılırsa (geri kaydırma, bildirim) sonraki dokunuşta geri döner. */
export function keepFullscreen(): () => void {
  const onClick = () => {
    if (!document.fullscreenElement) void enterFullscreen();
  };
  addEventListener('click', onClick);
  return () => removeEventListener('click', onClick);
}

/** Tam ekran düğmesi işe yarar mı: dokunmatik, tarayıcı içinde ve henüz tam ekran değil. */
export function useCanGoFull(): boolean {
  return useSyncExternalStore(
    (l) => {
      document.addEventListener('fullscreenchange', l);
      return () => document.removeEventListener('fullscreenchange', l);
    },
    () => touch && !installed && !document.fullscreenElement,
  );
}
