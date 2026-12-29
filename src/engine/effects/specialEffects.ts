import {
  type RGB,
  clamp,
  clampByte,
  hexToRgb,
  luminance,
  mulberry32,
  nearestPaletteColor,
  quantizeChannel,
  rgbToCmyk,
} from '../core/color';

/** Separable fast box blur helper for glow, bloom, and softening. */
function boxBlur(src: Float32Array, width: number, height: number, radius: number): Float32Array {
  const r = Math.max(1, Math.round(radius));
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const inv = 1 / (r * 2 + 1);

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    let sr = 0, sg = 0, sb = 0;
    const row = y * width;
    for (let k = -r; k <= r; k++) {
      const cx = clamp(k, 0, width - 1);
      const i = (row + cx) * 3;
      sr += src[i]; sg += src[i + 1]; sb += src[i + 2];
    }
    for (let x = 0; x < width; x++) {
      const oi = (row + x) * 3;
      tmp[oi] = sr * inv;
      tmp[oi + 1] = sg * inv;
      tmp[oi + 2] = sb * inv;
      const xOut = clamp(x - r, 0, width - 1);
      const xIn = clamp(x + r + 1, 0, width - 1);
      const iOut = (row + xOut) * 3;
      const iIn = (row + xIn) * 3;
      sr += src[iIn] - src[iOut];
      sg += src[iIn + 1] - src[iOut + 1];
      sb += src[iIn + 2] - src[iOut + 2];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sr = 0, sg = 0, sb = 0;
    for (let k = -r; k <= r; k++) {
      const cy = clamp(k, 0, height - 1);
      const i = (cy * width + x) * 3;
      sr += tmp[i]; sg += tmp[i + 1]; sb += tmp[i + 2];
    }
    for (let y = 0; y < height; y++) {
      const oi = (y * width + x) * 3;
      out[oi] = sr * inv;
      out[oi + 1] = sg * inv;
      out[oi + 2] = sb * inv;
      const yOut = clamp(y - r, 0, height - 1);
      const yIn = clamp(y + r + 1, 0, height - 1);
      const iOut = (yOut * width + x) * 3;
      const iIn = (yIn * width + x) * 3;
      sr += tmp[iIn] - tmp[iOut];
      sg += tmp[iIn + 1] - tmp[iOut + 1];
      sb += tmp[iIn + 2] - tmp[iOut + 2];
    }
  }
  return out;
}

