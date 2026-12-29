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

/** Seek a video element to `time` and capture its frame as ImageData. */
export async function extractVideoFrame(video: HTMLVideoElement, time: number, scale = 1): Promise<ImageData> {
  const target = Math.max(0, Math.min(video.duration || 0, time));
  if (Math.abs(video.currentTime - target) > 0.02) {
    await new Promise<void>((resolve) => {
      const onSeeked = () => {
        video.removeEventListener('seeked', onSeeked);
        resolve();
      };
      video.addEventListener('seeked', onSeeked);
      video.currentTime = target;
      setTimeout(resolve, 400);
    });
  }
  const w = Math.max(1, Math.round((video.videoWidth || 640) * scale));
  const h = Math.max(1, Math.round((video.videoHeight || 360) * scale));
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(video, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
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
