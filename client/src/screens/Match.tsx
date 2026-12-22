import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_WEAPON, ECONOMY, GAME, TEAM_LABEL, TEAMS, type RoomState, type ShopItem } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { Announcement, useAnnouncement } from '../hud/Announcement.tsx';
import { ExtendVote } from '../hud/ExtendVote.tsx';
import { useKillFeed } from '../hud/KillFeed.tsx';
import { MarketButton } from '../hud/MarketButton.tsx';
import { actions, onKill } from '../net/game.ts';
import { Button } from '../ui/Button.tsx';
import { formatMoney } from '../ui/money.ts';
import { useRemaining } from '../ui/useRemaining.ts';
import { recognize } from '../vision/recognize.ts';
import { useWeapon } from '../weapon/useWeapon.ts';
import { CameraStage, type ShotResult, type Target } from './CameraStage.tsx';
import { Market } from './Market.tsx';

interface Props {
  room: RoomState;
  playerId: string;
  online: boolean;
}

/** Duvarın arkasına giren oyuncu, kıyafeti görünmese de bu süre boyunca hatırlanır. */
const REMEMBER_MS = 5_000;
/** Açıktaki kişi üst üste bu kadar okumada tanınmazsa yabancıdır. */
const DOUBTS = 4;

const formatClock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Hazırlık (yerleşme ve market) ile maçın kendisi. */
export function Match({ room, playerId, online }: Props) {
  const remaining = useRemaining(room.phaseEndsAt);
  const me = room.players.find((p) => p.id === playerId);
  const preparing = room.phase === 'prep';
  const respawnAt = me?.respawnAt ?? null;
  const respawnIn = useRemaining(respawnAt);
  const weapon = useWeapon({
    initial: me?.weapon,
    onReload: () => void actions.reload(),
    onSelect: (id) => void actions.setWeapon(id),
  });
  const { kills, addKill } = useKillFeed();
  const { message, announce } = useAnnouncement();
  const [killedBy, setKilledBy] = useState('');
  const [shopping, setShopping] = useState(false);
  const respawning = room.phase === 'playing' && respawnAt !== null;
  const closeMarket = useCallback(() => setShopping(false), []);

  // Maç ortasında yeniden bağlanan oyuncuya başlangıç duyurusu yapılmaz.
  const wasPreparing = useRef(preparing);
  useEffect(() => {
    if (wasPreparing.current && !preparing) {
      play('start');
      announce('Başla');
      setShopping(false);
    }
    wasPreparing.current = preparing;
  }, [preparing, announce]);
  useEffect(() => {
    if (preparing && remaining > 0 && remaining <= 5) play('tick');
  }, [preparing, remaining]);

  useEffect(
    () =>
      onKill((kill) => {
        addKill(kill);
        if (kill.killerId === playerId) {
          play('kill');
          announce(
            'Rakip katledildi',
            `${kill.victim}${kill.headshot ? ', kafadan' : ''}  +${formatMoney(ECONOMY.kill)}`,
          );
        }
        if (kill.victimId === playerId) setKilledBy(kill.killer);
      }),
    [addKill, announce, playerId],
  );

  // Beklerken alışveriş yapılır; oyuncu doğunca market kendiliğinden kapanır.
  useEffect(() => {
    if (!preparing) setShopping(respawning);
  }, [preparing, respawning]);

  const { refill } = weapon;
  useEffect(() => {
    if (respawnAt === null) refill();
  }, [respawnAt, refill]);

  const lastSeen = useRef({ id: '', at: -Infinity, doubts: 0 });
  const others = room.players.filter((p) => p.id !== playerId);

  /**
   * Hedef, maçtan önce okunan kıyafet renkleriyle bulunur; tanınmayan kişi oyunda değildir.
   * Duvardan yalnızca kafası çıkanın kıyafeti okunamaz: az önce tanınan oyuncu olduğu varsayılır.
   */
  function identify(target: Target) {
    const found = recognize(target.readOutfit(), others);
    const now = performance.now();
    if (found) lastSeen.current = { id: found.id, at: now, doubts: 0 };
    else if (target.partial && now - lastSeen.current.at < REMEMBER_MS)
      return others.find((p) => p.id === lastSeen.current.id) ?? null;
    // Açıkta duran bir yabancı görüldü; sonradan duvardan çıkan kafa onun olabilir. Rakip siper alırken
    // de birkaç okuma şaşar, bu yüzden tek okumayla unutulmaz.
    else if (!target.partial && ++lastSeen.current.doubts >= DOUBTS) lastSeen.current.at = -Infinity;
    return found;
  }

  function onShot(target: Target | null): ShotResult {
    const seen = target && identify(target);
    const friend = room.mode === 'teams' && seen?.team === me?.team;
    const hit = Boolean(seen && !friend && seen.respawnAt === null && seen.connected);
    void actions
      .fire(hit && seen && target ? { targetId: seen.id, zone: target.zone } : null)
      .then((error) => error === 'NO_AMMO' && weapon.drain());

    if (!target) return { hit };
    if (!seen) return { hit, note: 'Oyunda olmayan kişi' };
    if (friend) return { hit, note: `${seen.name} takım arkadaşın` };
    if (!hit)
      return {
        hit,
        note: seen.connected ? `${seen.name} zaten elendi` : `${seen.name} bağlı değil`,
      };
    return { hit, note: room.mode === 'duel' ? undefined : seen.name };
  }

  async function heal() {
    if ((await actions.heal()) === null) play('heal');
  }

  async function buy(item: ShopItem) {
    const bought = await actions.buy(item);
    if (bought && item !== 'medkit') weapon.select(item);
    return bought;
  }
  async function sell(item: ShopItem) {
    const sold = await actions.sell(item);
    if (sold && item === weapon.id) weapon.select(DEFAULT_WEAPON);
    return sold;
  }

  const scores =
    room.mode === 'teams'
      ? TEAMS.map((team) => ({
          id: team,
          name: TEAM_LABEL[team],
          kills: room.players.reduce((sum, p) => sum + (p.team === team ? p.kills : 0), 0),
          me: team === me?.team,
        }))
      : room.players.map((p) => ({
          id: p.id,
          name: p.name,
          kills: p.kills,
          me: p.id === playerId,
        }));

  return (
    <>
      <CameraStage
        weapon={weapon}
        owned={me?.owned ?? []}
        hp={me?.hp ?? GAME.maxHp}
        medkits={me?.medkits ?? 0}
        onHeal={() => void heal()}
        holdFire={preparing}
        scores={scores}
        kills={kills}
        status={
          <p
            className={`rounded bg-coal/80 px-3 font-display leading-10 font-extrabold tabular-nums ${preparing ? 'text-4xl text-brass' : 'text-3xl'}`}
          >
            {preparing ? remaining : formatClock(remaining)}
          </p>
        }
        prompt={
          preparing && me ? (
            <div className="grid justify-items-center gap-2 *:pointer-events-auto">
              <p className="rounded bg-coal/80 px-3 py-1 text-lg leading-tight font-semibold">
                {me.ready ? 'Ötekilerin yerleşmesi bekleniyor.' : 'Yerine geç, silahını seç.'}
              </p>
              <div className="flex gap-2">
                <MarketButton money={me.money} onOpen={() => setShopping(true)} />
                <Button
                  variant="steel"
                  className="h-12 bg-coal/80!"
                  disabled={!online || me.ready}
                  onClick={() => void actions.setReady(true)}
                >
                  Yerleştim
                </Button>
              </div>
            </div>
          ) : (
            <ExtendVote room={room} playerId={playerId} online={online} remaining={remaining} />
          )
        }
        known={others.flatMap((p) => p.color ?? [])}
        maxPeople={room.mode === 'duel' ? 1 : 3}
        isPlayer={(target) => identify(target) !== null}
        onShot={onShot}
        onExit={() => void actions.leave()}
        exitDisabled={!online}
        downed={
          respawnAt !== null && (
            <>
              <p className="text-2xl font-semibold">{killedBy ? `${killedBy} seni eledi` : 'Elendin'}</p>
              <p className="font-display text-[10rem] leading-none font-extrabold tabular-nums">{respawnIn}</p>
              <p className="mb-3 text-lg font-semibold">saniye sonra oyundasın</p>
              {me && <MarketButton money={me.money} onOpen={() => setShopping(true)} />}
            </>
          )
        }
      >
        <Announcement message={message} />
      </CameraStage>
      {shopping && (preparing || respawning) && me && (
        <Market
          money={me.money}
          owned={me.owned}
          medkits={me.medkits}
          online={online}
          notice={
            <span className="tabular-nums">
              {preparing
                ? `${remaining} saniye kaldı`
                : `${killedBy ? `${killedBy} seni eledi, ` : ''}${respawnIn} saniye`}
            </span>
          }
          onBuy={buy}
          onSell={sell}
          onClose={closeMarket}
        />
      )}
    </>
  );
}