export function applySpecialEffect(
  effectId: string,
  src: Uint8ClampedArray,
  width: number,
  height: number,
  palette: RGB[],
  params: Record<string, number | boolean | string>,
  time: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);

  switch (effectId) {
    case 'sp-radiant-glow': {
      // Multi-radius luminance-thresholded halation glow (Epsilon-style original)
      const threshold = Number(params.threshold ?? 135);
      const radius = Math.max(2, Math.round(Number(params.radius ?? 10)));
      const strength = Number(params.strength ?? 1.2);
      const tint = hexToRgb(String(params.tint ?? '#ffffff'));
      const tintMix = Number(params.tintAmount ?? 0.25);

      const hi = new Float32Array(width * height * 3);
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        const lum = luminance(src[i], src[i + 1], src[i + 2]);
        const w = clamp((lum - threshold) / Math.max(1, 255 - threshold), 0, 1);
        hi[j] = src[i] * w;
        hi[j + 1] = src[i + 1] * w;
        hi[j + 2] = src[i + 2] * w;
      }
      const b1 = boxBlur(hi, width, height, radius);
      const b2 = boxBlur(b1, width, height, Math.max(2, Math.round(radius * 0.6)));
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        const gr = (b1[j] * 0.55 + b2[j] * 0.45);
        const gg = (b1[j + 1] * 0.55 + b2[j + 1] * 0.45);
        const gb = (b1[j + 2] * 0.55 + b2[j + 2] * 0.45);
        const lumG = luminance(gr, gg, gb);
        const fr = gr * (1 - tintMix) + (tint.r * (lumG / 255)) * tintMix;
        const fg = gg * (1 - tintMix) + (tint.g * (lumG / 255)) * tintMix;
        const fb = gb * (1 - tintMix) + (tint.b * (lumG / 255)) * tintMix;
        out[i] = clampByte(src[i] + fr * strength);
        out[i + 1] = clampByte(src[i + 1] + fg * strength);
        out[i + 2] = clampByte(src[i + 2] + fb * strength);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-bloom': {
      const radius = Math.max(1, Math.round(Number(params.radius ?? 6)));
      const strength = Number(params.strength ?? 0.75);
      const buf = new Float32Array(width * height * 3);
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        buf[j] = src[i];
        buf[j + 1] = src[i + 1];
        buf[j + 2] = src[i + 2];
      }
      const blurred = boxBlur(buf, width, height, radius);
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        // Screen blend
        const br = 1 - (1 - src[i] / 255) * (1 - clamp(blurred[j] * strength, 0, 255) / 255);
        const bg = 1 - (1 - src[i + 1] / 255) * (1 - clamp(blurred[j + 1] * strength, 0, 255) / 255);
        const bb = 1 - (1 - src[i + 2] / 255) * (1 - clamp(blurred[j + 2] * strength, 0, 255) / 255);
        out[i] = clampByte(br * 255);
        out[i + 1] = clampByte(bg * 255);
        out[i + 2] = clampByte(bb * 255);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-sobel-edge': {
      const strength = Number(params.strength ?? 1.4);
      const invert = Boolean(params.invert ?? false);
      const threshold = Number(params.threshold ?? 0);
      const gray = new Float32Array(width * height);
      for (let i = 0, p = 0; i < src.length; i += 4, p++) {
        gray[p] = luminance(src[i], src[i + 1], src[i + 2]);
      }
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(width - 1, x + 1);
          const ym = Math.max(0, y - 1);
          const yp = Math.min(height - 1, y + 1);
          const gx =
            -gray[ym * width + xm] + gray[ym * width + xp] -
            2 * gray[y * width + xm] + 2 * gray[y * width + xp] -
            gray[yp * width + xm] + gray[yp * width + xp];
          const gy =
            -gray[ym * width + xm] - 2 * gray[ym * width + x] - gray[ym * width + xp] +
            gray[yp * width + xm] + 2 * gray[yp * width + x] + gray[yp * width + xp];
          let mag = Math.sqrt(gx * gx + gy * gy) * strength;
          if (threshold > 0) mag = mag >= threshold ? 255 : 0;
          const v = invert ? 255 - clampByte(mag) : clampByte(mag);
          const oi = (y * width + x) * 4;
          out[oi] = v;
          out[oi + 1] = v;
          out[oi + 2] = v;
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'sp-posterize': {
      const levels = Math.max(2, Math.round(Number(params.levels ?? 4)));
      const gray = Boolean(params.grayscale ?? false);
      for (let i = 0; i < src.length; i += 4) {
        if (gray) {
          const v = quantizeChannel(luminance(src[i], src[i + 1], src[i + 2]), levels);
          out[i] = v; out[i + 1] = v; out[i + 2] = v;
        } else {
          out[i] = quantizeChannel(src[i], levels);
          out[i + 1] = quantizeChannel(src[i + 1], levels);
          out[i + 2] = quantizeChannel(src[i + 2], levels);
        }
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-threshold': {
      const t = Number(params.threshold ?? 128);
      const invert = Boolean(params.invert ?? false);
      const fg = hexToRgb(String(params.foreground ?? '#f4f4f5'));
      const bg = hexToRgb(String(params.background ?? '#0d0e11'));
      for (let i = 0; i < src.length; i += 4) {
        const lum = luminance(src[i], src[i + 1], src[i + 2]);
        const hit = invert ? lum < t : lum >= t;
        const c = hit ? fg : bg;
        out[i] = c.r;
        out[i + 1] = c.g;
        out[i + 2] = c.b;
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-invert': {
      const amount = Number(params.amount ?? 1);
      for (let i = 0; i < src.length; i += 4) {
        out[i] = clampByte(src[i] + (255 - 2 * src[i]) * amount);
        out[i + 1] = clampByte(src[i + 1] + (255 - 2 * src[i + 1]) * amount);
        out[i + 2] = clampByte(src[i + 2] + (255 - 2 * src[i + 2]) * amount);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-emboss': {
      const strength = Number(params.strength ?? 1.2);
      const bias = Number(params.bias ?? 128);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const xm = Math.max(0, x - 1);
          const xp = Math.min(width - 1, x + 1);
          const ym = Math.max(0, y - 1);
          const yp = Math.min(height - 1, y + 1);
          const i1 = (ym * width + xm) * 4;
          const i2 = (yp * width + xp) * 4;
          const oi = (y * width + x) * 4;
          out[oi] = clampByte(bias + (src[i2] - src[i1]) * strength);
          out[oi + 1] = clampByte(bias + (src[i2 + 1] - src[i1 + 1]) * strength);
          out[oi + 2] = clampByte(bias + (src[i2 + 2] - src[i1 + 2]) * strength);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'sp-sharpen': {
      const amount = Number(params.amount ?? 1.0);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const oi = (y * width + x) * 4;
          const up = (Math.max(0, y - 1) * width + x) * 4;
          const dn = (Math.min(height - 1, y + 1) * width + x) * 4;
          const lt = (y * width + Math.max(0, x - 1)) * 4;
          const rt = (y * width + Math.min(width - 1, x + 1)) * 4;
          for (let c = 0; c < 3; c++) {
            const blur = (src[up + c] + src[dn + c] + src[lt + c] + src[rt + c]) * 0.25;
            out[oi + c] = clampByte(src[oi + c] + (src[oi + c] - blur) * amount * 1.4);
          }
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'sp-soften': {
      const radius = Math.max(1, Math.round(Number(params.radius ?? 3)));
      const buf = new Float32Array(width * height * 3);
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        buf[j] = src[i]; buf[j + 1] = src[i + 1]; buf[j + 2] = src[i + 2];
      }
      const blurred = boxBlur(buf, width, height, radius);
      for (let i = 0, j = 0; i < src.length; i += 4, j += 3) {
        out[i] = clampByte(blurred[j]);
        out[i + 1] = clampByte(blurred[j + 1]);
        out[i + 2] = clampByte(blurred[j + 2]);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-film-grain': {
      const amount = Number(params.amount ?? 26);
      const rand = mulberry32(Math.round(Number(params.seed ?? 7) + time * 24));
      for (let i = 0; i < src.length; i += 4) {
        const g = (rand() + rand() - 1) * amount;
        out[i] = clampByte(src[i] + g);
        out[i + 1] = clampByte(src[i + 1] + g);
        out[i + 2] = clampByte(src[i + 2] + g);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-vintage-noise': {
      const amount = Number(params.amount ?? 32);
      const colored = Boolean(params.colored ?? true);
      const rand = mulberry32(Math.round(Number(params.seed ?? 3) + time * 15));
      for (let i = 0; i < src.length; i += 4) {
        if (colored) {
          out[i] = clampByte(src[i] + (rand() - 0.5) * amount * 2);
          out[i + 1] = clampByte(src[i + 1] + (rand() - 0.5) * amount * 2);
          out[i + 2] = clampByte(src[i + 2] + (rand() - 0.5) * amount * 2);
        } else {
          const n = (rand() - 0.5) * amount * 2;
          out[i] = clampByte(src[i] + n);
          out[i + 1] = clampByte(src[i + 1] + n);
          out[i + 2] = clampByte(src[i + 2] + n);
        }
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-pixelate': {
      const size = Math.max(2, Math.round(Number(params.blockSize ?? 8)));
      for (let by = 0; by < height; by += size) {
        const yEnd = Math.min(height, by + size);
        for (let bx = 0; bx < width; bx += size) {
          const xEnd = Math.min(width, bx + size);
          let r = 0, g = 0, b = 0, a = 0, n = 0;
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const i = (y * width + x) * 4;
              r += src[i]; g += src[i + 1]; b += src[i + 2]; a += src[i + 3];
              n++;
            }
          }
          r = Math.round(r / n); g = Math.round(g / n); b = Math.round(b / n); a = Math.round(a / n);
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const i = (y * width + x) * 4;
              out[i] = r; out[i + 1] = g; out[i + 2] = b; out[i + 3] = a;
            }
          }
        }
      }
      return out;
    }

    case 'sp-duotone': {
      const dark = hexToRgb(String(params.shadowColor ?? '#111827'));
      const light = hexToRgb(String(params.highlightColor ?? '#f97316'));
      const contrast = Number(params.contrast ?? 1.15);
      for (let i = 0; i < src.length; i += 4) {
        let t = luminance(src[i], src[i + 1], src[i + 2]) / 255;
        t = clamp((t - 0.5) * contrast + 0.5, 0, 1);
        out[i] = clampByte(dark.r + (light.r - dark.r) * t);
        out[i + 1] = clampByte(dark.g + (light.g - dark.g) * t);
        out[i + 2] = clampByte(dark.b + (light.b - dark.b) * t);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-solarize': {
      const t = Number(params.threshold ?? 128);
      for (let i = 0; i < src.length; i += 4) {
        out[i] = src[i] > t ? 255 - src[i] : src[i];
        out[i + 1] = src[i + 1] > t ? 255 - src[i + 1] : src[i + 1];
        out[i + 2] = src[i + 2] > t ? 255 - src[i + 2] : src[i + 2];
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'sp-vignette': {
      const strength = Number(params.strength ?? 0.55);
      const softness = Math.max(0.1, Number(params.softness ?? 0.55));
      const cx = width * 0.5;
      const cy = height * 0.5;
      for (let y = 0; y < height; y++) {
        const ny = (y - cy) / cy;
        for (let x = 0; x < width; x++) {
          const nx = (x - cx) / cx;
          const d = Math.sqrt(nx * nx + ny * ny) * 0.72;
          const vig = 1 - clamp((d - (1 - softness)) / softness, 0, 1) * strength;
          const oi = (y * width + x) * 4;
          out[oi] = clampByte(src[oi] * vig);
          out[oi + 1] = clampByte(src[oi + 1] * vig);
          out[oi + 2] = clampByte(src[oi + 2] * vig);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'sp-radial-mod': {
      const freq = Number(params.frequency ?? 0.14);
      const amp = Number(params.amplitude ?? 42);
      const cx = width * 0.5;
      const cy = height * 0.5;
      const phase = time * 4;
      for (let y = 0; y < height; y++) {
        const dy = y - cy;
        for (let x = 0; x < width; x++) {
          const dx = x - cx;
          const d = Math.sqrt(dx * dx + dy * dy);
          const m = Math.sin(d * freq - phase) * amp;
          const oi = (y * width + x) * 4;
          out[oi] = clampByte(src[oi] + m);
          out[oi + 1] = clampByte(src[oi + 1] + m);
          out[oi + 2] = clampByte(src[oi + 2] + m);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    // Dedicated Print / Color / Temporal modules
    case 'col-cmyk-halftone': {
      const freq = Math.max(2, Number(params.dotSize ?? 6));
      const inv = 1 / freq;
      const cAngle = (Number(params.cyanAngle ?? 15) * Math.PI) / 180;
      const mAngle = (Number(params.magentaAngle ?? 75) * Math.PI) / 180;
      const yAngle = (Number(params.yellowAngle ?? 0) * Math.PI) / 180;
      const kAngle = (Number(params.blackAngle ?? 45) * Math.PI) / 180;
      const reg = Number(params.registration ?? 0);
      const dotScale = Number(params.inkGain ?? 1.05);
      const paper = hexToRgb(String(params.paperColor ?? '#f6f2e8'));
      const shape = String(params.dotShape ?? 'circle');

      const screenVal = (x: number, y: number, ang: number, ox: number, oy: number) => {
        const u = ((x + ox) * Math.cos(ang) - (y + oy) * Math.sin(ang)) * inv;
        const v = ((x + ox) * Math.sin(ang) + (y + oy) * Math.cos(ang)) * inv;
        const fu = ((u % 1) + 1) % 1 - 0.5;
        const fv = ((v % 1) + 1) % 1 - 0.5;
        if (shape === 'diamond') return (Math.abs(fu) + Math.abs(fv)) * 1.05;
        if (shape === 'square') return Math.max(Math.abs(fu), Math.abs(fv)) * 2;
        return Math.sqrt(fu * fu + fv * fv) * 1.45;
      };

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const oi = (y * width + x) * 4;
          const [c, m, yv, k] = rgbToCmyk(src[oi], src[oi + 1], src[oi + 2]);
          const dc = clamp((c * dotScale - screenVal(x, y, cAngle, reg, 0)) / 0.12 + 0.5, 0, 1);
          const dm = clamp((m * dotScale - screenVal(x, y, mAngle, -reg, reg * 0.5)) / 0.12 + 0.5, 0, 1);
          const dy = clamp((yv * dotScale - screenVal(x, y, yAngle, 0, -reg)) / 0.12 + 0.5, 0, 1);
          const dk = clamp((k * dotScale - screenVal(x, y, kAngle, 0, 0)) / 0.12 + 0.5, 0, 1);

          // Subtractive CMYK ink over paper simulation
          const r = paper.r * (1 - dc * 0.92) * (1 - dm * 0.08) * (1 - dk * 0.94);
          const g = paper.g * (1 - dm * 0.92) * (1 - dy * 0.06) * (1 - dk * 0.94);
          const b = paper.b * (1 - dy * 0.92) * (1 - dc * 0.08) * (1 - dk * 0.94);
          out[oi] = clampByte(r);
          out[oi + 1] = clampByte(g);
          out[oi + 2] = clampByte(b);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'col-palette-map': {
      const grayFirst = Boolean(params.grayscale ?? false);
      const strength = clamp(Number(params.strength ?? 1), 0, 1);
      for (let i = 0; i < src.length; i += 4) {
        let r = src[i], g = src[i + 1], b = src[i + 2];
        if (grayFirst) {
          const l = luminance(r, g, b);
          r = l; g = l; b = l;
        }
        const c = nearestPaletteColor(r, g, b, palette);
        out[i] = clampByte(src[i] + (c.r - src[i]) * strength);
        out[i + 1] = clampByte(src[i + 1] + (c.g - src[i + 1]) * strength);
        out[i + 2] = clampByte(src[i + 2] + (c.b - src[i + 2]) * strength);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'tmp-shimmer': {
      const freq = Number(params.frequency ?? 12);
      const scale = Math.max(1, Math.round(Number(params.scale ?? 2)));
      const amp = Number(params.amplitude ?? 48);
      const frameSeed = Math.floor(time * freq) + 1;
      const rand = mulberry32(frameSeed * 3571);
      for (let y = 0; y < height; y += scale) {
        const yEnd = Math.min(height, y + scale);
        for (let x = 0; x < width; x += scale) {
          const xEnd = Math.min(width, x + scale);
          const n = (rand() - 0.5) * amp * 2;
          for (let yy = y; yy < yEnd; yy++) {
            for (let xx = x; xx < xEnd; xx++) {
              const oi = (yy * width + xx) * 4;
              out[oi] = clampByte(src[oi] + n);
              out[oi + 1] = clampByte(src[oi + 1] + n);
              out[oi + 2] = clampByte(src[oi + 2] + n);
              out[oi + 3] = src[oi + 3];
            }
          }
        }
      }
      return out;
    }

    default:
      out.set(src);
      return out;
  }
}
