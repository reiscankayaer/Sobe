import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MEDKIT, WEAPONS, type Hsv, type WeaponId } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { FireButton, MedkitButton, ReloadButton, ScopeButton, WeaponSlots } from '../hud/Controls.tsx';
import { HealthBar } from '../hud/HealthBar.tsx';
import { HudLayout } from '../hud/HudLayout.tsx';
import { Hitmarker, type Hit } from '../hud/Hitmarker.tsx';
import { KillFeed, type Kill } from '../hud/KillFeed.tsx';
import { ScoreBoard, type Score } from '../hud/ScoreBoard.tsx';
import { Scope } from '../hud/Scope.tsx';
import { useDamageFeedback } from '../hud/useDamageFeedback.ts';
import { CameraVideo } from '../ui/CameraVideo.tsx';
import { Crosshair } from '../ui/Crosshair.tsx';
import { EyeStatus } from '../ui/EyeStatus.tsx';
import { useWakeLock } from '../ui/useWakeLock.ts';
import { readOutfit } from '../vision/clothing.ts';
import { useEye } from '../vision/eye.ts';
import type { Zone } from '../vision/hitbox.ts';
import type { Outfit } from '../vision/recognize.ts';
import { useAimLoop, type Lock } from '../vision/useAimLoop.ts';
import { GunCanvas } from '../weapon/GunCanvas.tsx';
import type { Weapon } from '../weapon/useWeapon.ts';
import { SettingsButton } from './Settings.tsx';

const NOTE_MS = 1_000;
/** Nişandaki kişinin oyuncu olup olmadığı bu aralıkla yeniden okunur. */
const CHECK_MS = 200;
export const CHIP = 'rounded bg-coal/80 px-3 font-semibold text-white';

export interface Target {
  zone: Zone;
  /** Gövdesi duvarın arkasında; kıyafeti okunamayabilir. */
  partial: boolean;
  /** Hedefin kıyafet renklerini o anki kareden okur. */
  readOutfit: () => Outfit;
}
export interface ShotResult {
  hit: boolean;
  /** Nişangâhın altında kısa süre görünen bilgi. */
  note?: string;
}

interface Props {
  weapon: Weapon;
  owned: readonly WeaponId[];
  /** Üst ortadaki bilginin altındaki geçici düğme veya bildirim. */
  prompt?: ReactNode;
  hp: number;
  medkits: number;
  onHeal: () => void;
  /** Maç başlamadı: görüntü açık, ateş kapalı. */
  holdFire?: boolean;
  scores: Score[];
  kills: Kill[];
  /** Üst ortadaki bilgi (maç süresi gibi). */
  status: ReactNode;
  /** Her atışta çağrılır; ıskada hedef null'dır. */
  onShot: (target: Target | null) => ShotResult;
  /** Nişandaki kişi oyunda mı? Değilse nişangâh kilitlenmez. */
  isPlayer?: (target: Target) => boolean;
  /** Kadrajda aynı anda aranan kişi sayısı. */
  maxPeople: number;
  /** Tanıtılmış oyuncuların kıyafet renkleri; duvardan çıkan kol bunlarla tanınır. */
  known?: readonly Hsv[];
  onExit: () => void;
  exitDisabled?: boolean;
  /** Oyuncu elendi: ateş kapanır, görüntü solar ve bu içerik gösterilir. */
  downed?: ReactNode;
  /** Ekranın üstüne binen duyuru. */
  children?: ReactNode;
}

