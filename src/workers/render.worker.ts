import { runEffectPipeline } from '../engine/core/pipeline';
import type { EffectInstance, Keyframe } from '../types/studio';

export interface RenderRequest {
  jobId: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
  stack: EffectInstance[];
  paletteColors: string[];
  keyframes: Keyframe[];
  time: number;
}

export interface RenderResponse {
  jobId: number;
  width: number;
  height: number;
  buffer: ArrayBuffer;
}

self.onmessage = (e: MessageEvent<RenderRequest>) => {
  const { jobId, width, height, buffer, stack, paletteColors, keyframes, time } = e.data;
  const src = new Uint8ClampedArray(buffer);
  const out = runEffectPipeline(src, width, height, {
    stack,
    paletteColors,
    keyframes,
    time,
  });
  const response: RenderResponse = {
    jobId,
    width,
    height,
    buffer: out.buffer as ArrayBuffer,
  };
  (self as unknown as Worker).postMessage(response, [response.buffer]);
};
