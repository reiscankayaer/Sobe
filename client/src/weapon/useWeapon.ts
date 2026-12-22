import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { DEFAULT_WEAPON, GAME, WEAPON_IDS, type WeaponId } from '@lasertag/shared';
import { play, playReload, playShot } from '../audio/audio.ts';
import { preloadSounds } from '../audio/samples.ts';
import type { GunView } from './gunView.ts';
import { Magazine } from './magazine.ts';
import { RIGS } from './rigs.ts';

export interface Weapon {
  gun: RefObject<GunView | null>;
  id: WeaponId;
  ammo: number;
  reloading: boolean;
  /** Mermi çıktıysa true. */
  fire: () => boolean;
  reload: () => void;
  /** Son mermi atıldıysa şarjörü kendiliğinden değiştirir. Atış sunucuya gittikten sonra çağrılır. */
  reloadIfEmpty: () => void;
  /** Eldeki silah yeniden seçilirse çevrilip gösterilir. */
  select: (id: WeaponId) => void;
  /** Yeniden doğunca bütün silahlar dolu başlar. */
  refill: () => void;
  /** Sunucu merminin bittiğini bildirdi (maça yeniden bağlanınca sayaçlar ayrışabilir). */
  drain: () => void;
}

interface Options {
  initial?: WeaponId;
  /** Şarjör değişimi ve silah seçimi başlayınca çağrılır (sunucuya bildirmek için). */
  onReload?: () => void;
  onSelect?: (id: WeaponId) => void;
}

/** Şarjör kurallarını silah animasyonu, ses ve titreşimle birleştirir. */
export function useWeapon(options: Options = {}): Weapon {
  const gun = useRef<GunView>(null);
  const [rack] = useState(() => ({
    held: options.initial ?? DEFAULT_WEAPON,
    mags: Object.fromEntries(WEAPON_IDS.map((id) => [id, new Magazine(id)])) as Record<WeaponId, Magazine>,
    timer: 0,
  }));
  const [view, setView] = useState({ id: rack.held, ammo: rack.mags[rack.held].ammo, reloading: false });
  const handlers = useRef(options);
  useEffect(() => {
    handlers.current = options;
  });

  useEffect(() => {
    preloadSounds([rack.held]);
    return () => clearTimeout(rack.timer);
  }, [rack]);

  const sync = useCallback(() => {
    const mag = rack.mags[rack.held];
    setView({ id: rack.held, ammo: mag.ammo, reloading: mag.reloading });
  }, [rack]);

  const reload = useCallback(() => {
    const mag = rack.mags[rack.held];
    if (!mag.startReload(performance.now())) return;
    const { reloadMs } = mag.spec;
    gun.current?.startReload(reloadMs);
    playReload(rack.held, reloadMs);
    handlers.current.onReload?.();
    sync();
    clearTimeout(rack.timer);
    rack.timer = window.setTimeout(() => {
      mag.settle(performance.now());
      sync();
    }, reloadMs + 5);
  }, [rack, sync]);

  const reloadIfEmpty = useCallback(() => {
    if (rack.mags[rack.held].ammo === 0) reload();
  }, [rack, reload]);

  const fire = useCallback(() => {
    const result = rack.mags[rack.held].pull(performance.now());
    if (result === 'empty') {
      play('empty');
      reload();
    }
    if (result !== 'fired') return false;
    gun.current?.fire(rack.mags[rack.held].ammo === 0);
    playShot(rack.held);
    navigator.vibrate?.(Math.round(12 + RIGS[rack.held].kick * 14));
    sync();
    return true;
  }, [rack, reload, sync]);

  const select = useCallback(
    (id: WeaponId) => {
      if (id === rack.held) {
        gun.current?.inspect();
        return;
      }
      const now = performance.now();
      clearTimeout(rack.timer);
      rack.mags[rack.held].holster(now);
      rack.held = id;
      rack.mags[id].draw(now);
      gun.current?.select(id, GAME.switchMs);
      play('draw');
      preloadSounds([id]);
      handlers.current.onSelect?.(id);
      sync();
      reloadIfEmpty();
    },
    [rack, reloadIfEmpty, sync],
  );

  const refill = useCallback(() => {
    clearTimeout(rack.timer);
    for (const mag of Object.values(rack.mags)) mag.refill();
    gun.current?.cancelReload();
    sync();
  }, [rack, sync]);

  const drain = useCallback(() => {
    const mag = rack.mags[rack.held];
    if (mag.reloading) return;
    mag.ammo = 0;
    reload();
  }, [rack, reload]);

  return { gun, ...view, fire, reload, reloadIfEmpty, select, refill, drain };
}