/** Oyunun tam ekran görünümü: kamera, nişangâh, silah ve HUD. */
export function CameraStage(props: Props) {
  const {
    weapon,
    owned,
    prompt,
    hp,
    medkits,
    onHeal,
    holdFire,
    scores,
    kills,
    status,
    onShot,
    isPlayer,
    maxPeople,
    known,
    onExit,
    exitDisabled,
    downed,
    children,
  } = props;
  const eye = useEye();
  const video = useRef<HTMLVideoElement>(null);
  const noOverlay = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLElement>(null);
  const [hit, setHit] = useState<Hit | null>(null);
  const [note, setNote] = useState<{ text: string } | null>(null);
  const damageCount = useDamageFeedback(hp, stage);
  const [scopeOn, setScopeOn] = useState(false);
  const { zoom } = WEAPONS[weapon.id];
  const scoped = scopeOn && zoom > 1 && !weapon.reloading && !downed;
  const pose = eye.status === 'ready' ? eye.pose : null;
  const { zone, lock } = useAimLoop(video, noOverlay, pose, false, maxPeople, scoped ? zoom : 1, known);
  useWakeLock();

  const toTarget = ({ zone, box, cloth }: Lock): Target => ({
    zone,
    partial: !box?.body || box.covered,
    readOutfit: () => (video.current ? readOutfit(video.current, { zone, box, cloth }) : { tops: [], legs: [] }),
  });
  const [stranger, setStranger] = useState(false);
  const check = useRef(() => {});
  useEffect(() => {
    check.current = () => setStranger(Boolean(isPlayer && lock.current && !isPlayer(toTarget(lock.current))));
  });
  const aimed = zone !== null;
  useEffect(() => {
    check.current();
    if (!aimed) return;
    const timer = setInterval(() => check.current(), CHECK_MS);
    return () => clearInterval(timer);
  }, [aimed]);
  const locked = aimed && !stranger;

  const { gun } = weapon;
  useEffect(() => gun.current?.setScoped(scoped), [gun, scoped]);

  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  function fire() {
    if (!pose || downed || holdFire) return;
    // Hedef, atışın kendisi zaman almadan önce okunur.
    const seen = lock.current;
    if (!weapon.fire()) return;
    const result = onShot(seen && toTarget(seen));
    // Son mermiden sonra şarjör kendiliğinden değişir; atış sunucuya önce ulaşmalı.
    weapon.reloadIfEmpty();
    if (result.note) setNote({ text: result.note });
    if (!result.hit || !seen) return;
    setHit((last) => ({ id: (last?.id ?? 0) + 1, zone: seen.zone }));
    play(seen.zone === 'head' ? 'headshot' : 'hit');
  }

  return (
    <main ref={stage} className="fixed inset-0 overflow-hidden bg-black text-white select-none">
      <div className="absolute inset-0 transition-transform duration-150" style={{ scale: scoped ? zoom : 1 }}>
        <CameraVideo
          video={video}
          stream={eye.status === 'ready' ? eye.stream : null}
          className={downed ? 'brightness-50 grayscale' : ''}
        />
      </div>
      <div hidden={Boolean(downed)}>
        <GunCanvas view={weapon.gun} weapon={weapon.id} />
        {scoped ? <Scope locked={locked} /> : pose && <Crosshair locked={locked} />}
        <Hitmarker hit={hit} />
        {note && (
          <p className={`${CHIP} pointer-events-none absolute top-[calc(50%+2.4rem)] left-1/2 -translate-x-1/2 py-0.5`}>
            {note.text}
          </p>
        )}
      </div>
      {damageCount > 0 && <div key={damageCount} className="damage pointer-events-none absolute inset-0" />}
      {downed && (
        <div role="status" className="absolute inset-0 grid place-content-center justify-items-center text-center">
          {downed}
        </div>
      )}

      {!downed && (
        <HudLayout
          slots={{
            fire: (
              <FireButton
                weapon={weapon.id}
                disabled={holdFire}
                onFire={fire}
                onTrigger={(held) => gun.current?.setTrigger(held)}
              />
            ),
            scope: zoom > 1 && (
              <ScopeButton on={scoped} disabled={weapon.reloading} onToggle={() => setScopeOn(!scopeOn)} />
            ),
            reload: (
              <ReloadButton
                busy={weapon.reloading}
                empty={weapon.ammo === 0}
                disabled={holdFire || weapon.reloading || weapon.ammo === WEAPONS[weapon.id].magazineSize}
                onReload={weapon.reload}
              />
            ),
            medkit: medkits > 0 && (
              <MedkitButton count={medkits} usable={!holdFire && hp < MEDKIT.healTo} onUse={onHeal} />
            ),
            weapons: (
              <WeaponSlots
                held={weapon.id}
                owned={owned}
                ammo={weapon.ammo}
                onSelect={(id) => {
                  setScopeOn(false);
                  weapon.select(id);
                }}
              />
            ),
            health: <HealthBar hp={hp} />,
          }}
        />
      )}
      <div className="safe-screen pointer-events-none absolute inset-0">
        <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
          <div className="grid justify-items-start gap-2">
            <ScoreBoard scores={scores} />
            <KillFeed kills={kills} />
          </div>
          <div className="grid justify-items-center gap-2">
            {status}
            {prompt}
          </div>
          <SettingsButton className="justify-self-end" onExit={onExit} exitDisabled={exitDisabled} />
        </div>
      </div>
      {children}

      <EyeStatus />

      {/* iOS ekranı yataya kilitlemeye izin vermez; oyuncudan çevirmesi istenir. */}
      <div className="absolute inset-0 hidden place-content-center bg-coal p-8 text-center pointer-coarse:portrait:grid">
        <p className="font-display text-5xl font-extrabold">Telefonu yan çevir</p>
        <p className="mt-3 text-lg leading-snug font-semibold text-fog">
          Çevirince de dik kalıyorsa telefonun hızlı ayarlarından döndürme kilidini kapat.
        </p>
      </div>
    </main>
  );
}
