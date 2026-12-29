import {
  type RGB,
  adjustTone,
  clamp,
  clampByte,
  luminance,
  mulberry32,
  nearestPaletteColor,
  quantizeChannel,
} from '../core/color';

export interface DiffusionKernel {
  divisor: number;
  offsets: ReadonlyArray<readonly [number, number, number]>; // [dx, dy, weight]
}

export const ERROR_DIFFUSION_KERNELS: Record<string, DiffusionKernel> = {
  'ed-floyd-steinberg': {
    divisor: 16,
    offsets: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]],
  },
  'ed-jarvis': {
    divisor: 48,
    offsets: [
      [1, 0, 7], [2, 0, 5],
      [-2, 1, 3], [-1, 1, 5], [0, 1, 7], [1, 1, 5], [2, 1, 3],
      [-2, 2, 1], [-1, 2, 3], [0, 2, 5], [1, 2, 3], [2, 2, 1],
    ],
  },
  'ed-stucki': {
    divisor: 42,
    offsets: [
      [1, 0, 8], [2, 0, 4],
      [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2],
      [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1],
    ],
  },
  'ed-atkinson': {
    divisor: 8,
    offsets: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]],
  },
  'ed-burkes': {
    divisor: 32,
    offsets: [
      [1, 0, 8], [2, 0, 4],
      [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2],
    ],
  },
  'ed-sierra': {
    divisor: 32,
    offsets: [
      [1, 0, 5], [2, 0, 3],
      [-2, 1, 2], [-1, 1, 4], [0, 1, 5], [1, 1, 4], [2, 1, 2],
      [-1, 2, 2], [0, 2, 3], [1, 2, 2],
    ],
  },
  'ed-sierra-two-row': {
    divisor: 16,
    offsets: [
      [1, 0, 4], [2, 0, 3],
      [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1],
    ],
  },
  'ed-sierra-lite': {
    divisor: 4,
    offsets: [[1, 0, 2], [-1, 1, 1], [0, 1, 1]],
  },
  'ed-fan': {
    divisor: 16,
    offsets: [[1, 0, 7], [-2, 1, 1], [-1, 1, 3], [0, 1, 5]],
  },
  'ed-shiau-fan-1': {
    divisor: 8,
    offsets: [[1, 0, 4], [-2, 1, 1], [-1, 1, 1], [0, 1, 2]],
  },
  'ed-shiau-fan-2': {
    divisor: 16,
    offsets: [[1, 0, 8], [-3, 1, 1], [-2, 1, 1], [-1, 1, 2], [0, 1, 4]],
  },
  'ed-stevenson-arce': {
    divisor: 200,
    offsets: [
      [2, 0, 32],
      [-3, 1, 12], [-1, 1, 26], [1, 1, 30], [3, 1, 16],
      [-2, 2, 12], [0, 2, 26], [2, 2, 12],
      [-3, 3, 5], [-1, 3, 12], [1, 3, 12], [3, 3, 5],
    ],
  },
  'ed-false-floyd': {
    divisor: 8,
    offsets: [[1, 0, 3], [0, 1, 3], [1, 1, 2]],
  },
  'ed-ostromoukhov': {
    divisor: 16,
    offsets: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]],
  },
  'ed-noise-diffusion': {
    divisor: 10,
    offsets: [[1, 0, 4], [-1, 1, 2], [0, 1, 3], [1, 1, 1]],
  },
};

export interface ErrorDiffusionOptions {
  effectId: string;
  scale: number;
  strength: number; // 0..1.5
  threshold: number; // 0..255
  brightness: number; // -100..100
  contrast: number; // -100..100
  gamma: number; // 0.3..3
  noise: number; // 0..60
  levels: number; // 2..16
  colorMode: 'palette' | 'grayscale' | 'rgb' | 'mono';
  serpentine: boolean;
  seed: number;
}

