export type CameraError = 'INSECURE' | 'DENIED' | 'NOT_FOUND' | 'BUSY' | 'FAILED';

export class CameraFailure extends Error {
  readonly code: CameraError;
  constructor(code: CameraError) {
    super(code);
    this.code = code;
  }
}

const BY_NAME: Record<string, CameraError> = {
  NotAllowedError: 'DENIED',
  SecurityError: 'DENIED',
  NotFoundError: 'NOT_FOUND',
  NotReadableError: 'BUSY',
  AbortError: 'BUSY',
};

export async function openCamera(): Promise<MediaStream> {
  // Güvenli olmayan (HTTP) adreslerde tarayıcı bu API'yi hiç sunmaz.
  if (!navigator.mediaDevices?.getUserMedia) throw new CameraFailure('INSECURE');
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: false,
      // facingMode zorunlu tutulmaz ki arka kamerası olmayan bilgisayarda da denenebilsin.
      video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
    });
  } catch (err) {
    throw new CameraFailure((err instanceof Error && BY_NAME[err.name]) || 'FAILED');
  }
}
