import { PoseLandmarker } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

/** Modeli tarayıcı önbelleğinde saklar; sonraki açılışlarda 5,8 MB yeniden inmez. */
async function fetchModel(): Promise<Uint8Array> {
  // Cache API yalnızca güvenli adreslerde vardır ve gizli sekmede reddedilebilir.
  const cache = await globalThis.caches?.open('sobe-model').catch(() => undefined);
  let res = await cache?.match(MODEL_URL);
  if (!res) {
    res = await fetch(MODEL_URL);
    if (!res.ok) throw new Error(`Model indirilemedi: ${res.status}`);
    await cache?.put(MODEL_URL, res.clone()).catch(() => {});
  }
  return new Uint8Array(await res.arrayBuffer());
}

const create = async (delegate: 'GPU' | 'CPU') =>
  PoseLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    { baseOptions: { modelAssetBuffer: await fetchModel(), delegate }, runningMode: 'VIDEO' },
  );

let loading: Promise<PoseLandmarker> | null = null;

/** Modeli bir kez yükler. Başarısız olursa sonraki çağrı yeniden dener. */
export function loadPose(): Promise<PoseLandmarker> {
  loading ??= create('GPU')
    .catch((err: unknown) => {
      console.warn('GPU ile açılamadı, CPU deneniyor', err);
      return create('CPU');
    })
    .catch((err: unknown) => {
      loading = null;
      throw err;
    });
  return loading;
}
