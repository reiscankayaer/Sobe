import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_WEAPON, GAME, MEDKIT, WEAPONS, type ShopItem, type WeaponId } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { Announcement, useAnnouncement } from '../hud/Announcement.tsx';
import { useKillFeed } from '../hud/KillFeed.tsx';
import { Icon } from '../ui/Icon.tsx';
import { useWeapon } from '../weapon/useWeapon.ts';
import { CameraStage, type ShotResult, type Target } from './CameraStage.tsx';
import { Market } from './Market.tsx';

const TARGET_BACK_MS = 2_000;
const TEST_HIT = 30;
const CHIP =
  'pointer-events-auto flex min-h-11 touch-manipulation items-center gap-2 rounded bg-coal/80 px-3 font-semibold text-white';

/** Tek kişilik atış talimi: kadrajdaki kişi 100 canlı hedef olur. Sunucu kullanılmaz, market bedavadır. */
export function Practice({ onExit }: { onExit: () => void }) {
  const [hp, setHp] = useState<number>(GAME.maxHp);
  const [score, setScore] = useState(0);
  const [main, setMain] = useState<WeaponId | null>('rifle');
  const [medkits, setMedkits] = useState<number>(MEDKIT.max);
  const [shopping, setShopping] = useState(false);
  const closeMarket = useCallback(() => setShopping(false), []);
  const weapon = useWeapon({ initial: 'rifle' });
  const { kills, addKill } = useKillFeed();
  const { message, announce } = useAnnouncement();
  const owned = main ? [main, DEFAULT_WEAPON] : [DEFAULT_WEAPON];
  // Hızlı atışlarda React çizimini beklemeden güncel canı bilmek için.
  const life = useRef<number>(GAME.maxHp);
  const timer = useRef(0);

  useEffect(() => () => clearTimeout(timer.current), []);

  function onShot(target: Target | null): ShotResult {
    if (!target || life.current === 0) return { hit: false };
    life.current = Math.max(0, life.current - WEAPONS[weapon.id].damage[target.zone]);
    if (life.current === 0) {
      const headshot = target.zone === 'head';
      play('kill');
      setScore((n) => n + 1);
      addKill({ killer: 'Sen', victim: 'Hedef', headshot });
      announce('Rakip katledildi', headshot ? 'Kafadan' : undefined);
      timer.current = window.setTimeout(() => (life.current = GAME.maxHp), TARGET_BACK_MS);
    }
    return { hit: true };
  }

  function take(item: ShopItem, has: boolean) {
    if (item === 'medkit') setMedkits(has ? MEDKIT.max : 0);
    else {
      setMain(has ? item : null);
      weapon.select(has ? item : DEFAULT_WEAPON);
    }
    return Promise.resolve(true);
  }

  return (
    <>
      <CameraStage
        weapon={weapon}
        owned={owned}
        hp={hp}
        medkits={medkits}
        onHeal={() => {
          play('heal');
          setHp(MEDKIT.healTo);
          setMedkits((n) => n - 1);
        }}
        scores={[{ id: 'me', name: 'Sen', kills: score, me: true }]}
        kills={kills}
        status={
          <div className="flex gap-2">
            <button type="button" className={CHIP} onClick={() => setShopping(true)}>
              <Icon name="cart" className="size-6 text-brass" />
              Market
            </button>
            <button
              type="button"
              className={CHIP}
              onClick={() => setHp((v) => (v <= TEST_HIT ? GAME.maxHp : v - TEST_HIT))}
            >
              Vurulmayı dene
            </button>
          </div>
        }
        maxPeople={1}
        onShot={onShot}
        onExit={onExit}
      >
        <Announcement message={message} />
      </CameraStage>
      {shopping && (
        <Market
          money={null}
          owned={owned}
          medkits={medkits}
          online
          onBuy={(item) => take(item, true)}
          onSell={(item) => take(item, false)}
          onClose={closeMarket}
        />
      )}
    </>
  );
}
