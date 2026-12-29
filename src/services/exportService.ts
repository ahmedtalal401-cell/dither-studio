import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import JSZip from 'jszip';
import { runEffectPipeline } from '../engine/core/pipeline';
import { vectorizeImageDataToSvg } from '../engine/vector/svgExport';
import type { EffectInstance, ExportOptions, Keyframe } from '../types/studio';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

/** Real 24-bit uncompressed BMP encoder. */
export function encodeBmpBlob(imageData: ImageData): Blob {
  const { width, height, data } = imageData;
  const rowSize = Math.floor((24 * width + 31) / 32) * 4;
  const pixelBytes = rowSize * height;
  const fileSize = 54 + pixelBytes;
  const buf = new ArrayBuffer(fileSize);
  const view = new DataView(buf);

  // Header
  view.setUint8(0, 0x42); // B
  view.setUint8(1, 0x4d); // M
  view.setUint32(2, fileSize, true);
  view.setUint32(10, 54, true);
  // DIB
  view.setUint32(14, 40, true);
  view.setInt32(18, width, true);
  view.setInt32(22, height, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  view.setUint32(34, pixelBytes, true);

  let offset = 54;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      view.setUint8(offset + x * 3, data[i + 2]);
      view.setUint8(offset + x * 3 + 1, data[i + 1]);
      view.setUint8(offset + x * 3 + 2, data[i]);
    }
    offset += rowSize;
  }
  return new Blob([buf], { type: 'image/bmp' });
}

export function imageDataToCanvas(imageData: ImageData, targetW: number, targetH: number, transparentBg: boolean, bgColor: string): HTMLCanvasElement {
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = imageData.width;
  srcCanvas.height = imageData.height;
  srcCanvas.getContext('2d')!.putImageData(imageData, 0, 0);

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d')!;
  if (!transparentBg) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetW, targetH);
  }
  ctx.imageSmoothingEnabled = targetW < imageData.width;
  ctx.drawImage(srcCanvas, 0, 0, targetW, targetH);
  return out;
}

export async function exportSingleImage(
  imageData: ImageData,
  opts: ExportOptions
): Promise<{ blob: Blob; filename: string; pathCount?: number }> {
  const baseName = (opts.filename || 'dither-studio-art').replace(/\.[a-z0-9]+$/i, '');
  if (opts.format === 'svg') {
    const { svg, pathCount } = vectorizeImageDataToSvg(imageData, {
      mode: opts.svgMode,
      threshold: opts.svgThreshold,
      invert: opts.svgInvert,
      simplify: opts.svgSimplify,
      minPathSize: opts.svgMinPathSize,
      foregroundColor: opts.svgColor,
      transparentBg: opts.transparentBg,
      backgroundColor: opts.bgColor,
    });
    return {
      blob: new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
      filename: `${baseName}.svg`,
      pathCount,
    };
  }

  const canvas = imageDataToCanvas(
    imageData,
    Math.max(1, Math.round(opts.width)),
    Math.max(1, Math.round(opts.height)),
    opts.transparentBg && (opts.format === 'png' || opts.format === 'webp'),
    opts.bgColor
  );

  if (opts.format === 'bmp') {
    const outData = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
    return { blob: encodeBmpBlob(outData), filename: `${baseName}.bmp` };
  }

  const mime =
    opts.format === 'jpeg' ? 'image/jpeg' : opts.format === 'webp' ? 'image/webp' : 'image/png';
  const ext = opts.format === 'jpeg' ? 'jpg' : opts.format;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Canvas encoding failed'))),
      mime,
      opts.quality
    );
  });
  return { blob, filename: `${baseName}.${ext}` };
}

export async function copyImageDataToClipboard(imageData: ImageData): Promise<void> {
  const canvas = imageDataToCanvas(imageData, imageData.width, imageData.height, true, '#000000');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG'))), 'image/png');
  });
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
}

