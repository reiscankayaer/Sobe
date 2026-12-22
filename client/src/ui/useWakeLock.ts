import { useEffect } from 'react';

/** Oyun sırasında ekranın kendiliğinden kapanmasını önler (destekleyen tarayıcılarda). */
export function useWakeLock(): void {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const acquire = async () => {
      if (document.hidden || !navigator.wakeLock) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (active) lock = next;
        else void next.release();
      } catch {
        // Düşük pil modunda reddedilebilir; oyun yine de çalışır.
      }
    };
    void acquire();
    // Sayfa gizlenince kilit düşer, dönüşte yeniden alınır.
    document.addEventListener('visibilitychange', acquire);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  }, []);
}
