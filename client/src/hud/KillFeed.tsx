import { useCallback, useEffect, useRef, useState } from 'react';

export interface Kill {
  id: number;
  killer: string;
  victim: string;
  headshot: boolean;
}

const VISIBLE_MS = 5_000;
const MAX_ENTRIES = 3;

/** Son elemeler; her biri birkaç saniye sonra kaybolur. */
export function useKillFeed() {
  const [kills, setKills] = useState<Kill[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const active = timers.current;
    return () => active.forEach((t) => clearTimeout(t));
  }, []);

  const addKill = useCallback(({ killer, victim, headshot }: Omit<Kill, 'id'>) => {
    const id = nextId.current++;
    setKills((list) => [...list, { id, killer, victim, headshot }].slice(-MAX_ENTRIES));
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setKills((list) => list.filter((k) => k.id !== id));
    }, VISIBLE_MS);
    timers.current.add(timer);
  }, []);

  return { kills, addKill };
}

export function KillFeed({ kills }: { kills: Kill[] }) {
  return (
    <ul aria-live="polite" className="grid justify-items-start gap-1">
      {kills.map((k) => (
        <li key={k.id} className="flex max-w-72 items-center gap-2 rounded bg-coal/80 px-3 py-1 font-semibold">
          <span className="truncate">{k.killer}</span>
          <svg
            viewBox="0 0 24 24"
            className="size-5 shrink-0 text-danger"
            role="img"
            aria-label={k.headshot ? 'kafadan vurdu' : 'vurdu'}
          >
            <circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2.5" />
            <path d="M12 1v6M12 17v6M1 12h6M17 12h6" stroke="currentColor" strokeWidth="2.5" />
            {k.headshot && <circle cx="12" cy="12" r="3.2" fill="currentColor" />}
          </svg>
          <span className="truncate">{k.victim}</span>
        </li>
      ))}
    </ul>
  );
}