export function applyErrorDiffusion(
  src: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RGB[],
  opts: ErrorDiffusionOptions
): Uint8ClampedArray {
  const kernel = ERROR_DIFFUSION_KERNELS[opts.effectId] ?? ERROR_DIFFUSION_KERNELS['ed-floyd-steinberg'];
  const scale = Math.max(1, Math.round(opts.scale));
  const sw = Math.max(1, Math.ceil(width / scale));
  const sh = Math.max(1, Math.ceil(height / scale));

  // Downsample into float RGB working buffer (cell-averaged for clean dithering scale)
  const buf = new Float32Array(sw * sh * 3);
  const alphaBuf = new Uint8ClampedArray(sw * sh);
  const rand = mulberry32(opts.seed | 0);
  const noiseAmp = opts.noise;
  const bias = (128 - opts.threshold) * 0.85;
  const isMono = opts.colorMode === 'mono';
  const isGray = opts.colorMode === 'grayscale';
  const isPalette = opts.colorMode === 'palette';

  for (let sy = 0; sy < sh; sy++) {
    const y0 = sy * scale;
    const y1 = Math.min(height, y0 + scale);
    for (let sx = 0; sx < sw; sx++) {
      const x0 = sx * scale;
      const x1 = Math.min(width, x0 + scale);
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * width + x) * 4;
          r += src[i];
          g += src[i + 1];
          b += src[i + 2];
          a += src[i + 3];
          n++;
        }
      }
      r = adjustTone(r / n + bias, opts.brightness, opts.contrast, opts.gamma);
      g = adjustTone(g / n + bias, opts.brightness, opts.contrast, opts.gamma);
      b = adjustTone(b / n + bias, opts.brightness, opts.contrast, opts.gamma);
      if (noiseAmp > 0) {
        const j = (rand() - 0.5) * 2 * noiseAmp;
        r = clamp(r + j, 0, 255);
        g = clamp(g + j, 0, 255);
        b = clamp(b + j, 0, 255);
      }
      if (isMono || isGray) {
        const l = luminance(r, g, b);
        r = l; g = l; b = l;
      }
      const idx = (sy * sw + sx) * 3;
      buf[idx] = r;
      buf[idx + 1] = g;
      buf[idx + 2] = b;
      alphaBuf[sy * sw + sx] = Math.round(a / n);
    }
  }

  const strength = opts.strength;
  const invDiv = 1 / kernel.divisor;
  const isOstromoukhov = opts.effectId === 'ed-ostromoukhov';
  const isVariableNoise = opts.effectId === 'ed-noise-diffusion';
  const levels = Math.max(2, Math.round(opts.levels));
  const useSerpentine = opts.serpentine || isOstromoukhov;

  // Diffuse errors row by row
  for (let y = 0; y < sh; y++) {
    const rev = useSerpentine && (y & 1) === 1;
    const xStart = rev ? sw - 1 : 0;
    const xEnd = rev ? -1 : sw;
    const xStep = rev ? -1 : 1;

    for (let x = xStart; x !== xEnd; x += xStep) {
      const idx = (y * sw + x) * 3;
      const oldR = buf[idx];
      const oldG = buf[idx + 1];
      const oldB = buf[idx + 2];

      let newR: number, newG: number, newB: number;
      if (isPalette) {
        const c = nearestPaletteColor(oldR, oldG, oldB, palette);
        newR = c.r;
        newG = c.g;
        newB = c.b;
      } else if (isMono) {
        const v = luminance(oldR, oldG, oldB) >= 128 ? 255 : 0;
        newR = v; newG = v; newB = v;
      } else if (isGray) {
        const v = quantizeChannel(luminance(oldR, oldG, oldB), levels);
        newR = v; newG = v; newB = v;
      } else {
        newR = quantizeChannel(oldR, levels);
        newG = quantizeChannel(oldG, levels);
        newB = quantizeChannel(oldB, levels);
      }

      buf[idx] = newR;
      buf[idx + 1] = newG;
      buf[idx + 2] = newB;

      const errR = (oldR - newR) * strength;
      const errG = (oldG - newG) * strength;
      const errB = (oldB - newB) * strength;

      if (isOstromoukhov) {
        // Tone-dependent weight modulation (eliminates midtone worms)
        const lum = clamp(luminance(oldR, oldG, oldB), 0, 255) / 255;
        const mid = 1 - Math.abs(lum - 0.5) * 2;
        const wRight = (7 - mid * 1.5) / 16;
        const wDownLeft = (3 + mid * 1.2) / 16;
        const wDown = (5 - mid * 0.4) / 16;
        const wDownRight = (1 + mid * 0.7) / 16;
        const dirs: ReadonlyArray<readonly [number, number, number]> = [
          [1, 0, wRight], [-1, 1, wDownLeft], [0, 1, wDown], [1, 1, wDownRight],
        ];
        for (let k = 0; k < dirs.length; k++) {
          const nx = x + dirs[k][0] * xStep;
          const ny = y + dirs[k][1];
          if (nx < 0 || nx >= sw || ny < 0 || ny >= sh) continue;
          const w = dirs[k][2];
          const nIdx = (ny * sw + nx) * 3;
          buf[nIdx] += errR * w;
          buf[nIdx + 1] += errG * w;
          buf[nIdx + 2] += errB * w;
        }
        continue;
      }

      const jitter = isVariableNoise ? 0.7 + rand() * 0.6 : 1;
      for (let k = 0; k < kernel.offsets.length; k++) {
        const off = kernel.offsets[k];
        const nx = x + off[0] * xStep;
        const ny = y + off[1];
        if (nx < 0 || nx >= sw || ny < 0 || ny >= sh) continue;
        const w = off[2] * invDiv * jitter;
        const nIdx = (ny * sw + nx) * 3;
        buf[nIdx] += errR * w;
        buf[nIdx + 1] += errG * w;
        buf[nIdx + 2] += errB * w;
      }
    }
  }

  // Upsample back with crisp nearest-neighbor scaling
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(sh - 1, Math.floor(y / scale));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(sw - 1, Math.floor(x / scale));
      const si = (sy * sw + sx) * 3;
      const oi = (y * width + x) * 4;
      out[oi] = clampByte(buf[si]);
      out[oi + 1] = clampByte(buf[si + 1]);
      out[oi + 2] = clampByte(buf[si + 2]);
      out[oi + 3] = alphaBuf[sy * sw + sx];
    }
  }
  return out;
}
