import { useState } from 'react';
import {
  colorDistance,
  MODES,
  SIMILAR_DISTANCE,
  TEAM_LABEL,
  TEAM_SIZE,
  TEAMS,
  type Hsv,
  type PlayerState,
  type RoomState,
  type Team,
} from '@lasertag/shared';
import { actions } from '../net/game.ts';
import { Backdrop } from '../scene/Backdrop.tsx';
import { Button } from '../ui/Button.tsx';
import { enterFullscreen } from '../ui/fullscreen.ts';
import { ModePicker, modeLabel } from '../ui/ModePicker.tsx';
import { formatMoney } from '../ui/money.ts';
import { StartMoneyPicker } from '../ui/StartMoneyPicker.tsx';
import { toCss } from '../ui/swatch.ts';
import { EYE_ERROR_TEXT, prepareEye, useEye } from '../vision/eye.ts';
import { Introduce } from './Introduce.tsx';
import { SettingsButton } from './Settings.tsx';

interface Props {
  room: RoomState;
  playerId: string;
  online: boolean;
}

/** Oyuncular solda ve sağda karşılaşır; takım, tanıtma ve ayarlar burada biter, sonra maç kurulur. */
export function Lobby({ room, playerId, online }: Props) {
  const me = room.players.find((p) => p.id === playerId);
  const host = room.hostId === playerId;
  const teams = room.mode === 'teams';
  const eye = useEye();
  const [introducing, setIntroducing] = useState<string | null>(null);
  const subject = room.players.find((p) => p.id === introducing);

  // İzin penceresi ve model yüklemesi maç başlamadan bitsin diye kamera burada hazırlanır.
  async function toggleReady() {
    if (me?.ready) {
      void actions.setReady(false);
      return;
    }
    void enterFullscreen();
    if (await prepareEye()) void actions.setReady(true);
  }

  if (subject) {
    return (
      <Introduce
        name={subject.name}
        onCancel={() => setIntroducing(null)}
        onDone={(color, legs) => {
          setIntroducing(null);
          void actions.setColor(subject.id, color, legs);
        }}
      />
    );
  }

  const sideOf = (p: PlayerState, index: number): Team => (teams ? p.team : TEAMS[index % 2]!);
  const twins = lookalikes(room.players);
  const pale = room.players.find((p) => p.color && isPale(p.color));

  return (
    <>
      <Backdrop dim />
      <main className="safe-screen mx-auto flex max-w-5xl flex-col gap-3">
        <header className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="flex items-baseline gap-2 text-lg font-bold">
            Oda kodu
            <span className="font-display text-5xl leading-none font-extrabold tracking-wide text-white tabular-nums">
              {room.code}
            </span>
          </h1>
          <div className="min-w-64 flex-1">
            {host ? (
              <ModePicker value={room.mode} onChange={(m) => void actions.setMode(m)} disabled={!online} />
            ) : (
              <p className="text-lg font-semibold">
                {modeLabel(room.mode)}, başlangıç parası {formatMoney(room.startMoney)}
              </p>
            )}
          </div>
          <SettingsButton />
        </header>

        <section className="grid flex-1 grid-cols-[1fr_auto_1fr] items-center gap-3">
          {TEAMS.map((side) => (
            <Side
              key={side}
              side={side}
              title={teams ? TEAM_LABEL[side] : undefined}
              players={room.players.filter((p, i) => sideOf(p, i) === side)}
              me={me}
              hostId={room.hostId}
              online={online}
              onIntroduce={setIntroducing}
              onMove={teams && me?.team !== side ? () => void actions.setTeam(side) : undefined}
            />
          ))}
          <p aria-hidden className="col-start-2 row-start-1 font-display text-4xl font-extrabold text-white">
            VS
          </p>
        </section>

        <p aria-live="polite" className="text-center text-lg leading-tight font-semibold text-white">
          {waitingFor(room, playerId)}
        </p>
        {twins && (
          <p role="status" className="bg-danger px-3 py-1 text-center text-lg leading-tight font-semibold text-white">
            {twins[0].name} ile {twins[1].name} aynı renk giymiş, karışabilir. Biri farklı renk giysin.
          </p>
        )}
        {!twins && pale && (
          <p role="status" className="bg-coal px-3 py-1 text-center text-lg leading-tight font-semibold text-brass">
            {pale.name} siyah, gri veya beyaz giymiş, yoldan geçenlerle karışabilir. Canlı renk giysin.
          </p>
        )}
        {eye.status === 'error' && (
          <p role="alert" className="bg-danger px-3 py-1 text-center text-lg leading-tight font-semibold text-white">
            {EYE_ERROR_TEXT[eye.error]}
          </p>
        )}

        <footer className="sticky bottom-2 flex flex-wrap items-center gap-2 bg-coal">
          {host && (
            <div className="min-w-72 flex-1">
              <StartMoneyPicker
                value={room.startMoney}
                onChange={(amount) => void actions.setStartMoney(amount)}
                disabled={!online}
              />
            </div>
          )}
          <Button className="flex-1" disabled={!online || eye.status === 'loading'} onClick={() => void toggleReady()}>
            {eye.status === 'loading' ? 'Kamera hazırlanıyor…' : me?.ready ? 'Hazır değilim' : 'Hazırım'}
          </Button>
          <Button variant="quiet" className="px-2!" disabled={!online} onClick={() => void actions.leave()}>
            Odadan çık
          </Button>
        </footer>
      </main>
    </>
  );
}

