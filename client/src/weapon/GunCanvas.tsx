import { useEffect, useRef, type RefObject } from 'react';
import type { WeaponId } from '@lasertag/shared';
import { GunView } from './gunView.ts';

/** Silah katmanını React ağacına yerleştirir. */
export function GunCanvas({ view, weapon }: { view: RefObject<GunView | null>; weapon: WeaponId }) {
  const host = useRef<HTMLDivElement>(null);
  // Yalnızca ilk çizimde okunur; sonraki değişimler GunView.select ile animasyonlu yapılır.
  const initial = useRef(weapon);
  useEffect(() => {
    let gun: GunView;
    try {
      gun = new GunView(host.current!, initial.current);
    } catch (err) {
      // Çizim yüzeyi açılamazsa oyun silah görüntüsü olmadan sürer.
      console.error(err);
      return;
    }
    view.current = gun;
    return () => {
      view.current = null;
      gun.dispose();
    };
  }, [view]);
  return <div ref={host} aria-hidden className="pointer-events-none absolute inset-0" />;
}
