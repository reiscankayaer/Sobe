/**
 * Destekleyen telefonlarda (Android) tam ekran ve yatay kilit. Dokunma olayı içinde çağrılmalıdır.
 * iPhone'da bu API yoktur; orada ana ekrana ekleme tam ekran sağlar.
 */
export async function enterFullscreen(): Promise<void> {
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen?.({
      navigationUI: 'hide',
    });
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    await orientation.lock?.('landscape');
  } catch {
    // Tam ekran bir iyileştirmedir; reddedilirse oyun normal pencerede sürer.
  }
}

export function leaveFullscreen(): void {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
}
