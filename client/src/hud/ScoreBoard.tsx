export interface Score {
  id: string;
  name: string;
  kills: number;
  me: boolean;
}

const ROWS = 3;

/** İlk sıradakiler; oyuncu geride kalsa da kendi satırı hep görünür. */
export function ScoreBoard({ scores }: { scores: Score[] }) {
  const sorted = [...scores].sort((a, b) => b.kills - a.kills);
  const top = sorted.slice(0, ROWS);
  const mine = sorted.find((s) => s.me);
  if (mine && !top.includes(mine)) top[ROWS - 1] = mine;
  return (
    <ol aria-label="Skor" className="w-40 rounded bg-coal/80 px-3 py-1">
      {top.map((s) => (
        <li key={s.id} className={`flex justify-between gap-3 font-semibold ${s.me ? 'text-brass' : ''}`}>
          <span className="truncate">{s.name}</span>
          <span className="tabular-nums">{s.kills}</span>
        </li>
      ))}
    </ol>
  );
}
