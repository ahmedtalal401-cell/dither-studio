import { runEffectPipeline } from '../engine/core/pipeline';
import type { AssetInfo, EffectInstance, Keyframe } from '../types/studio';

export function formatBytes(bytes: number): string {
  if (!bytes) return 'Sample';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export async function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image file.'));
    img.src = src;
  });
}

export async function loadFileAsAsset(file: File): Promise<AssetInfo> {
  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp|gif|tiff?|svg)$/i.test(file.name);

  if (!isImage && !isVideo) {
    throw new Error(`Unsupported file format: ${file.name}`);
  }

  const srcUrl = URL.createObjectURL(file);

  if (isVideo) {
    return new Promise<AssetInfo>((resolve, reject) => {
      const video = document.createElement('video');
      video.muted = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        if (!video.videoWidth || !video.videoHeight) {
          URL.revokeObjectURL(srcUrl);
          reject(new Error('Browser could not decode this video format. Try MP4 (H.264) or WebM.'));
          return;
        }
        resolve({
          id: `vid-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
          name: file.name,
          kind: 'video',
          mimeType: file.type || 'video/mp4',
          width: video.videoWidth,
          height: video.videoHeight,
          fileSize: file.size,
          duration: Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 5,
          fps: 15,
          srcUrl,
        });
      };
      video.onerror = () => {
        URL.revokeObjectURL(srcUrl);
        reject(new Error('Failed to load video. Codec may not be supported by this browser.'));
      };
      video.src = srcUrl;
    });
  }

  try {
    const img = await loadImageElement(srcUrl);
    return {
      id: `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: file.name,
      kind: 'image',
      mimeType: file.type || 'image/png',
      width: img.naturalWidth || img.width || 1,
      height: img.naturalHeight || img.height || 1,
      fileSize: file.size,
      srcUrl,
    };
  } catch (err) {
    URL.revokeObjectURL(srcUrl);
    throw err;
  }
}

export async function fileToDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read file data'));
    reader.readAsDataURL(file);
  });
}

export async function urlToDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) return url;
  const res = await fetch(url);
  const blob = await res.blob();
  return fileToDataUrl(blob);
}

/** Extract ImageData from an image URL at optional max scale factor. */
export async function extractImageDataFromUrl(url: string, scale = 1): Promise<ImageData> {
  const img = await loadImageElement(url);
  const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

// Reusable offscreen scratch canvas to avoid allocating a DOM canvas per video frame
let _scratchCanvas: HTMLCanvasElement | null = null;
let _scratchCtx: CanvasRenderingContext2D | null = null;

function getScratchContext(w: number, h: number): CanvasRenderingContext2D | null {
  if (!_scratchCanvas) {
    _scratchCanvas = document.createElement('canvas');
    _scratchCtx = _scratchCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (_scratchCanvas.width !== w || _scratchCanvas.height !== h) {
    _scratchCanvas.width = w;
    _scratchCanvas.height = h;
  }
  return _scratchCtx;
}

/**
 * Synchronous zero-seek video frame capture for real-time playback loops.
 * Returns null if the video does not currently have decoded frame data.
 */
export function captureVideoFrameSync(
  video: HTMLVideoElement,
  scale = 1
): ImageData | null {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null;
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));
  const ctx = getScratchContext(w, h);
  if (!ctx) return null;
  try {
    ctx.drawImage(video, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  } catch {
    return null;
  }
}

/** Ensure a video element has decoded frame data before drawing. */
export async function waitForVideoReady(video: HTMLVideoElement, timeoutMs = 4000): Promise<boolean> {
  if (video.readyState >= 2 && video.videoWidth > 0) return true;
  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      video.removeEventListener('loadeddata', onReady);
      video.removeEventListener('canplay', onReady);
      video.removeEventListener('error', onError);
      window.clearTimeout(timer);
      resolve(ok);
    };
    const onReady = () => finish(video.videoWidth > 0);
    const onError = () => finish(false);
    const timer = window.setTimeout(() => finish(video.videoWidth > 0), timeoutMs);
    video.addEventListener('loadeddata', onReady, { once: true });
    video.addEventListener('canplay', onReady, { once: true });
    video.addEventListener('error', onError, { once: true });
    if (video.networkState === 0) video.load();
  });
}

/** Seek a video element to `time` (if needed) and capture its frame as ImageData. */
export async function extractVideoFrame(
  video: HTMLVideoElement,
  time: number,
  scale = 1,
  forceSeek = true
): Promise<ImageData | null> {
  const ready = await waitForVideoReady(video);
  if (!ready || !video.videoWidth || !video.videoHeight) return null;

  const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
  const target = duration > 0 ? Math.max(0, Math.min(duration - 0.01, time)) : 0;

  if (forceSeek && Math.abs(video.currentTime - target) > 0.03) {
    await new Promise<void>((resolve) => {
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        video.removeEventListener('seeked', finish);
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(finish, 450);
      video.addEventListener('seeked', finish, { once: true });
      try {
        video.currentTime = target;
      } catch {
        finish();
      }
    });
  }

  return captureVideoFrameSync(video, scale);
}

/** Generate lightweight decoded filmstrip thumbnails without contending with the active player. */
export async function extractVideoFilmstrip(
  srcUrl: string,
  count = 6,
  isCancelled?: () => boolean
): Promise<string[]> {
  return new Promise<string[]>((resolve) => {
    if (isCancelled?.()) {
      resolve([]);
      return;
    }
    const v = document.createElement('video');
    v.muted = true;
    v.playsInline = true;
    v.preload = 'metadata';
    v.src = srcUrl;

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      v.pause();
      v.removeAttribute('src');
      v.load();
    };

    const failTimer = window.setTimeout(() => {
      cleanup();
      resolve([]);
    }, 6000);

    v.onloadedmetadata = async () => {
      if (isCancelled?.()) {
        window.clearTimeout(failTimer);
        cleanup();
        resolve([]);
        return;
      }
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 1;
      const thumbs: string[] = [];
      const w = 64;
      const h = Math.max(28, Math.round((v.videoHeight / Math.max(1, v.videoWidth)) * w));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      if (!ctx) {
        window.clearTimeout(failTimer);
        cleanup();
        resolve([]);
        return;
      }

      for (let i = 0; i < count; i++) {
        if (isCancelled?.()) {
          window.clearTimeout(failTimer);
          cleanup();
          resolve([]);
          return;
        }
        const t = (i / Math.max(1, count - 1)) * Math.max(0, dur - 0.05);
        await new Promise<void>((res) => {
          const timer = window.setTimeout(res, 450);
          v.addEventListener(
            'seeked',
            () => {
              window.clearTimeout(timer);
              res();
            },
            { once: true }
          );
          try {
            v.currentTime = t;
          } catch {
            window.clearTimeout(timer);
            res();
          }
        });
        if (v.readyState >= 2) {
          ctx.drawImage(v, 0, 0, w, h);
          thumbs.push(c.toDataURL('image/jpeg', 0.55));
        }
      }

      window.clearTimeout(failTimer);
      cleanup();
      resolve(thumbs);
    };

    v.onerror = () => {
      window.clearTimeout(failTimer);
      cleanup();
      resolve([]);
    };
  });
}

/** Full-resolution synchronous render for exports and thumbnails. */
export function renderFullResolution(
  source: ImageData,
  stack: EffectInstance[],
  paletteColors: string[],
  keyframes: Keyframe[],
  time: number
): ImageData {
  const out = runEffectPipeline(source.data, source.width, source.height, {
    stack,
    paletteColors,
    keyframes,
    time,
  });
  return new ImageData(new Uint8ClampedArray(out), source.width, source.height);
}
