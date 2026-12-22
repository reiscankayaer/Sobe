import wasmLoaderPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/wasm/vision_wasm_internal.wasm?url';
import { createPose } from './createPose.ts';
import type { Landmark } from './hitbox.ts';
import type { PoseReply, PoseRequest } from './pose.worker.ts';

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

/** Karenin ortasından bakılan alan (kamera pikseli). */
export interface Look {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** İskelet algılayıcı. Konumlar verilen alana göre 0–1 aralığındadır. */
export interface PoseEngine {
  /** Çizimle aynı iş parçacığını kullanmaz; animasyonu durdurmaz. */
  background: boolean;
  setPeople: (count: number) => Promise<void>;
  detect: (video: HTMLVideoElement, look: Look, at: number) => Promise<Landmark[][]>;
}

type Body<T> = T extends unknown ? Omit<T, 'id'> : never;

async function openWorker(model: Uint8Array): Promise<PoseEngine> {
  const worker = new Worker(new URL('./pose.worker.ts', import.meta.url), { type: 'module' });
  const waiting = new Map<number, { resolve: (people: Landmark[][]) => void; reject: (err: Error) => void }>();
  let lastId = 0;
  worker.onmessage = ({ data }: MessageEvent<PoseReply>) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.error) job?.reject(new Error(data.error));
    else job?.resolve(data.people ?? []);
  };
  worker.onerror = (e) => {
    for (const job of waiting.values()) job.reject(new Error(e.message || 'Algılama işçisi durdu'));
    waiting.clear();
  };
  const ask = (body: Body<PoseRequest>, transfer: Transferable[] = []) =>
    new Promise<Landmark[][]>((resolve, reject) => {
      const id = ++lastId;
      waiting.set(id, { resolve, reject });
      worker.postMessage({ ...body, id }, transfer);
    });

  try {
    await ask({ type: 'open', model });
  } catch (err) {
    worker.terminate();
    throw err;
  }
  return {
    background: true,
    setPeople: async (count) => void (await ask({ type: 'people', count })),
    detect: async (video, { x, y, width, height }, at) => {
      const frame = await createImageBitmap(video, x, y, width, height);
      return ask({ type: 'detect', frame, at }, [frame]);
    },
  };
}

async function openHere(model: Uint8Array): Promise<PoseEngine> {
  const pose = await createPose({ wasmLoaderPath, wasmBinaryPath }, model);
  const crop = document.createElement('canvas');
  const ctx = crop.getContext('2d')!;
  return {
    background: false,
    setPeople: (count) => pose.setOptions({ numPoses: count }),
    detect: async (video, { x, y, width, height }, at) => {
      if (width === video.videoWidth) return pose.detectForVideo(video, at).landmarks;
      if (crop.width !== width || crop.height !== height) [crop.width, crop.height] = [width, height];
      ctx.drawImage(video, x, y, width, height, 0, 0, width, height);
      return pose.detectForVideo(crop, at).landmarks;
    },
  };
}

async function open(): Promise<PoseEngine> {
  const model = await fetchModel();
  if (typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined') {
    try {
      return await openWorker(model);
    } catch (err) {
      console.warn('Arka planda açılamadı, ana iş parçacığı deneniyor', err);
    }
  }
  return openHere(model);
}

let loading: Promise<PoseEngine> | null = null;

/** Modeli bir kez yükler. Başarısız olursa sonraki çağrı yeniden dener. */
export function loadPose(): Promise<PoseEngine> {
  loading ??= open().catch((err: unknown) => {
    loading = null;
    throw err;
  });
  return loading;
}
