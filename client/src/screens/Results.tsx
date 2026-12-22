import { useEffect } from 'react';
import { TEAMS, type RoomState } from '@lasertag/shared';
import { play } from '../audio/audio.ts';
import { actions } from '../net/game.ts';
import { Backdrop } from '../scene/Backdrop.tsx';
import { Button } from '../ui/Button.tsx';

interface Props {
  room: RoomState;
  playerId: string;
  online: boolean;
}

/** Oyuncunun (takım modunda takımının) maçı kazanıp kazanmadığı. */
export function outcome({ mode, players }: RoomState, playerId: string): 'won' | 'lost' | 'draw' {
  const me = players.find((p) => p.id === playerId);
  // Rakiplerin hepsi ayrıldıysa kalan kazanır.
  if (!me || players.length === 1) return 'won';
  if (mode === 'teams') {
    const [a, b] = TEAMS.map((t) => players.filter((p) => p.team === t));
    if (!a!.length || !b!.length) return 'won';
    const total = (list: typeof players) => list.reduce((sum, p) => sum + p.kills, 0);
    const lead = (total(a!) - total(b!)) * (me.team === 'a' ? 1 : -1);
    return lead > 0 ? 'won' : lead < 0 ? 'lost' : 'draw';
  }
  const best = Math.max(...players.map((p) => p.kills));
  if (me.kills < best) return 'lost';
  return players.filter((p) => p.kills === best).length > 1 ? 'draw' : 'won';
}
const TITLE = { won: 'Victory', lost: 'Kaybettin', draw: 'Berabere' };

export function Results({ room, playerId, online }: Props) {
  const ranking = [...room.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  const result = outcome(room, playerId);
  useEffect(() => {
    if (result === 'won') play('kill');
  }, [result]);
  return (
    <>
      <Backdrop dim />
      <main className="safe-screen grid content-center gap-6 landscape:grid-cols-2 landscape:items-center landscape:gap-10">
        <h1
          className={`font-display text-[clamp(4rem,14vmax,9rem)] leading-[0.95] font-extrabold uppercase ${result === 'won' ? 'text-brass' : 'text-white'}`}
          // "Victory" Türkçe büyük harfle İ almasın.
          lang={result === 'won' ? 'en' : undefined}
        >
          {TITLE[result]}
        </h1>
        <section className="grid max-w-xl gap-4">
          <table className="w-full text-left text-lg">
            <thead className="border-b-2 border-brass text-base">
              <tr>
                <th className="py-2 font-semibold">Oyuncu</th>
                <th className="text-right font-semibold">Eleme</th>
                <th className="text-right font-semibold">Ölüm</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {ranking.map((p) => (
                <tr key={p.id} className="border-b border-white/20">
                  <td
                    className={`max-w-40 truncate py-2 font-semibold ${room.mode !== 'teams' ? '' : p.team === 'a' ? 'text-brass' : 'text-ice'}`}
                  >
                    {p.name}
                    {!p.connected && <span className="text-sm font-medium"> bağlantı koptu</span>}
                  </td>
                  <td className="text-right">{p.kills}</td>
                  <td className="text-right">{p.deaths}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {room.hostId === playerId ? (
              <Button disabled={!online} onClick={() => void actions.backToLobby()}>
                Lobiye dön
              </Button>
            ) : (
              <p className="font-medium">Oda sahibi lobiye dönünce yeni maç kurulur. Kazandığın para sende kalır.</p>
            )}
            <Button variant="quiet" className="px-0!" disabled={!online} onClick={() => void actions.leave()}>
              Odadan çık
            </Button>
          </div>
        </section>
      </main>
    </>
  );
}
