import { useCallback, useState } from 'react';

interface Message {
  id: number;
  title: string;
  detail?: string;
}

/** Üst ortada kısa süre beliren büyük yazı. */
export function useAnnouncement() {
  const [message, setMessage] = useState<Message | null>(null);
  const announce = useCallback(
    (title: string, detail?: string) => setMessage((last) => ({ id: (last?.id ?? 0) + 1, title, detail })),
    [],
  );
  return { message, announce };
}

export function Announcement({ message }: { message: Message | null }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-x-0 top-[17%] text-center">
      {message && (
        <div key={message.id} className="announce">
          <p className="font-display text-5xl leading-none font-extrabold text-white uppercase [text-shadow:0_2px_0_var(--color-danger),0_0_14px_#000]">
            {message.title}
          </p>
          {message.detail && (
            <p className="mt-1 text-xl font-bold text-brass [text-shadow:0_0_5px_#000,0_0_5px_#000]">
              {message.detail}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
