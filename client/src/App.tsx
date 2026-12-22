import { useEffect, useState } from 'react';
import { DEFAULT_WEAPON, type WeaponId } from '@lasertag/shared';
import { ERROR_TEXT } from './net/errors.ts';
import { useGame } from './net/game.ts';
import { Home } from './screens/Home.tsx';
import { Lobby } from './screens/Lobby.tsx';
import { Match } from './screens/Match.tsx';
import { Practice } from './screens/Practice.tsx';
import { Results } from './screens/Results.tsx';
import { Button } from './ui/Button.tsx';
import { enterFullscreen, keepFullscreen } from './ui/fullscreen.ts';
import { stopEye } from './vision/eye.ts';
import { preloadSounds } from './audio/samples.ts';
import { preloadGuns } from './weapon/gunImages.ts';

export function App() {
  const { connection, room, playerId, error } = useGame();
  const [practicing, setPracticing] = useState(false);
  const online = connection === 'online';
  const inRoom = room !== null && playerId !== null;

  // Sahip olunan silahların görselleri maçtan önce iner; ele alınca boşluk olmaz.
  const owned = room?.players.find((p) => p.id === playerId)?.owned.join() ?? DEFAULT_WEAPON;
  useEffect(() => {
    const weapons = owned.split(',') as WeaponId[];
    preloadGuns(weapons);
    preloadSounds(weapons);
  }, [owned]);

  // Oyun dışında kamera açık kalmasın.
  useEffect(() => {
    if (inRoom || practicing) return keepFullscreen();
    stopEye();
  }, [inRoom, practicing]);

  if (connection === 'replaced') {
    return (
      <main className="safe-screen grid place-content-center justify-items-center gap-4 text-center">
        <p className="text-xl font-semibold">Oyun başka bir sekmede devam ediyor.</p>
        <Button onClick={() => location.reload()}>Burada yeni oyun aç</Button>
      </main>
    );
  }

  const notice = connection === 'connecting' ? 'Sunucuya bağlanıyor…' : error && ERROR_TEXT[error];

  return (
    <>
      {notice && (
        <p
          role="status"
          className="fixed inset-x-0 top-0 z-10 bg-danger px-5 pt-[max(0.5rem,env(safe-area-inset-top))] pb-2 text-center text-lg leading-tight font-semibold text-white"
        >
          {notice}
        </p>
      )}
      {practicing ? (
        <Practice onExit={() => setPracticing(false)} />
      ) : !room || !playerId ? (
        <Home
          online={online}
          onPractice={() => {
            void enterFullscreen();
            setPracticing(true);
          }}
        />
      ) : room.phase === 'prep' || room.phase === 'playing' ? (
        <Match room={room} playerId={playerId} online={online} />
      ) : room.phase === 'ended' ? (
        <Results room={room} playerId={playerId} online={online} />
      ) : (
        <Lobby room={room} playerId={playerId} online={online} />
      )}
    </>
  );
}