export async function exportAnimatedGif(
  getSourceFrameAtTime: (time: number) => Promise<ImageData>,
  stack: EffectInstance[],
  paletteColors: string[],
  keyframes: Keyframe[],
  startTime: number,
  endTime: number,
  fps: number,
  loop: boolean,
  onProgress: (pct: number) => void,
  isCancelled: () => boolean
): Promise<Blob> {
  const duration = Math.max(0.1, endTime - startTime);
  const frameCount = Math.max(2, Math.round(duration * fps));
  const delayMs = Math.round(1000 / Math.max(1, fps));
  const gif = GIFEncoder();

  for (let i = 0; i < frameCount; i++) {
    if (isCancelled()) throw new Error('Export cancelled');
    const t = startTime + (i / frameCount) * duration;
    const src = await getSourceFrameAtTime(t);
    const outBytes = runEffectPipeline(src.data, src.width, src.height, {
      stack,
      paletteColors,
      keyframes,
      time: t,
      shouldCancel: isCancelled,
    });
    const pal = quantize(outBytes, 256);
    const idx = applyPalette(outBytes, pal);
    gif.writeFrame(idx, src.width, src.height, {
      palette: pal,
      delay: delayMs,
      repeat: loop ? 0 : -1,
    });
    onProgress((i + 1) / frameCount);
    // Yield to UI
    await new Promise((r) => setTimeout(r, 0));
  }

  gif.finish();
  return new Blob([gif.bytesView() as unknown as BlobPart], { type: 'image/gif' });
}

export async function exportPngSequenceZip(
  getSourceFrameAtTime: (time: number) => Promise<ImageData>,
  stack: EffectInstance[],
  paletteColors: string[],
  keyframes: Keyframe[],
  startTime: number,
  endTime: number,
  fps: number,
  baseName: string,
  onProgress: (pct: number) => void,
  isCancelled: () => boolean
): Promise<Blob> {
  const zip = new JSZip();
  const duration = Math.max(0.1, endTime - startTime);
  const frameCount = Math.max(2, Math.round(duration * fps));

  for (let i = 0; i < frameCount; i++) {
    if (isCancelled()) throw new Error('Export cancelled');
    const t = startTime + (i / frameCount) * duration;
    const src = await getSourceFrameAtTime(t);
    const outBytes = runEffectPipeline(src.data, src.width, src.height, {
      stack,
      paletteColors,
      keyframes,
      time: t,
      shouldCancel: isCancelled,
    });
    const canvas = imageDataToCanvas(new ImageData(new Uint8ClampedArray(outBytes), src.width, src.height), src.width, src.height, true, '#000000');
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('PNG encode failed'))), 'image/png');
    });
    zip.file(`${baseName}_${String(i + 1).padStart(4, '0')}.png`, blob);
    onProgress((i + 1) / frameCount);
    await new Promise((r) => setTimeout(r, 0));
  }

  return await zip.generateAsync({ type: 'blob' });
}

export async function exportWebMAnimation(
  getSourceFrameAtTime: (time: number) => Promise<ImageData>,
  stack: EffectInstance[],
  paletteColors: string[],
  keyframes: Keyframe[],
  startTime: number,
  endTime: number,
  fps: number,
  onProgress: (pct: number) => void,
  isCancelled: () => boolean
): Promise<Blob> {
  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m));
  if (!mime) {
    throw new Error('This browser does not support WebM recording via MediaRecorder. Use GIF or PNG Sequence export instead.');
  }

  const first = await getSourceFrameAtTime(startTime);
  const canvas = document.createElement('canvas');
  canvas.width = first.width;
  canvas.height = first.height;
  const ctx = canvas.getContext('2d')!;
  const stream = canvas.captureStream(fps);
  const chunks: Blob[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 4_500_000 });
  recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };

  const done = new Promise<Blob>((resolve, reject) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));
    recorder.onerror = () => reject(new Error('WebM recorder error'));
  });

  recorder.start();
  const duration = Math.max(0.1, endTime - startTime);
  const frameCount = Math.max(2, Math.round(duration * fps));
  const frameDelay = Math.max(16, Math.round(1000 / Math.max(1, fps)));

  for (let i = 0; i < frameCount; i++) {
    if (isCancelled()) {
      recorder.stop();
      throw new Error('Export cancelled');
    }
    const t = startTime + (i / frameCount) * duration;
    const src = await getSourceFrameAtTime(t);
    const outBytes = runEffectPipeline(src.data, src.width, src.height, {
      stack,
      paletteColors,
      keyframes,
      time: t,
      shouldCancel: isCancelled,
    });
    ctx.putImageData(new ImageData(new Uint8ClampedArray(outBytes), src.width, src.height), 0, 0);
    onProgress((i + 1) / frameCount);
    await new Promise((r) => setTimeout(r, frameDelay));
  }

  recorder.stop();
  return await done;
}

export async function createZipFromEntries(entries: Array<{ name: string; blob: Blob }>): Promise<Blob> {
  const zip = new JSZip();
  for (const e of entries) {
    zip.file(e.name, e.blob);
  }
  return await zip.generateAsync({ type: 'blob' });
}
