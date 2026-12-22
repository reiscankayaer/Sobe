import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui/Button.tsx';
import { enterFullscreen, needsInstall, useCanGoFull } from '../ui/fullscreen.ts';

const SEEN_KEY = 'sobe.installSeen';

/** Android'de tam ekrana geçirir; iPhone'da ana ekrana eklemeyi anlatır ve ilk açılışta kendiliğinden çıkar. */
export function FullscreenButton() {
  const available = useCanGoFull();
  const [guide, setGuide] = useState(() => needsInstall && !localStorage.getItem(SEEN_KEY));
  if (!available) return null;

  function close() {
    localStorage.setItem(SEEN_KEY, '1');
    setGuide(false);
  }

  return (
    <>
      <Button className="text-base!" onClick={() => (needsInstall ? setGuide(true) : void enterFullscreen())}>
        Tam ekran
      </Button>
      {guide && createPortal(<Guide onClose={close} />, document.body)}
    </>
  );
}

function Guide({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal
      aria-label="Tam ekran oyna"
      className="fixed inset-0 z-20 overflow-y-auto bg-coal/95 text-fog"
    >
      <div className="safe-screen mx-auto grid max-w-xl content-center gap-3">
        <h2 className="font-display text-3xl leading-none font-extrabold text-white uppercase">Tam ekran oyna</h2>
        <p className="text-lg leading-snug font-semibold">Oyunu ana ekrana ekleyince tarayıcı çubuğu kaybolur.</p>
        <ol className="grid list-decimal gap-1.5 pl-6 text-xl leading-tight font-bold text-white marker:text-brass">
          <li>
            Safari'de{' '}
            <svg
              viewBox="0 0 24 24"
              role="img"
              aria-label="kareden yukarı ok"
              className="mx-0.5 inline size-6 align-[-0.3rem] text-brass"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 15V2.5M8 6l4-3.5L16 6M8 10H5v11.5h14V10h-3" />
            </svg>{' '}
            Paylaş'a bas (yoksa önce •••).
          </li>
          <li>Ana Ekrana Ekle'yi seç, Ekle'ye bas.</li>
          <li>Oyunu ana ekrandaki Sobe simgesinden aç.</li>
          <li>Telefonu yan çevir. Dönmüyorsa Denetim Merkezi'nden döndürme kilidini kapat.</li>
        </ol>
        <Button variant="steel" className="justify-self-start" onClick={onClose}>
          Şimdilik tarayıcıda oyna
        </Button>
      </div>
    </div>
  );
}
