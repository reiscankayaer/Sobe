import { useRef, useState, type FormEvent } from 'react';
import { ROOM, type GameMode } from '@lasertag/shared';
import { actions } from '../net/game.ts';
import { Backdrop } from '../scene/Backdrop.tsx';
import { Button } from '../ui/Button.tsx';
import { enterFullscreen } from '../ui/fullscreen.ts';
import { ModePicker } from '../ui/ModePicker.tsx';
import { FullscreenButton } from './InstallGuide.tsx';
import { SettingsButton } from './Settings.tsx';

const NAME_KEY = 'sobe.name';
const FIELD =
  'bracketed min-h-11 w-full min-w-0 px-4 text-xl font-semibold text-white outline-none focus:[--c:var(--color-brass)]';

export function Home({ online, onPractice }: { online: boolean; onPractice: () => void }) {
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '');
  const [code, setCode] = useState('');
  const [mode, setMode] = useState<GameMode>('duel');
  const [joining, setJoining] = useState(false);
  const [nameMissing, setNameMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const nameField = useRef<HTMLInputElement>(null);
  const blocked = busy || !online;

  async function run(action: (name: string) => Promise<void>) {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameMissing(true);
      nameField.current?.focus();
      return;
    }
    localStorage.setItem(NAME_KEY, trimmed);
    void enterFullscreen();
    setBusy(true);
    await action(trimmed);
    setBusy(false);
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (!blocked && code.length === ROOM.codeLength) void run((n) => actions.join(n, code));
  }

  return (
    <>
      <Backdrop />
      <main className="safe-screen flex items-end portrait:justify-center landscape:items-center landscape:pl-[max(6vw,env(safe-area-inset-left))]">
        <div className="grid w-full max-w-[23rem] gap-[clamp(0.3rem,8dvh-1.3rem,0.625rem)] landscape:w-[42vw] landscape:max-w-[30rem] tall:gap-5">
          <h1 className="logo justify-self-center text-[min(clamp(3.2rem,40dvh-5rem,10rem),27vw)]">SOBE</h1>

          <label className="grid gap-1 text-lg leading-tight font-bold tracking-wide">
            <span className={nameMissing ? 'text-brass' : 'uppercase'}>
              {nameMissing ? 'Önce oyuncu adını yaz' : 'Oyuncu adı'}
            </span>
            <input
              ref={nameField}
              className={FIELD}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setNameMissing(false);
              }}
              maxLength={ROOM.nameMaxLength}
              autoComplete="nickname"
              enterKeyHint="done"
            />
          </label>

          {joining ? (
            <form onSubmit={join} className="grid gap-[clamp(0.3rem,8dvh-1.3rem,0.625rem)] tall:gap-5">
              <label className="grid gap-1 text-lg leading-tight font-bold tracking-wide">
                <span className="uppercase">Oda kodu</span>
                <input
                  className={`${FIELD} text-center text-3xl tracking-[0.4em] tabular-nums`}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, ROOM.codeLength))}
                  inputMode="numeric"
                  autoComplete="off"
                  enterKeyHint="go"
                  autoFocus
                />
              </label>
              <Button type="submit" disabled={blocked || code.length !== ROOM.codeLength}>
                Odaya katıl
              </Button>
              <Button variant="steel" onClick={() => setJoining(false)}>
                Geri
              </Button>
            </form>
          ) : (
            <>
              <ModePicker value={mode} onChange={setMode} />
              <Button
                className="min-h-13 text-2xl"
                disabled={blocked}
                onClick={() => void run((n) => actions.create(n, mode))}
              >
                Oda kur
              </Button>
              <Button variant="steel" onClick={() => setJoining(true)}>
                Odaya katıl
              </Button>
            </>
          )}
        </div>
        <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] right-[max(1.25rem,env(safe-area-inset-right))] flex gap-2">
          <FullscreenButton />
          <Button variant="steel" className="text-base!" onClick={onPractice}>
            Atış talimi
          </Button>
          <SettingsButton />
        </div>
      </main>
    </>
  );
}
