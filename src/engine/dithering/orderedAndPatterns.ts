import {
  type RGB,
  adjustTone,
  clamp,
  clampByte,
  luminance,
  nearestPaletteColor,
  quantizeChannel,
} from '../core/color';

/** Recursively generate an n×n Bayer matrix (power of 2: 2, 4, 8, 16) normalized to [0, 1). */
function buildBayer(n: number): Float32Array {
  if (n === 2) return new Float32Array([0, 2, 3, 1].map((v) => (v + 0.5) / 4));
  const half = n >> 1;
  const sub = buildBayer(half);
  const out = new Float32Array(n * n);
  const denom = n * n;
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const v = sub[y * half + x] * (half * half) - 0.5;
      out[y * n + x] = (4 * v + 0.5) / denom;
      out[y * n + x + half] = (4 * v + 2 + 0.5) / denom;
      out[(y + half) * n + x] = (4 * v + 3 + 0.5) / denom;
      out[(y + half) * n + x + half] = (4 * v + 1 + 0.5) / denom;
    }
  }
  return out;
}

const BAYER_2 = buildBayer(2);
const BAYER_4 = buildBayer(4);
const BAYER_8 = buildBayer(8);
const BAYER_16 = buildBayer(16);

/** 8×8 clustered-dot screen matrix normalized to [0, 1). */
const CLUSTERED_8 = new Float32Array([
  24, 10, 12, 26, 35, 47, 49, 37,
  8, 0, 2, 14, 45, 59, 61, 51,
  22, 6, 4, 16, 43, 57, 63, 53,
  30, 20, 18, 28, 33, 41, 55, 39,
  34, 46, 48, 36, 25, 11, 13, 27,
  44, 58, 60, 50, 9, 1, 3, 15,
  42, 56, 62, 52, 23, 7, 5, 17,
  32, 40, 54, 38, 31, 21, 19, 29,
].map((v) => (v + 0.5) / 64));

export interface OrderedOptions {
  effectId: string;
  scale: number;
  spread: number; // 0..255
  threshold: number; // 0..255
  brightness: number;
  contrast: number;
  gamma: number;
  levels: number;
  angle: number; // degrees
  offsetX: number;
  offsetY: number;
  colorMode: 'palette' | 'grayscale' | 'rgb' | 'mono';
}

export function applyOrderedDither(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RGB[],
  opts: OrderedOptions
): Uint8ClampedArray {
  let matrix = BAYER_8;
  let size = 8;
  if (opts.effectId === 'ord-bayer-2') { matrix = BAYER_2; size = 2; }
  else if (opts.effectId === 'ord-bayer-4') { matrix = BAYER_4; size = 4; }
  else if (opts.effectId === 'ord-bayer-8') { matrix = BAYER_8; size = 8; }
  else if (opts.effectId === 'ord-bayer-16') { matrix = BAYER_16; size = 16; }
  else if (opts.effectId === 'ord-clustered-8') { matrix = CLUSTERED_8; size = 8; }

  const scale = Math.max(1, Math.round(opts.scale));
  const out = new Uint8ClampedArray(width * height * 4);
  const rad = (opts.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const bias = (128 - opts.threshold) * 0.9;
  const spread = opts.spread;
  const levels = Math.max(2, Math.round(opts.levels));
  const isPalette = opts.colorMode === 'palette';
  const isMono = opts.colorMode === 'mono';
  const isGray = opts.colorMode === 'grayscale';

  for (let y = 0; y < height; y++) {
    const sy = Math.floor(y / scale);
    const sampleY = Math.min(height - 1, sy * scale + Math.floor(scale * 0.5));
    for (let x = 0; x < width; x++) {
      const sx = Math.floor(x / scale);
      const sampleX = Math.min(width - 1, sx * scale + Math.floor(scale * 0.5));
      const si = (sampleY * width + sampleX) * 4;
      const oi = (y * width + x) * 4;

      const rx = sx * cos - sy * sin + opts.offsetX;
      const ry = sx * sin + sy * cos + opts.offsetY;
      const mx = ((Math.floor(rx) % size) + size) % size;
      const my = ((Math.floor(ry) % size) + size) % size;
      const mVal = matrix[my * size + mx] - 0.5;
      const d = mVal * spread;

      let r = adjustTone(src[si] + bias, opts.brightness, opts.contrast, opts.gamma) + d;
      let g = adjustTone(src[si + 1] + bias, opts.brightness, opts.contrast, opts.gamma) + d;
      let b = adjustTone(src[si + 2] + bias, opts.brightness, opts.contrast, opts.gamma) + d;

      if (isPalette) {
        const c = nearestPaletteColor(clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), palette);
        out[oi] = c.r;
        out[oi + 1] = c.g;
        out[oi + 2] = c.b;
      } else if (isMono) {
        const lum = luminance(r, g, b);
        const v = lum >= 128 ? 255 : 0;
        out[oi] = v;
        out[oi + 1] = v;
        out[oi + 2] = v;
      } else if (isGray) {
        const lum = quantizeChannel(luminance(r, g, b), levels);
        out[oi] = lum;
        out[oi + 1] = lum;
        out[oi + 2] = lum;
      } else {
        out[oi] = quantizeChannel(r, levels);
        out[oi + 1] = quantizeChannel(g, levels);
        out[oi + 2] = quantizeChannel(b, levels);
      }
      out[oi + 3] = src[si + 3];
    }
  }
  return out;
}