/** Maçın başlaması için eksik olan ilk şey. */
function waitingFor({ mode, players }: RoomState, playerId: string): string {
  const missing = MODES[mode].minPlayers - players.length;
  if (missing > 0)
    return mode === 'duel' ? 'Rakibin bekleniyor. Oda kodunu ona söyle.' : `${missing} oyuncu daha gerekli.`;
  if (mode === 'teams' && TEAMS.some((t) => !players.some((p) => p.team === t))) return 'İki takımda da oyuncu olmalı.';
  const stranger = players.find((p) => !p.color);
  if (stranger?.id === playerId) {
    const other = players.find((p) => !p.color && p.id !== playerId);
    return `${other ? `Sen ${other.name} için Tanıt'a bas, o da` : 'Arkadaşın'} seni kendi telefonuyla tanıtsın.`;
  }
  if (stranger) return `${stranger.name} tanıtılmadan maç başlamaz. Yanındaki Tanıt'a bas.`;
  return 'Herkes hazır olunca 30 saniyelik hazırlık başlar.';
}

/** Siyah, gri ve beyaz herkeste bulunur; oyuncuyu yabancıdan ayırmaz. */
const isPale = ({ s, v }: Hsv) => s < 0.3 || v < 0.2;

function lookalikes(players: PlayerState[]): [PlayerState, PlayerState] | null {
  for (const [i, a] of players.entries()) {
    for (const b of players.slice(i + 1)) {
      if (a.color && b.color && colorDistance(a.color, b.color) < SIMILAR_DISTANCE) return [a, b];
    }
  }
  return null;
}

interface SideProps {
  side: Team;
  title?: string;
  players: PlayerState[];
  me: PlayerState | undefined;
  hostId: string;
  online: boolean;
  onIntroduce: (playerId: string) => void;
  /** Verilirse oyuncu bu takıma geçebilir. */
  onMove?: () => void;
}

function Side({ side, title, players, me, hostId, online, onIntroduce, onMove }: SideProps) {
  return (
    <div
      className={`grid self-stretch border-t-4 bg-coal/75 px-3 pb-1 ${side === 'a' ? 'col-start-1 border-brass' : 'col-start-3 border-ice'} row-start-1 content-start`}
    >
      {title && (
        <div className="flex min-h-11 items-center justify-between gap-2">
          <h2 className={`text-xl font-bold ${side === 'a' ? 'text-brass' : 'text-ice'}`}>
            {title}{' '}
            <span className="tabular-nums">
              {players.length}/{TEAM_SIZE}
            </span>
          </h2>
          {onMove && players.length < TEAM_SIZE && (
            <button
              type="button"
              disabled={!online}
              onClick={onMove}
              className="min-h-9 touch-manipulation bg-steel px-3 font-bold text-white"
            >
              Buraya geç
            </button>
          )}
        </div>
      )}
      <ul>
        {players.map((p) => (
          <li key={p.id} className="flex min-h-10 items-center gap-2 border-b border-fog/15 last:border-0">
            {p.color && (
              <span
                role="img"
                aria-label="Kameraya tanıtıldı"
                className="size-6 shrink-0 rounded-full border-2 border-fog"
                style={{ background: toCss(p.color) }}
              />
            )}
            <span className="min-w-0 flex-1 truncate text-lg font-semibold text-white">
              {p.name}
              {p.id === me?.id && <span className="font-medium text-fog"> (sen)</span>}
              {p.id === hostId && <span className="text-sm font-medium text-fog"> kurucu</span>}
            </span>
            {p.id !== me?.id && (
              <button
                type="button"
                disabled={!online}
                onClick={() => onIntroduce(p.id)}
                className={`min-h-9 shrink-0 touch-manipulation px-3 font-bold ${p.color ? 'bg-steel text-white' : 'bg-brass text-coal'}`}
              >
                {p.color ? 'Yenile' : 'Tanıt'}
              </button>
            )}
            <span
              className={`shrink-0 px-2 text-lg leading-tight font-bold ${p.ready ? 'bg-brass text-coal' : 'text-fog/80'}`}
            >
              {!p.connected ? 'Koptu' : p.ready ? 'Hazır' : 'Bekliyor'}
            </span>
          </li>
        ))}
      </ul>
      {!players.length && !title && <p className="py-2 text-lg font-semibold">Rakip bekleniyor</p>}
    </div>
  );
}
