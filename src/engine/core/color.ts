export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function clampByte(v: number): number {
  return v <= 0 ? 0 : v >= 255 ? 255 : v | 0;
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return { r: 0, g: 0, b: 0 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clampByte(Math.round(n)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function luminance(r: number, g: number, b: number): number {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6;
  else if (max === gn) h = ((bn - rn) / d + 2) / 6;
  else h = ((rn - gn) / d + 4) / 6;
  return [h, s, l];
}

export function hslToRgb(h: number, s: number, l: number): RGB {
  if (s === 0) {
    const v = clampByte(Math.round(l * 255));
    return { r: v, g: v, b: v };
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: clampByte(Math.round(hue2rgb(p, q, h + 1 / 3) * 255)),
    g: clampByte(Math.round(hue2rgb(p, q, h) * 255)),
    b: clampByte(Math.round(hue2rgb(p, q, h - 1 / 3) * 255)),
  };
}

export function rgbToCmyk(r: number, g: number, b: number): [number, number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 0.9999) return [0, 0, 0, 1];
  const inv = 1 / (1 - k);
  return [(1 - rn - k) * inv, (1 - gn - k) * inv, (1 - bn - k) * inv, k];
}

export function paletteToRgbArray(hexColors: string[]): RGB[] {
  if (!hexColors.length) return [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }];
  return hexColors.map(hexToRgb);
}

/** Perceptually weighted squared color distance (redmean). */
export function colorDistSq(r1: number, g1: number, b1: number, r2: number, g2: number, b2: number): number {
  const rMean = (r1 + r2) * 0.5;
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  return (2 + rMean / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rMean) / 256) * db * db;
}

export function nearestPaletteColor(r: number, g: number, b: number, palette: RGB[]): RGB {
  let best = palette[0];
  let bestDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const p = palette[i];
    const d = colorDistSq(r, g, b, p.r, p.g, p.b);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function quantizeChannel(v: number, levels: number): number {
  if (levels <= 1) return v >= 128 ? 255 : 0;
  const step = 255 / (levels - 1);
  return clampByte(Math.round(Math.round(clamp(v, 0, 255) / step) * step));
}

export function adjustTone(
  v: number,
  brightness: number,
  contrast: number,
  gamma: number
): number {
  let x = v + brightness;
  const cf = (259 * (contrast + 255)) / (255 * (259 - contrast));
  x = cf * (x - 128) + 128;
  x = clamp(x, 0, 255);
  if (gamma !== 1 && gamma > 0.01) {
    x = 255 * Math.pow(x / 255, 1 / gamma);
  }
  return clamp(x, 0, 255);
}

/** Deterministic PRNG (Mulberry32) for reproducible noise & glitch effects. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface ExtractOptions {
  count: number;
  method: 'kmeans' | 'mediancut';
  minDistance: number;
  sortBy: 'luminance' | 'hue' | 'dominant';
}

/** Sample pixels evenly from ImageData for fast clustering. */
function samplePixels(data: Uint8ClampedArray, maxSamples = 6000): RGB[] {
  const totalPixels = Math.floor(data.length / 4);
  const step = Math.max(1, Math.floor(totalPixels / maxSamples));
  const samples: RGB[] = [];
  for (let i = 0; i < totalPixels; i += step) {
    const idx = i * 4;
    if (data[idx + 3] < 64) continue;
    samples.push({ r: data[idx], g: data[idx + 1], b: data[idx + 2] });
  }
  return samples.length ? samples : [{ r: 0, g: 0, b: 0 }, { r: 255, g: 255, b: 255 }];
}

function medianCut(pixels: RGB[], targetCount: number): RGB[] {
  let buckets: RGB[][] = [pixels.slice()];
  while (buckets.length < targetCount) {
    let splitIdx = -1;
    let maxRange = -1;
    let splitChannel: 'r' | 'g' | 'b' = 'r';

    for (let i = 0; i < buckets.length; i++) {
      const b = buckets[i];
      if (b.length < 2) continue;
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (let j = 0; j < b.length; j++) {
        const p = b[j];
        if (p.r < minR) minR = p.r;
        if (p.r > maxR) maxR = p.r;
        if (p.g < minG) minG = p.g;
        if (p.g > maxG) maxG = p.g;
        if (p.b < minB) minB = p.b;
        if (p.b > maxB) maxB = p.b;
      }
      const rRange = maxR - minR;
      const gRange = maxG - minG;
      const bRange = maxB - minB;
      const range = Math.max(rRange, gRange, bRange);
      if (range > maxRange) {
        maxRange = range;
        splitIdx = i;
        splitChannel = rRange >= gRange && rRange >= bRange ? 'r' : gRange >= bRange ? 'g' : 'b';
      }
    }

    if (splitIdx === -1 || maxRange === 0) break;
    const bucket = buckets.splice(splitIdx, 1)[0];
    bucket.sort((a, b) => a[splitChannel] - b[splitChannel]);
    const mid = bucket.length >> 1;
    buckets.push(bucket.slice(0, mid), bucket.slice(mid));
  }

  // Sort by bucket size (dominant first)
  buckets.sort((a, b) => b.length - a.length);
  return buckets.map((b) => {
    let r = 0, g = 0, bl = 0;
    for (let i = 0; i < b.length; i++) {
      r += b[i].r;
      g += b[i].g;
      bl += b[i].b;
    }
    const n = b.length || 1;
    return { r: Math.round(r / n), g: Math.round(g / n), b: Math.round(bl / n) };
  });
}

function kMeansExtract(pixels: RGB[], k: number): RGB[] {
  const rand = mulberry32(421337);
  const centroids: RGB[] = [];
  // K-means++ initialization
  centroids.push({ ...pixels[Math.floor(rand() * pixels.length)] });
  while (centroids.length < k && centroids.length < pixels.length) {
    const dists = new Float64Array(pixels.length);
    let sum = 0;
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let minD = Infinity;
      for (let c = 0; c < centroids.length; c++) {
        const d = colorDistSq(p.r, p.g, p.b, centroids[c].r, centroids[c].g, centroids[c].b);
        if (d < minD) minD = d;
      }
      dists[i] = minD;
      sum += minD;
    }
    if (sum <= 0) break;
    let target = rand() * sum;
    let chosen = 0;
    for (let i = 0; i < pixels.length; i++) {
      target -= dists[i];
      if (target <= 0) {
        chosen = i;
        break;
      }
    }
    centroids.push({ ...pixels[chosen] });
  }

  const count = centroids.length;
  const counts = new Int32Array(count);
  const sumR = new Float64Array(count);
  const sumG = new Float64Array(count);
  const sumB = new Float64Array(count);

  for (let iter = 0; iter < 10; iter++) {
    counts.fill(0);
    sumR.fill(0);
    sumG.fill(0);
    sumB.fill(0);
    for (let i = 0; i < pixels.length; i++) {
      const p = pixels[i];
      let best = 0;
      let bestD = Infinity;
      for (let c = 0; c < count; c++) {
        const d = colorDistSq(p.r, p.g, p.b, centroids[c].r, centroids[c].g, centroids[c].b);
        if (d < bestD) {
          bestD = d;
          best = c;
        }
      }
      counts[best]++;
      sumR[best] += p.r;
      sumG[best] += p.g;
      sumB[best] += p.b;
    }
    for (let c = 0; c < count; c++) {
      if (counts[c] > 0) {
        centroids[c] = {
          r: Math.round(sumR[c] / counts[c]),
          g: Math.round(sumG[c] / counts[c]),
          b: Math.round(sumB[c] / counts[c]),
        };
      }
    }
  }

  const paired = centroids.map((c, idx) => ({ c, weight: counts[idx] }));
  paired.sort((a, b) => b.weight - a.weight);
  return paired.map((p) => p.c);
}

