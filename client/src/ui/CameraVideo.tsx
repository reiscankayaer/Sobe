import { useEffect, type RefObject } from 'react';

interface Props {
  video: RefObject<HTMLVideoElement | null>;
  stream: MediaStream | null;
  className?: string;
}

export function CameraVideo({ video, stream, className = '' }: Props) {
  useEffect(() => {
    const v = video.current;
    if (!v || !stream) return;
    v.srcObject = stream;
    // iOS arka plana geçince videoyu durdurur; dönüşte yeniden başlatılır.
    const play = () => {
      if (!document.hidden) v.play().catch((err: unknown) => console.warn('Video başlatılamadı', err));
    };
    play();
    document.addEventListener('visibilitychange', play);
    return () => {
      document.removeEventListener('visibilitychange', play);
      v.srcObject = null;
    };
  }, [video, stream]);

  return (
    <video ref={video} playsInline muted autoPlay className={`absolute inset-0 size-full object-cover ${className}`} />
  );
}
