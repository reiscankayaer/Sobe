import { PoseLandmarker } from '@mediapipe/tasks-vision';

export interface WasmFiles {
  wasmLoaderPath: string;
  wasmBinaryPath: string;
}

/** Modeli önce ekran kartında, olmazsa işlemcide açar. */
export async function createPose(files: WasmFiles, model: Uint8Array): Promise<PoseLandmarker> {
  const create = (delegate: 'GPU' | 'CPU') =>
    PoseLandmarker.createFromOptions(files, {
      // Her deneme kendi kopyasını alır; kütüphane tamponu tüketebilir.
      baseOptions: { modelAssetBuffer: model.slice(), delegate },
      runningMode: 'VIDEO',
    });
  try {
    return await create('GPU');
  } catch (err) {
    console.warn('GPU ile açılamadı, CPU deneniyor', err);
    return create('CPU');
  }
}
