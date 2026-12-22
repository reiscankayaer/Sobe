import type { PoseLandmarker } from '@mediapipe/tasks-vision';
import wasmLoaderPath from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/wasm/vision_wasm_module_internal.wasm?url';
import { createPose } from './createPose.ts';
import type { Landmark } from './hitbox.ts';

export type PoseRequest =
  | { id: number; type: 'open'; model: Uint8Array }
  | { id: number; type: 'people'; count: number }
  | { id: number; type: 'detect'; frame: ImageBitmap; at: number };
export type PoseReply = { id: number; people?: Landmark[][]; error?: string };

const host = self as unknown as {
  onmessage: (e: MessageEvent<PoseRequest>) => void;
  postMessage: (reply: PoseReply) => void;
};
let pose: PoseLandmarker | null = null;

async function handle(req: PoseRequest): Promise<Landmark[][] | undefined> {
  if (req.type === 'open') {
    pose = await createPose({ wasmLoaderPath, wasmBinaryPath }, req.model);
    return;
  }
  if (req.type === 'people') {
    await pose!.setOptions({ numPoses: req.count });
    return;
  }
  try {
    return pose!.detectForVideo(req.frame, req.at).landmarks;
  } finally {
    req.frame.close();
  }
}

host.onmessage = ({ data }) => {
  handle(data).then(
    (people) => host.postMessage({ id: data.id, people }),
    (err: unknown) => host.postMessage({ id: data.id, error: String(err) }),
  );
};