export interface PatternOptions {
  effectId: string;
  cellSize: number; // 3..40
  angle: number; // degrees
  density: number; // 0.3..1.5
  contrast: number;
  brightness: number;
  threshold: number;
  softness: number; // 0..0.5
  invert: boolean;
  colorMode: 'palette' | 'mono' | 'duotone';
}

export function applyPatternDither(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RGB[],
  opts: PatternOptions
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  const cell = Math.max(2, opts.cellSize);
  const invCell = 1 / cell;
  const rad = (opts.angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const bias = (128 - opts.threshold) * 0.8;

  // Pick foreground/background from palette or classic ink/paper
  const sortedPal = [...palette].sort((a, b) => luminance(a.r, a.g, a.b) - luminance(b.r, b.g, b.b));
  const darkCol = opts.colorMode === 'mono' ? { r: 12, g: 12, b: 14 } : sortedPal[0];
  const lightCol = opts.colorMode === 'mono' ? { r: 245, g: 243, b: 238 } : sortedPal[sortedPal.length - 1];

  const soft = Math.max(0.01, opts.softness);

  for (let y = 0; y < height; y++) {
    const dy = y - cy;
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const oi = (y * width + x) * 4;

      // Rotated pattern coordinates
      const u = (dx * cos - dy * sin) * invCell;
      const v = (dx * sin + dy * cos) * invCell;
      const fu = ((u % 1) + 1) % 1 - 0.5;
      const fv = ((v % 1) + 1) % 1 - 0.5;

      // Compute sample luminance from source cell center for crisp halftone geometry
      let sr = src[oi];
      let sg = src[oi + 1];
      let sb = src[oi + 2];
      sr = adjustTone(sr + bias, opts.brightness, opts.contrast, 1);
      sg = adjustTone(sg + bias, opts.brightness, opts.contrast, 1);
      sb = adjustTone(sb + bias, opts.brightness, opts.contrast, 1);
      let lum = clamp(luminance(sr, sg, sb) / 255, 0, 1);
      if (opts.invert) lum = 1 - lum;
      const ink = clamp((1 - lum) * opts.density, 0, 1.35);

      let patternVal = 0;
      switch (opts.effectId) {
        case 'pat-circle-halftone': {
          const dist = Math.sqrt(fu * fu + fv * fv) * 1.42;
          patternVal = dist;
          break;
        }
        case 'pat-square-halftone': {
          patternVal = Math.max(Math.abs(fu), Math.abs(fv)) * 2;
          break;
        }
        case 'pat-diamond-halftone': {
          patternVal = (Math.abs(fu) + Math.abs(fv));
          break;
        }
        case 'pat-line-screen': {
          patternVal = Math.abs(fv) * 2;
          break;
        }
        case 'pat-crosshatch': {
          const l1 = Math.abs(fv) * 2;
          const l2 = Math.abs(fu) * 2;
          patternVal = ink > 0.55 ? Math.min(l1, l2) : l1;
          break;
        }
        case 'pat-diagonal-stipple': {
          const s1 = (Math.sin((u + v) * Math.PI * 2) * 0.5 + 0.5);
          const s2 = (Math.cos((u - v) * Math.PI * 2) * 0.5 + 0.5);
          patternVal = s1 * 0.65 + s2 * 0.35;
          break;
        }
        case 'pat-isometric-grid': {
          const a = Math.abs((((u) % 1) + 1) % 1 - 0.5) * 2;
          const b = Math.abs((((u * 0.5 + v * 0.866) % 1) + 1) % 1 - 0.5) * 2;
          const c = Math.abs((((u * 0.5 - v * 0.866) % 1) + 1) % 1 - 0.5) * 2;
          patternVal = Math.min(a, Math.min(b, c));
          break;
        }
        case 'pat-concentric-rings': {
          const r = Math.sqrt(dx * dx + dy * dy) * invCell;
          patternVal = Math.abs((((r) % 1) + 1) % 1 - 0.5) * 2;
          break;
        }
        default: {
          patternVal = Math.sqrt(fu * fu + fv * fv) * 1.42;
        }
      }

      const cov = clamp((ink - patternVal) / soft + 0.5, 0, 1);

      if (opts.colorMode === 'palette') {
        const bg = nearestPaletteColor(clamp(sr * 1.1 + 18, 0, 255), clamp(sg * 1.1 + 18, 0, 255), clamp(sb * 1.1 + 18, 0, 255), palette);
        const fg = nearestPaletteColor(sr * 0.4, sg * 0.4, sb * 0.4, palette);
        out[oi] = clampByte(bg.r + (fg.r - bg.r) * cov);
        out[oi + 1] = clampByte(bg.g + (fg.g - bg.g) * cov);
        out[oi + 2] = clampByte(bg.b + (fg.b - bg.b) * cov);
      } else {
        out[oi] = clampByte(lightCol.r + (darkCol.r - lightCol.r) * cov);
        out[oi + 1] = clampByte(lightCol.g + (darkCol.g - lightCol.g) * cov);
        out[oi + 2] = clampByte(lightCol.b + (darkCol.b - lightCol.b) * cov);
      }
      out[oi + 3] = src[oi + 3];
    }
  }
  return out;
}
