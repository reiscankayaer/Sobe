import { useEffect } from 'react';
import { EYE_ERROR_TEXT, prepareEye, useEye } from '../vision/eye.ts';
import { Button } from './Button.tsx';

/** Kamera hazır değilse durumu veya hatayı ekranın ortasında gösterir, gerekirse kamerayı açar. */
export function EyeStatus() {
  const eye = useEye();
  useEffect(() => {
    if (eye.status === 'idle') void prepareEye();
  }, [eye.status]);
  if (eye.status === 'ready') return null;
  return (
    <div className="absolute top-1/2 left-1/2 grid w-[min(90%,28rem)] -translate-1/2 justify-items-center gap-4 text-center">
      {eye.status === 'error' ? (
        <>
          <p role="alert" className="text-lg font-semibold">
            {EYE_ERROR_TEXT[eye.error]}
          </p>
          <Button onClick={() => void prepareEye()}>Tekrar dene</Button>
        </>
      ) : (
        <p role="status" className="text-lg font-semibold">
          Kamera hazırlanıyor…
        </p>
      )}
    </div>
  );
}
