import { luminance } from '../core/color';

export interface SvgVectorOptions {
  mode: 'spans' | 'contours';
  threshold: number; // 0..255
  invert: boolean;
  simplify: number; // RDP epsilon for contours (0..4)
  minPathSize: number; // drop tiny specks < N pixels/points
  foregroundColor: string;
  transparentBg: boolean;
  backgroundColor: string;
}

interface Pt {
  x: number;
  y: number;
}

function perpDist(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function rdp(pts: Pt[], epsilon: number): Pt[] {
  if (pts.length <= 2 || epsilon <= 0.01) return pts;
  let maxD = 0;
  let idx = 0;
  const end = pts.length - 1;
  for (let i = 1; i < end; i++) {
    const d = perpDist(pts[i], pts[0], pts[end]);
    if (d > maxD) {
      maxD = d;
      idx = i;
    }
  }
  if (maxD > epsilon) {
    const left = rdp(pts.slice(0, idx + 1), epsilon);
    const right = rdp(pts.slice(idx), epsilon);
    return left.slice(0, -1).concat(right);
  }
  return [pts[0], pts[end]];
}

/**
 * Genuine pixel-to-SVG vectorizer. Never embeds raster PNG/data-URI images.
 * - `spans`: merges consecutive dark pixels per row into crisp run-length vector subpaths (ideal for dithers).
 * - `contours`: extracts outer/inner boundary segments via marching squares, stitches closed loops,
 *   and simplifies with Ramer–Douglas–Peucker (ideal for print, vinyl cutting, and embroidery).
 */
export function vectorizeImageDataToSvg(
  imageData: ImageData,
  opts: SvgVectorOptions
): { svg: string; pathCount: number } {
  const { width, height, data } = imageData;
  const mask = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    if (data[i + 3] < 64) {
      mask[p] = 0;
      continue;
    }
    const lum = luminance(data[i], data[i + 1], data[i + 2]);
    const isInk = opts.invert ? lum >= opts.threshold : lum < opts.threshold;
    mask[p] = isInk ? 1 : 0;
  }

  const bgRect = opts.transparentBg
    ? ''
    : `<rect width="${width}" height="${height}" fill="${opts.backgroundColor}" />`;

  if (opts.mode === 'spans') {
    const parts: string[] = [];
    let count = 0;
    const minW = Math.max(1, Math.round(opts.minPathSize));
    for (let y = 0; y < height; y++) {
      const row = y * width;
      let x = 0;
      while (x < width) {
        if (mask[row + x] === 1) {
          const start = x;
          while (x < width && mask[row + x] === 1) x++;
          const run = x - start;
          if (run >= minW) {
            parts.push(`M${start},${y}h${run}v1h-${run}z`);
            count++;
          }
        } else {
          x++;
        }
      }
    }
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" shape-rendering="crispEdges">
  ${bgRect}
  <path d="${parts.join('')}" fill="${opts.foregroundColor}" />
</svg>`;
    return { svg, pathCount: count };
  }

  // Marching-squares edge segment extraction (boundary between 0 and 1 pixels)
  const key = (x: number, y: number) => `${x},${y}`;
  const adjacency = new Map<string, Pt[]>();
  const addEdge = (x1: number, y1: number, x2: number, y2: number) => {
    const k = key(x1, y1);
    let list = adjacency.get(k);
    if (!list) {
      list = [];
      adjacency.set(k, list);
    }
    list.push({ x: x2, y: y2 });
  };

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (mask[y * width + x] !== 1) continue;
      // Top edge
      if (y === 0 || mask[(y - 1) * width + x] === 0) addEdge(x, y, x + 1, y);
      // Right edge
      if (x === width - 1 || mask[y * width + (x + 1)] === 0) addEdge(x + 1, y, x + 1, y + 1);
      // Bottom edge
      if (y === height - 1 || mask[(y + 1) * width + x] === 0) addEdge(x + 1, y + 1, x, y + 1);
      // Left edge
      if (x === 0 || mask[y * width + (x - 1)] === 0) addEdge(x, y + 1, x, y);
    }
  }

  const loops: string[] = [];
  const minPts = Math.max(4, Math.round(opts.minPathSize * 3));
  const epsilon = Math.max(0, opts.simplify);

  const keys = Array.from(adjacency.keys());
  for (const startKey of keys) {
    while (true) {
      const nextList = adjacency.get(startKey);
      if (!nextList || !nextList.length) break;
      const [sx, sy] = startKey.split(',').map(Number);
      const pts: Pt[] = [{ x: sx, y: sy }];
      let curr = nextList.pop()!;
      let safety = 0;
      while (safety < 100000) {
        safety++;
        pts.push(curr);
        if (curr.x === sx && curr.y === sy) break;
        const ck = key(curr.x, curr.y);
        const list = adjacency.get(ck);
        if (!list || !list.length) break;
        curr = list.pop()!;
      }
      if (pts.length >= minPts) {
        const simplified = epsilon > 0.05 ? rdp(pts, epsilon) : pts;
        if (simplified.length >= 3) {
          const d = simplified
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${Number(p.x.toFixed(1))},${Number(p.y.toFixed(1))}`)
            .join('') + 'Z';
          loops.push(d);
        }
      }
    }
  }

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
  ${bgRect}
  <path d="${loops.join(' ')}" fill="${opts.foregroundColor}" fill-rule="evenodd" />
</svg>`;
  return { svg, pathCount: loops.length };
}
