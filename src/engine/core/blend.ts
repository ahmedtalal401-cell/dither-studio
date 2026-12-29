import type { BlendMode } from '../../types/studio';
import { clampByte } from './color';

function blendChannel(base: number, top: number, mode: BlendMode): number {
  const a = base / 255;
  const b = top / 255;
  switch (mode) {
    case 'multiply':
      return a * b * 255;
    case 'screen':
      return (1 - (1 - a) * (1 - b)) * 255;
    case 'overlay':
      return (a < 0.5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b)) * 255;
    case 'darken':
      return Math.min(base, top);
    case 'lighten':
      return Math.max(base, top);
    case 'difference':
      return Math.abs(base - top);
    case 'exclusion':
      return (a + b - 2 * a * b) * 255;
    case 'add':
      return Math.min(255, base + top);
    case 'hardlight':
      return (b < 0.5 ? 2 * a * b : 1 - 2 * (1 - a) * (1 - b)) * 255;
    case 'normal':
    default:
      return top;
  }
}

export function compositeBuffers(
  base: Uint8ClampedArray,
  layer: Uint8ClampedArray,
  mode: BlendMode,
  opacity: number
): void {
  const op = Math.max(0, Math.min(1, opacity));
  if (op <= 0) return;

  if (mode === 'normal' && op >= 0.999) {
    base.set(layer);
    return;
  }

  const len = base.length;
  for (let i = 0; i < len; i += 4) {
    const ba = base[i + 3];
    const la = layer[i + 3];
    if (la === 0) continue;

    if (mode === 'normal') {
      base[i] = clampByte(base[i] + (layer[i] - base[i]) * op);
      base[i + 1] = clampByte(base[i + 1] + (layer[i + 1] - base[i + 1]) * op);
      base[i + 2] = clampByte(base[i + 2] + (layer[i + 2] - base[i + 2]) * op);
      base[i + 3] = clampByte(ba + (la - ba) * op);
    } else {
      const rr = blendChannel(base[i], layer[i], mode);
      const rg = blendChannel(base[i + 1], layer[i + 1], mode);
      const rb = blendChannel(base[i + 2], layer[i + 2], mode);
      const eff = op * (la / 255);
      base[i] = clampByte(base[i] + (rr - base[i]) * eff);
      base[i + 1] = clampByte(base[i + 1] + (rg - base[i + 1]) * eff);
      base[i + 2] = clampByte(base[i + 2] + (rb - base[i + 2]) * eff);
      base[i + 3] = Math.max(ba, clampByte(la * op));
    }
  }
}
