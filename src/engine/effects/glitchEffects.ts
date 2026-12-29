import { clamp, clampByte, luminance, mulberry32, quantizeChannel } from '../core/color';

export function applyGlitchEffect(
  effectId: string,
  src: Uint8ClampedArray,
  width: number,
  height: number,
  params: Record<string, number | boolean | string>,
  time: number
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length);
  const intensity = Number(params.intensity ?? 0.5);
  const seed = Math.round(Number(params.seed ?? 1) + Math.floor(time * Number(params.speed ?? 0) * 12));
  const rand = mulberry32(seed * 7919 + 13);

  switch (effectId) {
    case 'gl-pixel-displacement': {
      const amount = Number(params.amount ?? 18) * intensity;
      const band = Math.max(1, Math.round(Number(params.bandSize ?? 6)));
      for (let y = 0; y < height; y += band) {
        const shift = Math.round((rand() - 0.5) * 2 * amount);
        const yEnd = Math.min(height, y + band);
        for (let yy = y; yy < yEnd; yy++) {
          for (let x = 0; x < width; x++) {
            const sx = ((x + shift) % width + width) % width;
            const si = (yy * width + sx) * 4;
            const oi = (yy * width + x) * 4;
            out[oi] = src[si];
            out[oi + 1] = src[si + 1];
            out[oi + 2] = src[si + 2];
            out[oi + 3] = src[si + 3];
          }
        }
      }
      return out;
    }

    case 'gl-h-tearing': {
      const tears = Math.max(1, Math.round(Number(params.tearCount ?? 14)));
      const maxShift = Math.round(Number(params.maxShift ?? 45) * intensity);
      out.set(src);
      for (let t = 0; t < tears; t++) {
        const y0 = Math.floor(rand() * height);
        const h = Math.max(2, Math.floor(rand() * (height * 0.08 + 4)));
        const shift = Math.round((rand() - 0.5) * 2 * maxShift);
        const yEnd = Math.min(height, y0 + h);
        for (let y = y0; y < yEnd; y++) {
          for (let x = 0; x < width; x++) {
            const sx = ((x + shift) % width + width) % width;
            const si = (y * width + sx) * 4;
            const oi = (y * width + x) * 4;
            out[oi] = src[si];
            out[oi + 1] = src[si + 1];
            out[oi + 2] = src[si + 2];
            out[oi + 3] = src[si + 3];
          }
        }
      }
      return out;
    }

    case 'gl-v-tearing': {
      const tears = Math.max(1, Math.round(Number(params.tearCount ?? 12)));
      const maxShift = Math.round(Number(params.maxShift ?? 40) * intensity);
      out.set(src);
      for (let t = 0; t < tears; t++) {
        const x0 = Math.floor(rand() * width);
        const w = Math.max(2, Math.floor(rand() * (width * 0.06 + 4)));
        const shift = Math.round((rand() - 0.5) * 2 * maxShift);
        const xEnd = Math.min(width, x0 + w);
        for (let x = x0; x < xEnd; x++) {
          for (let y = 0; y < height; y++) {
            const sy = ((y + shift) % height + height) % height;
            const si = (sy * width + x) * 4;
            const oi = (y * width + x) * 4;
            out[oi] = src[si];
            out[oi + 1] = src[si + 1];
            out[oi + 2] = src[si + 2];
            out[oi + 3] = src[si + 3];
          }
        }
      }
      return out;
    }

    case 'gl-block-shift': {
      const blockSize = Math.max(8, Math.round(Number(params.blockSize ?? 28)));
      const chance = Number(params.density ?? 0.35) * intensity;
      out.set(src);
      for (let by = 0; by < height; by += blockSize) {
        for (let bx = 0; bx < width; bx += blockSize) {
          if (rand() > chance) continue;
          const srcX = Math.floor(clamp(bx + (rand() - 0.5) * blockSize * 5, 0, Math.max(0, width - blockSize)));
          const srcY = Math.floor(clamp(by + (rand() - 0.5) * blockSize * 3, 0, Math.max(0, height - blockSize)));
          const bh = Math.min(blockSize, height - by, height - srcY);
          const bw = Math.min(blockSize, width - bx, width - srcX);
          for (let y = 0; y < bh; y++) {
            for (let x = 0; x < bw; x++) {
              const si = ((srcY + y) * width + (srcX + x)) * 4;
              const oi = ((by + y) * width + (bx + x)) * 4;
              out[oi] = src[si];
              out[oi + 1] = src[si + 1];
              out[oi + 2] = src[si + 2];
              out[oi + 3] = src[si + 3];
            }
          }
        }
      }
      return out;
    }

    case 'gl-random-corruption': {
      out.set(src);
      const count = Math.floor((width * height) * 0.015 * intensity);
      const streak = Math.max(1, Math.round(Number(params.streakLength ?? 6)));
      for (let i = 0; i < count; i++) {
        const y = Math.floor(rand() * height);
        const x = Math.floor(rand() * width);
        const mode = rand();
        const r = mode < 0.33 ? 255 : Math.floor(rand() * 255);
        const g = mode > 0.66 ? 255 : Math.floor(rand() * 255);
        const b = Math.floor(rand() * 255);
        const len = Math.min(width - x, 1 + Math.floor(rand() * streak));
        for (let k = 0; k < len; k++) {
          const oi = (y * width + x + k) * 4;
          out[oi] = r;
          out[oi + 1] = g;
          out[oi + 2] = b;
        }
      }
      return out;
    }

    case 'gl-rgb-split': {
      const rx = Math.round(Number(params.redX ?? 10) * intensity);
      const ry = Math.round(Number(params.redY ?? 0) * intensity);
      const bx = Math.round(Number(params.blueX ?? -10) * intensity);
      const by = Math.round(Number(params.blueY ?? 0) * intensity);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const srX = clamp(x + rx, 0, width - 1);
          const srY = clamp(y + ry, 0, height - 1);
          const sbX = clamp(x + bx, 0, width - 1);
          const sbY = clamp(y + by, 0, height - 1);
          const oi = (y * width + x) * 4;
          out[oi] = src[(srY * width + srX) * 4];
          out[oi + 1] = src[oi + 1];
          out[oi + 2] = src[(sbY * width + sbX) * 4 + 2];
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'gl-chromatic-aberration': {
      const strength = Number(params.strength ?? 14) * intensity;
      const cx = width * 0.5;
      const cy = height * 0.5;
      const maxD = Math.sqrt(cx * cx + cy * cy) || 1;
      for (let y = 0; y < height; y++) {
        const dy = y - cy;
        for (let x = 0; x < width; x++) {
          const dx = x - cx;
          const dist = Math.sqrt(dx * dx + dy * dy) / maxD;
          const shift = dist * dist * strength;
          const nx = dx / (Math.sqrt(dx * dx + dy * dy) || 1);
          const ny = dy / (Math.sqrt(dx * dx + dy * dy) || 1);
          const rX = Math.round(clamp(x + nx * shift, 0, width - 1));
          const rY = Math.round(clamp(y + ny * shift, 0, height - 1));
          const bX = Math.round(clamp(x - nx * shift, 0, width - 1));
          const bY = Math.round(clamp(y - ny * shift, 0, height - 1));
          const oi = (y * width + x) * 4;
          out[oi] = src[(rY * width + rX) * 4];
          out[oi + 1] = src[oi + 1];
          out[oi + 2] = src[(bY * width + bX) * 4 + 2];
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'gl-scanlines': {
      const spacing = Math.max(2, Math.round(Number(params.spacing ?? 4)));
      const thickness = clamp(Number(params.thickness ?? 0.5), 0.1, 0.9);
      const darken = Number(params.darkness ?? 0.55) * intensity;
      for (let y = 0; y < height; y++) {
        const phase = (y % spacing) / spacing;
        const factor = phase < thickness ? 1 - darken : 1 + darken * 0.1;
        for (let x = 0; x < width; x++) {
          const oi = (y * width + x) * 4;
          out[oi] = clampByte(src[oi] * factor);
          out[oi + 1] = clampByte(src[oi + 1] * factor);
          out[oi + 2] = clampByte(src[oi + 2] * factor);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'gl-digital-static': {
      const mono = Boolean(params.monochrome ?? false);
      const density = clamp(Number(params.density ?? 0.5) * intensity, 0, 1);
      for (let i = 0; i < src.length; i += 4) {
        if (rand() < density * 0.45) {
          if (mono) {
            const v = rand() > 0.5 ? 255 : 0;
            out[i] = v;
            out[i + 1] = v;
            out[i + 2] = v;
          } else {
            out[i] = Math.floor(rand() * 255);
            out[i + 1] = Math.floor(rand() * 255);
            out[i + 2] = Math.floor(rand() * 255);
          }
        } else {
          out[i] = src[i];
          out[i + 1] = src[i + 1];
          out[i + 2] = src[i + 2];
        }
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'gl-jpeg-artifact': {
      // Simulate heavy 8×8 macroblock chroma subsampling & quantization banding
      const block = Math.max(4, Math.round(Number(params.blockSize ?? 8)));
      const levels = Math.max(2, Math.round(18 - intensity * 14));
      for (let by = 0; by < height; by += block) {
        const yEnd = Math.min(height, by + block);
        for (let bx = 0; bx < width; bx += block) {
          const xEnd = Math.min(width, bx + block);
          let avgR = 0, avgG = 0, avgB = 0, n = 0;
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const i = (y * width + x) * 4;
              avgR += src[i];
              avgG += src[i + 1];
              avgB += src[i + 2];
              n++;
            }
          }
          avgR /= n; avgG /= n; avgB /= n;
          const jitter = rand() < 0.14 * intensity ? (rand() - 0.5) * 35 : 0;
          const qR = quantizeChannel(avgR + jitter, levels);
          const qG = quantizeChannel(avgG + jitter, levels);
          const qB = quantizeChannel(avgB - jitter, levels);
          for (let y = by; y < yEnd; y++) {
            for (let x = bx; x < xEnd; x++) {
              const i = (y * width + x) * 4;
              const mix = clamp(0.35 + intensity * 0.55, 0, 1);
              out[i] = clampByte(src[i] * (1 - mix) + qR * mix);
              out[i + 1] = clampByte(src[i + 1] * (1 - mix) + qG * mix);
              out[i + 2] = clampByte(src[i + 2] * (1 - mix) + qB * mix);
              out[i + 3] = src[i + 3];
            }
          }
        }
      }
      return out;
    }

    case 'gl-pixel-sorting': {
      const threshold = Number(params.threshold ?? 95);
      const direction = String(params.direction ?? 'horizontal');
      const maxSpan = Math.max(8, Math.round(Number(params.maxSpan ?? 140) * Math.max(0.2, intensity)));
      out.set(src);

      const sortSpan = (indices: number[]) => {
        if (indices.length < 2) return;
        const pixels = indices.map((i) => ({
          r: src[i],
          g: src[i + 1],
          b: src[i + 2],
          a: src[i + 3],
          l: luminance(src[i], src[i + 1], src[i + 2]),
        }));
        pixels.sort((a, b) => a.l - b.l);
        for (let k = 0; k < indices.length; k++) {
          const i = indices[k];
          out[i] = pixels[k].r;
          out[i + 1] = pixels[k].g;
          out[i + 2] = pixels[k].b;
          out[i + 3] = pixels[k].a;
        }
      };

      if (direction === 'horizontal') {
        for (let y = 0; y < height; y++) {
          let span: number[] = [];
          for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 4;
            const lum = luminance(src[i], src[i + 1], src[i + 2]);
            if (lum >= threshold && span.length < maxSpan) {
              span.push(i);
            } else {
              if (span.length > 2) sortSpan(span);
              span = [];
            }
          }
          if (span.length > 2) sortSpan(span);
        }
      } else {
        for (let x = 0; x < width; x++) {
          let span: number[] = [];
          for (let y = 0; y < height; y++) {
            const i = (y * width + x) * 4;
            const lum = luminance(src[i], src[i + 1], src[i + 2]);
            if (lum >= threshold && span.length < maxSpan) {
              span.push(i);
            } else {
              if (span.length > 2) sortSpan(span);
              span = [];
            }
          }
          if (span.length > 2) sortSpan(span);
        }
      }
      return out;
    }

    case 'gl-bitcrush': {
      const levels = Math.max(2, Math.round(Number(params.levels ?? 4)));
      const mask = 0xff << Math.round(clamp(intensity * 5, 0, 6));
      for (let i = 0; i < src.length; i += 4) {
        const r = src[i] & mask;
        const g = src[i + 1] & mask;
        const b = src[i + 2] & mask;
        out[i] = quantizeChannel(r, levels);
        out[i + 1] = quantizeChannel(g, levels);
        out[i + 2] = quantizeChannel(b, levels);
        out[i + 3] = src[i + 3];
      }
      return out;
    }

    case 'gl-wave-warp': {
      const amp = Number(params.amplitude ?? 18) * intensity;
      const freq = Number(params.frequency ?? 0.04);
      const phase = Number(params.phase ?? 0) + time * Number(params.speed ?? 0) * 3;
      const axis = String(params.axis ?? 'horizontal');
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          let sx = x;
          let sy = y;
          if (axis === 'horizontal') {
            sx = Math.round(x + Math.sin(y * freq + phase) * amp);
          } else if (axis === 'vertical') {
            sy = Math.round(y + Math.sin(x * freq + phase) * amp);
          } else {
            sx = Math.round(x + Math.sin(y * freq + phase) * amp);
            sy = Math.round(y + Math.cos(x * freq + phase) * amp * 0.6);
          }
          sx = ((sx % width) + width) % width;
          sy = ((sy % height) + height) % height;
          const si = (sy * width + sx) * 4;
          const oi = (y * width + x) * 4;
          out[oi] = src[si];
          out[oi + 1] = src[si + 1];
          out[oi + 2] = src[si + 2];
          out[oi + 3] = src[si + 3];
        }
      }
      return out;
    }

    case 'gl-broken-grid': {
      const cell = Math.max(8, Math.round(Number(params.cellSize ?? 32)));
      for (let cy = 0; cy < height; cy += cell) {
        const yEnd = Math.min(height, cy + cell);
        for (let cx = 0; cx < width; cx += cell) {
          const xEnd = Math.min(width, cx + cell);
          const skip = rand() < 0.18 * intensity;
          const ox = Math.round((rand() - 0.5) * cell * 0.8 * intensity);
          const oy = Math.round((rand() - 0.5) * cell * 0.8 * intensity);
          const invertCell = rand() < 0.1 * intensity;
          for (let y = cy; y < yEnd; y++) {
            for (let x = cx; x < xEnd; x++) {
              const oi = (y * width + x) * 4;
              if (skip) {
                out[oi] = 12;
                out[oi + 1] = 12;
                out[oi + 2] = 14;
                out[oi + 3] = src[oi + 3];
                continue;
              }
              const sx = ((x + ox) % width + width) % width;
              const sy = ((y + oy) % height + height) % height;
              const si = (sy * width + sx) * 4;
              out[oi] = invertCell ? 255 - src[si] : src[si];
              out[oi + 1] = invertCell ? 255 - src[si + 1] : src[si + 1];
              out[oi + 2] = invertCell ? 255 - src[si + 2] : src[si + 2];
              out[oi + 3] = src[si + 3];
            }
          }
        }
      }
      return out;
    }

    case 'gl-signal-interference': {
      const freq = Number(params.frequency ?? 0.25);
      const drift = time * 14;
      for (let y = 0; y < height; y++) {
        const wave = Math.sin(y * freq + drift) * 0.5 + 0.5;
        const rowShift = Math.round(Math.sin(y * 0.08 + drift * 0.5) * 14 * intensity * (rand() < 0.2 ? 1.8 : 0.4));
        const mod = 1 - intensity * 0.45 * wave;
        for (let x = 0; x < width; x++) {
          const sx = ((x + rowShift) % width + width) % width;
          const si = (y * width + sx) * 4;
          const oi = (y * width + x) * 4;
          const bar = Math.sin((x + y * 0.4) * 0.12 + drift) > 0.75 ? 18 * intensity : 0;
          out[oi] = clampByte(src[si] * mod + bar);
          out[oi + 1] = clampByte(src[si + 1] * mod + bar * 0.7);
          out[oi + 2] = clampByte(src[si + 2] * mod + bar * 1.2);
          out[oi + 3] = src[si + 3];
        }
      }
      return out;
    }

    case 'gl-channel-offset': {
      const rx = Math.round(Number(params.redX ?? 8) * intensity);
      const gx = Math.round(Number(params.greenX ?? 0) * intensity);
      const bx = Math.round(Number(params.blueX ?? -8) * intensity);
      const gy = Math.round(Number(params.greenY ?? 4) * intensity);
      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const oi = (y * width + x) * 4;
          const rIdx = (y * width + (((x + rx) % width) + width) % width) * 4;
          const gIdx = ((((y + gy) % height) + height) % height * width + (((x + gx) % width) + width) % width) * 4;
          const bIdx = (y * width + (((x + bx) % width) + width) % width) * 4;
          out[oi] = src[rIdx];
          out[oi + 1] = src[gIdx + 1];
          out[oi + 2] = src[bIdx + 2];
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    case 'gl-mirror-tear': {
      const bands = Math.max(2, Math.round(Number(params.bands ?? 6)));
      const bandH = Math.ceil(height / bands);
      for (let y = 0; y < height; y++) {
        const bIdx = Math.floor(y / bandH);
        const flip = (bIdx & 1) === 1 && rand() < 0.99;
        for (let x = 0; x < width; x++) {
          const sx = flip && intensity > 0.15 ? width - 1 - x : x;
          const si = (y * width + sx) * 4;
          const oi = (y * width + x) * 4;
          out[oi] = Math.round(src[oi] * (1 - intensity) + src[si] * intensity);
          out[oi + 1] = Math.round(src[oi + 1] * (1 - intensity) + src[si + 1] * intensity);
          out[oi + 2] = Math.round(src[oi + 2] * (1 - intensity) + src[si + 2] * intensity);
          out[oi + 3] = src[oi + 3];
        }
      }
      return out;
    }

    default:
      out.set(src);
      return out;
  }
}