export function extractPaletteFromImageData(imageData: ImageData, opts: ExtractOptions): string[] {
  const pixels = samplePixels(imageData.data);
  const raw = opts.method === 'mediancut'
    ? medianCut(pixels, opts.count)
    : kMeansExtract(pixels, opts.count);

  const filtered: RGB[] = [];
  const minDistSq = opts.minDistance * opts.minDistance * 8;
  for (const c of raw) {
    if (opts.minDistance <= 0 || filtered.every((f) => colorDistSq(c.r, c.g, c.b, f.r, f.g, f.b) >= minDistSq)) {
      filtered.push(c);
    }
  }

  const finalColors = filtered.length >= 2 ? filtered : raw;
  if (opts.sortBy === 'luminance') {
    finalColors.sort((a, b) => luminance(a.r, a.g, a.b) - luminance(b.r, b.g, b.b));
  } else if (opts.sortBy === 'hue') {
    finalColors.sort((a, b) => rgbToHsl(a.r, a.g, a.b)[0] - rgbToHsl(b.r, b.g, b.b)[0]);
  }
  return finalColors.map((c) => rgbToHex(c.r, c.g, c.b));
}

/** Generate a cohesive random palette. */
export function generateRandomPalette(count: number, seed = Date.now()): string[] {
  const rand = mulberry32(seed);
  const baseHue = rand();
  const scheme = Math.floor(rand() * 4);
  const colors: string[] = [];
  for (let i = 0; i < count; i++) {
    const t = count <= 1 ? 0 : i / (count - 1);
    let h = baseHue;
    if (scheme === 0) h = (baseHue + t * 0.18) % 1; // analogous
    else if (scheme === 1) h = (baseHue + (i % 2 === 0 ? 0 : 0.5) + t * 0.08) % 1; // complementary
    else if (scheme === 2) h = (baseHue + ((i % 3) / 3) + t * 0.05) % 1; // triadic
    else h = rand(); // bold mixed
    const s = 0.25 + rand() * 0.65;
    const l = 0.08 + t * 0.84;
    const rgb = hslToRgb(h, s, clamp(l, 0.04, 0.96));
    colors.push(rgbToHex(rgb.r, rgb.g, rgb.b));
  }
  return colors;
}
