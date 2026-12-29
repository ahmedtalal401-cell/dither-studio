import type { EffectCategory, EffectDef, EffectInstance, ParamSchema } from '../../types/studio';

export const CATEGORY_LABELS: Record<EffectCategory, string> = {
  'error-diffusion': 'Error Diffusion',
  ordered: 'Ordered Dither',
  pattern: 'Pattern & Halftone',
  glitch: 'Glitch',
  special: 'Special Effects',
  color: 'Color & CMYK',
  temporal: 'Temporal',
};

const edParams = (defaults?: { scale?: number; strength?: number; noise?: number; serpentine?: boolean }): ParamSchema[] => [
  { key: 'scale', label: 'Pixel Scale', type: 'number', defaultValue: defaults?.scale ?? 2, min: 1, max: 12, step: 1, unit: 'px', animatable: true, randomizable: true, tooltip: 'Cell size for each dithered pixel.' },
  { key: 'strength', label: 'Error Strength', type: 'number', defaultValue: defaults?.strength ?? 1.0, min: 0, max: 1.5, step: 0.05, animatable: true, randomizable: true, tooltip: 'Multiplier for error diffused to neighboring pixels.' },
  { key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 128, min: 0, max: 255, step: 1, animatable: true, randomizable: true },
  { key: 'brightness', label: 'Brightness', type: 'number', defaultValue: 0, min: -100, max: 100, step: 1, animatable: true },
  { key: 'contrast', label: 'Contrast', type: 'number', defaultValue: 12, min: -100, max: 100, step: 1, animatable: true, randomizable: true },
  { key: 'gamma', label: 'Gamma', type: 'number', defaultValue: 1.0, min: 0.3, max: 2.5, step: 0.05, animatable: true },
  { key: 'noise', label: 'Pre-Noise', type: 'number', defaultValue: defaults?.noise ?? 0, min: 0, max: 50, step: 1, animatable: true, randomizable: true },
  { key: 'levels', label: 'Levels', type: 'number', defaultValue: 2, min: 2, max: 12, step: 1, tooltip: 'Quantization levels used in RGB or Grayscale mode.' },
  {
    key: 'colorMode',
    label: 'Color Mode',
    type: 'select',
    defaultValue: 'palette',
    options: [
      { label: 'Active Palette', value: 'palette' },
      { label: 'Grayscale', value: 'grayscale' },
      { label: 'Monochrome', value: 'mono' },
      { label: 'Full RGB', value: 'rgb' },
    ],
  },
  { key: 'serpentine', label: 'Serpentine Scan', type: 'boolean', defaultValue: defaults?.serpentine ?? true, tooltip: 'Alternates scan direction on each row to reduce diagonal artifacts.' },
  { key: 'seed', label: 'Noise Seed', type: 'number', defaultValue: 1, min: 1, max: 999, step: 1, randomizable: true },
];

const ordParams = (scale = 2, spread = 96): ParamSchema[] => [
  { key: 'scale', label: 'Matrix Scale', type: 'number', defaultValue: scale, min: 1, max: 12, step: 1, unit: 'px', animatable: true, randomizable: true },
  { key: 'spread', label: 'Dither Spread', type: 'number', defaultValue: spread, min: 0, max: 220, step: 2, animatable: true, randomizable: true },
  { key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 128, min: 0, max: 255, step: 1, animatable: true, randomizable: true },
  { key: 'brightness', label: 'Brightness', type: 'number', defaultValue: 0, min: -100, max: 100, step: 1, animatable: true },
  { key: 'contrast', label: 'Contrast', type: 'number', defaultValue: 10, min: -100, max: 100, step: 1, animatable: true, randomizable: true },
  { key: 'gamma', label: 'Gamma', type: 'number', defaultValue: 1.0, min: 0.3, max: 2.5, step: 0.05, animatable: true },
  { key: 'angle', label: 'Angle', type: 'number', defaultValue: 0, min: -180, max: 180, step: 1, unit: '°', animatable: true, randomizable: true },
  { key: 'offsetX', label: 'Offset X', type: 'number', defaultValue: 0, min: -64, max: 64, step: 1, animatable: true },
  { key: 'offsetY', label: 'Offset Y', type: 'number', defaultValue: 0, min: -64, max: 64, step: 1, animatable: true },
  { key: 'levels', label: 'Levels', type: 'number', defaultValue: 2, min: 2, max: 12, step: 1 },
  {
    key: 'colorMode',
    label: 'Color Mode',
    type: 'select',
    defaultValue: 'palette',
    options: [
      { label: 'Active Palette', value: 'palette' },
      { label: 'Grayscale', value: 'grayscale' },
      { label: 'Monochrome', value: 'mono' },
      { label: 'Full RGB', value: 'rgb' },
    ],
  },
];

const patParams = (cellSize = 8, angle = 45): ParamSchema[] => [
  { key: 'cellSize', label: 'Cell Size', type: 'number', defaultValue: cellSize, min: 3, max: 36, step: 1, unit: 'px', animatable: true, randomizable: true },
  { key: 'angle', label: 'Screen Angle', type: 'number', defaultValue: angle, min: -180, max: 180, step: 1, unit: '°', animatable: true, randomizable: true },
  { key: 'density', label: 'Ink Density', type: 'number', defaultValue: 1.05, min: 0.3, max: 1.6, step: 0.05, animatable: true, randomizable: true },
  { key: 'brightness', label: 'Brightness', type: 'number', defaultValue: 0, min: -100, max: 100, step: 1, animatable: true },
  { key: 'contrast', label: 'Contrast', type: 'number', defaultValue: 18, min: -100, max: 100, step: 1, animatable: true },
  { key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 128, min: 0, max: 255, step: 1, animatable: true },
  { key: 'softness', label: 'Edge Softness', type: 'number', defaultValue: 0.1, min: 0.01, max: 0.45, step: 0.02, animatable: true },
  { key: 'invert', label: 'Invert Pattern', type: 'boolean', defaultValue: false },
  {
    key: 'colorMode',
    label: 'Color Mode',
    type: 'select',
    defaultValue: 'duotone',
    options: [
      { label: 'Palette Duotone', value: 'duotone' },
      { label: 'Palette Mapped', value: 'palette' },
      { label: 'Classic Ink', value: 'mono' },
    ],
  },
];

export const EFFECTS_REGISTRY: EffectDef[] = [
  // ── 15 Error Diffusion ──────────────────────────────────────────────
  { id: 'ed-floyd-steinberg', name: 'Floyd–Steinberg', category: 'error-diffusion', description: 'Classic 4-neighbor balanced diffusion kernel.', params: edParams() },
  { id: 'ed-jarvis', name: 'Jarvis–Judice–Ninke', category: 'error-diffusion', description: 'Smooth 12-neighbor wide diffusion with fine gradients.', params: edParams() },
  { id: 'ed-stucki', name: 'Stucki', category: 'error-diffusion', description: 'Crisper wide-area diffusion with sharp edges.', params: edParams() },
  { id: 'ed-atkinson', name: 'Atkinson', category: 'error-diffusion', description: 'Iconic 75% diffusion delivering high-contrast stipple.', params: edParams({ strength: 1.0 }) },
  { id: 'ed-burkes', name: 'Burkes', category: 'error-diffusion', description: 'Fast two-row variant of Stucki diffusion.', params: edParams() },
  { id: 'ed-sierra', name: 'Sierra', category: 'error-diffusion', description: 'Three-row balanced kernel minimizing vertical streaks.', params: edParams() },
  { id: 'ed-sierra-two-row', name: 'Two-Row Sierra', category: 'error-diffusion', description: 'Compact two-row Sierra approximation.', params: edParams() },
  { id: 'ed-sierra-lite', name: 'Sierra Lite', category: 'error-diffusion', description: 'Minimal 3-neighbor ultra-fast diffusion.', params: edParams() },
  { id: 'ed-fan', name: 'Fan Diffusion', category: 'error-diffusion', description: 'Asymmetric kernel reducing worm patterns.', params: edParams() },
  { id: 'ed-shiau-fan-1', name: 'Shiau–Fan 1', category: 'error-diffusion', description: 'Tight forward diffusion for crisp graphics.', params: edParams() },
  { id: 'ed-shiau-fan-2', name: 'Shiau–Fan 2', category: 'error-diffusion', description: 'Extended Shiau–Fan kernel for smoother midtones.', params: edParams() },
  { id: 'ed-stevenson-arce', name: 'Stevenson–Arce', category: 'error-diffusion', description: 'Hexagonal-inspired sparse 12-neighbor diffusion.', params: edParams() },
  { id: 'ed-false-floyd', name: 'False Floyd–Steinberg', category: 'error-diffusion', description: 'Simplified 3-neighbor diagonal texture.', params: edParams() },
  { id: 'ed-ostromoukhov', name: 'Tone-Adaptive Diffusion', category: 'error-diffusion', description: 'Luminance-modulated weights that break midtone worms.', params: edParams({ serpentine: true }) },
  { id: 'ed-noise-diffusion', name: 'Jittered Noise Diffusion', category: 'error-diffusion', description: 'Organic randomized error weights for filmic grain.', params: edParams({ noise: 10 }) },

  // ── 5 Ordered Dithering ─────────────────────────────────────────────
  { id: 'ord-bayer-2', name: 'Bayer 2×2', category: 'ordered', description: 'Bold, chunky 4-level ordered crosshatch matrix.', params: ordParams(3, 120) },
  { id: 'ord-bayer-4', name: 'Bayer 4×4', category: 'ordered', description: 'Classic 16-level retro game & desktop matrix.', params: ordParams(2, 108) },
  { id: 'ord-bayer-8', name: 'Bayer 8×8', category: 'ordered', description: 'Fine 64-level ordered threshold texture.', params: ordParams(2, 92) },
  { id: 'ord-bayer-16', name: 'Bayer 16×16', category: 'ordered', description: 'Ultra-smooth 256-level dispersed dot matrix.', params: ordParams(1, 80) },
  { id: 'ord-clustered-8', name: 'Clustered-Dot 8×8', category: 'ordered', description: 'Vintage print clustered halftone matrix.', params: ordParams(2, 110) },

  // ── 8 Pattern Dithering ─────────────────────────────────────────────
  { id: 'pat-circle-halftone', name: 'Circular Halftone', category: 'pattern', description: 'Classic rotary dot halftone print screen.', params: patParams(8, 30) },
  { id: 'pat-square-halftone', name: 'Square Halftone', category: 'pattern', description: 'Geometric square cell halftone modulation.', params: patParams(8, 0) },
  { id: 'pat-diamond-halftone', name: 'Diamond Halftone', category: 'pattern', description: 'Rotational diamond-shaped screen dots.', params: patParams(9, 0) },
  { id: 'pat-line-screen', name: 'Engraving Line Screen', category: 'pattern', description: 'Woodcut-inspired variable-width parallel lines.', params: patParams(7, -25) },
  { id: 'pat-crosshatch', name: 'Crosshatch Screen', category: 'pattern', description: 'Two-axis ink hatching thickening in shadows.', params: patParams(8, 35) },
  { id: 'pat-diagonal-stipple', name: 'Diagonal Wave Screen', category: 'pattern', description: 'Sinusoidal diagonal interference stipple.', params: patParams(9, 15) },
  { id: 'pat-isometric-grid', name: 'Isometric Lattice', category: 'pattern', description: 'Three-axis triangular geometric screen.', params: patParams(10, 0) },
  { id: 'pat-concentric-rings', name: 'Concentric Rings', category: 'pattern', description: 'Radial ripple engraving centered on the frame.', params: patParams(10, 0) },

  // ── 17 Glitch Effects ───────────────────────────────────────────────
  {
    id: 'gl-pixel-displacement', name: 'Pixel Displacement', category: 'glitch', description: 'Offsets horizontal scan bands by random amounts.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.6, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'amount', label: 'Shift Amount', type: 'number', defaultValue: 22, min: 1, max: 120, step: 1, unit: 'px', animatable: true, randomizable: true },
      { key: 'bandSize', label: 'Band Height', type: 'number', defaultValue: 6, min: 1, max: 48, step: 1, unit: 'px', randomizable: true },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0, min: 0, max: 4, step: 0.1 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 4, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-h-tearing', name: 'Horizontal Tearing', category: 'glitch', description: 'Creates sharp VHS-style horizontal tear slices.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.7, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'tearCount', label: 'Slices', type: 'number', defaultValue: 14, min: 1, max: 60, step: 1, randomizable: true },
      { key: 'maxShift', label: 'Max Shift', type: 'number', defaultValue: 48, min: 4, max: 160, step: 2, unit: 'px', animatable: true },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0, min: 0, max: 4, step: 0.1 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 9, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-v-tearing', name: 'Vertical Tearing', category: 'glitch', description: 'Vertical column slip and frame sync tear.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.65, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'tearCount', label: 'Slices', type: 'number', defaultValue: 12, min: 1, max: 60, step: 1 },
      { key: 'maxShift', label: 'Max Shift', type: 'number', defaultValue: 42, min: 4, max: 160, step: 2, unit: 'px', animatable: true },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0, min: 0, max: 4, step: 0.1 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 12, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-block-shift', name: 'Block Shift', category: 'glitch', description: 'Scrambles rectangular tiles across nearby coordinates.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.65, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'blockSize', label: 'Block Size', type: 'number', defaultValue: 28, min: 8, max: 96, step: 2, unit: 'px', randomizable: true },
      { key: 'density', label: 'Density', type: 'number', defaultValue: 0.35, min: 0.05, max: 1, step: 0.05, randomizable: true },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0, min: 0, max: 4, step: 0.1 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 5, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-random-corruption', name: 'Data Corruption', category: 'glitch', description: 'Injects bright digital streak errors across the raster.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.45, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'streakLength', label: 'Streak Length', type: 'number', defaultValue: 8, min: 1, max: 40, step: 1, unit: 'px' },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0, min: 0, max: 4, step: 0.1 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 17, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-rgb-split', name: 'RGB Channel Split', category: 'glitch', description: 'Independently offsets Red and Blue channels.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.8, min: 0, max: 1.5, step: 0.05, animatable: true, randomizable: true },
      { key: 'redX', label: 'Red X', type: 'number', defaultValue: 8, min: -40, max: 40, step: 1, unit: 'px', animatable: true, randomizable: true },
      { key: 'redY', label: 'Red Y', type: 'number', defaultValue: 0, min: -40, max: 40, step: 1, unit: 'px' },
      { key: 'blueX', label: 'Blue X', type: 'number', defaultValue: -8, min: -40, max: 40, step: 1, unit: 'px', animatable: true, randomizable: true },
      { key: 'blueY', label: 'Blue Y', type: 'number', defaultValue: 0, min: -40, max: 40, step: 1, unit: 'px' },
    ],
  },
  {
    id: 'gl-chromatic-aberration', name: 'Chromatic Aberration', category: 'glitch', description: 'Radial lens color fringing stronger at image corners.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.75, min: 0, max: 1.5, step: 0.05, animatable: true, randomizable: true },
      { key: 'strength', label: 'Fringe Spread', type: 'number', defaultValue: 14, min: 0, max: 48, step: 1, unit: 'px', animatable: true },
    ],
  },
  {
    id: 'gl-scanlines', name: 'CRT Scanlines', category: 'glitch', description: 'Authentic phosphor raster lines with adjustable pitch.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.75, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'spacing', label: 'Line Pitch', type: 'number', defaultValue: 4, min: 2, max: 12, step: 1, unit: 'px', randomizable: true },
      { key: 'thickness', label: 'Gap Ratio', type: 'number', defaultValue: 0.5, min: 0.1, max: 0.9, step: 0.05 },
      { key: 'darkness', label: 'Darkness', type: 'number', defaultValue: 0.6, min: 0.1, max: 1, step: 0.05, animatable: true },
    ],
  },
  {
    id: 'gl-digital-static', name: 'Digital Static', category: 'glitch', description: 'Salt-and-pepper or RGB broadcast snow interference.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.45, min: 0, max: 1, step: 0.05, animatable: true, randomizable: true },
      { key: 'density', label: 'Density', type: 'number', defaultValue: 0.5, min: 0.05, max: 1, step: 0.05 },
      { key: 'monochrome', label: 'Monochrome', type: 'boolean', defaultValue: false },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 1, min: 0, max: 4, step: 0.2 },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 21, min: 1, max: 999, step: 1 },
    ],
  },
  {
    id: 'gl-jpeg-artifact', name: 'JPEG Compression Glitch', category: 'glitch', description: 'Simulates heavy 8×8 macroblocking and chroma crush.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.7, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'blockSize', label: 'Macroblock', type: 'number', defaultValue: 8, min: 4, max: 24, step: 2, unit: 'px', randomizable: true },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 3, min: 1, max: 999, step: 1 },
    ],
  },
  {
    id: 'gl-pixel-sorting', name: 'Pixel Sorting', category: 'glitch', description: 'Sorts luminance runs into sweeping digital streaks.',
    params: [
      { key: 'intensity', label: 'Span Scale', type: 'number', defaultValue: 0.75, min: 0.1, max: 1.5, step: 0.05, animatable: true },
      { key: 'threshold', label: 'Lum Threshold', type: 'number', defaultValue: 95, min: 0, max: 240, step: 2, animatable: true, randomizable: true },
      { key: 'maxSpan', label: 'Max Run', type: 'number', defaultValue: 140, min: 16, max: 400, step: 8, unit: 'px' },
      {
        key: 'direction', label: 'Direction', type: 'select', defaultValue: 'horizontal',
        options: [{ label: 'Horizontal', value: 'horizontal' }, { label: 'Vertical', value: 'vertical' }],
      },
    ],
  },
  {
    id: 'gl-bitcrush', name: 'Bitcrush Quantize', category: 'glitch', description: 'Drops low RGB bit planes for raw digital banding.',
    params: [
      { key: 'intensity', label: 'Bit Drop', type: 'number', defaultValue: 0.65, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'levels', label: 'Levels', type: 'number', defaultValue: 4, min: 2, max: 12, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-wave-warp', name: 'Wave Warp', category: 'glitch', description: 'Sinusoidal signal wobble across image axes.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.7, min: 0, max: 1.5, step: 0.05, animatable: true },
      { key: 'amplitude', label: 'Amplitude', type: 'number', defaultValue: 16, min: 1, max: 80, step: 1, unit: 'px', animatable: true, randomizable: true },
      { key: 'frequency', label: 'Frequency', type: 'number', defaultValue: 0.04, min: 0.005, max: 0.2, step: 0.005, animatable: true },
      { key: 'phase', label: 'Phase', type: 'number', defaultValue: 0, min: 0, max: 6.28, step: 0.1, animatable: true },
      { key: 'speed', label: 'Anim Speed', type: 'number', defaultValue: 0.5, min: 0, max: 3, step: 0.1 },
      {
        key: 'axis', label: 'Axis', type: 'select', defaultValue: 'horizontal',
        options: [{ label: 'Horizontal', value: 'horizontal' }, { label: 'Vertical', value: 'vertical' }, { label: 'Both', value: 'both' }],
      },
    ],
  },
  {
    id: 'gl-broken-grid', name: 'Broken Grid', category: 'glitch', description: 'Offsets, drops, or inverts tiles across a grid.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.55, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'cellSize', label: 'Grid Cell', type: 'number', defaultValue: 32, min: 8, max: 96, step: 4, unit: 'px', randomizable: true },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 14, min: 1, max: 999, step: 1, randomizable: true },
    ],
  },
  {
    id: 'gl-signal-interference', name: 'Signal Interference', category: 'glitch', description: 'Animated RF wave bars and horizontal sync drift.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.65, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'frequency', label: 'Wave Freq', type: 'number', defaultValue: 0.25, min: 0.05, max: 1, step: 0.02 },
    ],
  },
  {
    id: 'gl-channel-offset', name: 'Channel Offset', category: 'glitch', description: 'Wrap-around horizontal and vertical RGB shifting.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.85, min: 0, max: 1.5, step: 0.05, animatable: true },
      { key: 'redX', label: 'Red X', type: 'number', defaultValue: 10, min: -40, max: 40, step: 1, unit: 'px' },
      { key: 'greenX', label: 'Green X', type: 'number', defaultValue: 0, min: -40, max: 40, step: 1, unit: 'px' },
      { key: 'greenY', label: 'Green Y', type: 'number', defaultValue: 4, min: -40, max: 40, step: 1, unit: 'px' },
      { key: 'blueX', label: 'Blue X', type: 'number', defaultValue: -10, min: -40, max: 40, step: 1, unit: 'px' },
    ],
  },
  {
    id: 'gl-mirror-tear', name: 'Mirror Tear', category: 'glitch', description: 'Alternating horizontally flipped raster bands.',
    params: [
      { key: 'intensity', label: 'Intensity', type: 'number', defaultValue: 0.8, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'bands', label: 'Band Count', type: 'number', defaultValue: 6, min: 2, max: 24, step: 1, randomizable: true },
    ],
  },

  // ── 16 Special Effects ──────────────────────────────────────────────
  {
    id: 'sp-radiant-glow', name: 'Radiant Glow', category: 'special', description: 'Multi-scale highlight halation and colored bloom glow.',
    params: [
      { key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 120, min: 0, max: 250, step: 2, animatable: true },
      { key: 'radius', label: 'Radius', type: 'number', defaultValue: 10, min: 2, max: 28, step: 1, unit: 'px', animatable: true },
      { key: 'strength', label: 'Intensity', type: 'number', defaultValue: 1.15, min: 0, max: 3, step: 0.05, animatable: true, randomizable: true },
      { key: 'tint', label: 'Glow Tint', type: 'color', defaultValue: '#ff9e44' },
      { key: 'tintAmount', label: 'Tint Mix', type: 'number', defaultValue: 0.3, min: 0, max: 1, step: 0.05 },
    ],
  },
  {
    id: 'sp-bloom', name: 'Soft Bloom', category: 'special', description: 'Full-frame screen-blended optical bloom.',
    params: [
      { key: 'radius', label: 'Radius', type: 'number', defaultValue: 6, min: 1, max: 24, step: 1, unit: 'px', animatable: true },
      { key: 'strength', label: 'Strength', type: 'number', defaultValue: 0.65, min: 0, max: 1.8, step: 0.05, animatable: true },
    ],
  },
  {
    id: 'sp-sobel-edge', name: 'Edge Detect', category: 'special', description: 'Sobel gradient edge contour extraction.',
    params: [
      { key: 'strength', label: 'Strength', type: 'number', defaultValue: 1.4, min: 0.2, max: 4, step: 0.1, animatable: true },
      { key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 0, min: 0, max: 220, step: 2, animatable: true },
      { key: 'invert', label: 'Invert (Ink)', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'sp-posterize', name: 'Posterize', category: 'special', description: 'Quantizes tones into crisp flat bands.',
    params: [
      { key: 'levels', label: 'Levels', type: 'number', defaultValue: 4, min: 2, max: 16, step: 1, animatable: true, randomizable: true },
      { key: 'grayscale', label: 'Grayscale', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'sp-threshold', name: 'Hard Threshold', category: 'special', description: 'Two-tone crisp threshold with custom ink & paper.',
    params: [
      { key: 'threshold', label: 'Cutoff', type: 'number', defaultValue: 128, min: 0, max: 255, step: 1, animatable: true, randomizable: true },
      { key: 'foreground', label: 'Highlight', type: 'color', defaultValue: '#f4f4f5' },
      { key: 'background', label: 'Shadow', type: 'color', defaultValue: '#0e0f12' },
      { key: 'invert', label: 'Invert', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'sp-invert', name: 'Invert', category: 'special', description: 'Blends between original and photographic negative.',
    params: [{ key: 'amount', label: 'Amount', type: 'number', defaultValue: 1, min: 0, max: 1, step: 0.05, animatable: true }],
  },
  {
    id: 'sp-emboss', name: 'Emboss', category: 'special', description: 'Directional relief shading along luminance slopes.',
    params: [
      { key: 'strength', label: 'Depth', type: 'number', defaultValue: 1.4, min: 0.2, max: 4, step: 0.1, animatable: true },
      { key: 'bias', label: 'Midtone Bias', type: 'number', defaultValue: 128, min: 0, max: 255, step: 2 },
    ],
  },
  {
    id: 'sp-sharpen', name: 'Sharpen', category: 'special', description: 'Enhances micro-contrast before dithering.',
    params: [{ key: 'amount', label: 'Amount', type: 'number', defaultValue: 1.0, min: 0, max: 3, step: 0.1, animatable: true }],
  },
  {
    id: 'sp-soften', name: 'Soften Blur', category: 'special', description: 'Smooths fine noise using separable box blur.',
    params: [{ key: 'radius', label: 'Radius', type: 'number', defaultValue: 3, min: 1, max: 16, step: 1, unit: 'px', animatable: true }],
  },
  {
    id: 'sp-film-grain', name: 'Film Grain', category: 'special', description: 'Triangular-distribution monochrome analog grain.',
    params: [
      { key: 'amount', label: 'Amount', type: 'number', defaultValue: 26, min: 0, max: 90, step: 1, animatable: true },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 7, min: 1, max: 999, step: 1 },
    ],
  },
  {
    id: 'sp-vintage-noise', name: 'Vintage Noise', category: 'special', description: 'Chroma or luma sensor speckle.',
    params: [
      { key: 'amount', label: 'Amount', type: 'number', defaultValue: 32, min: 0, max: 100, step: 1, animatable: true },
      { key: 'colored', label: 'Color Speckle', type: 'boolean', defaultValue: true },
      { key: 'seed', label: 'Seed', type: 'number', defaultValue: 3, min: 1, max: 999, step: 1 },
    ],
  },
  {
    id: 'sp-pixelate', name: 'Pixelate Mosaic', category: 'special', description: 'Averages pixels into crisp square mosaic blocks.',
    params: [{ key: 'blockSize', label: 'Block Size', type: 'number', defaultValue: 8, min: 2, max: 48, step: 1, unit: 'px', animatable: true, randomizable: true }],
  },
  {
    id: 'sp-duotone', name: 'Duotone Map', category: 'special', description: 'Maps luminance smoothly between shadow and highlight inks.',
    params: [
      { key: 'shadowColor', label: 'Shadow Ink', type: 'color', defaultValue: '#14192a' },
      { key: 'highlightColor', label: 'Highlight Ink', type: 'color', defaultValue: '#f97316' },
      { key: 'contrast', label: 'Contrast', type: 'number', defaultValue: 1.15, min: 0.4, max: 2.5, step: 0.05, animatable: true },
    ],
  },
  {
    id: 'sp-solarize', name: 'Solarize', category: 'special', description: 'Inverts tones above threshold (Sabattier effect).',
    params: [{ key: 'threshold', label: 'Threshold', type: 'number', defaultValue: 128, min: 0, max: 255, step: 1, animatable: true, randomizable: true }],
  },
  {
    id: 'sp-vignette', name: 'Vignette', category: 'special', description: 'Optical lens falloff framing the composition.',
    params: [
      { key: 'strength', label: 'Darkness', type: 'number', defaultValue: 0.55, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'softness', label: 'Softness', type: 'number', defaultValue: 0.55, min: 0.1, max: 1, step: 0.05 },
    ],
  },
  {
    id: 'sp-radial-mod', name: 'Radial Modulation', category: 'special', description: 'Concentric animated luminance wave modulation.',
    params: [
      { key: 'frequency', label: 'Frequency', type: 'number', defaultValue: 0.14, min: 0.02, max: 0.5, step: 0.01, animatable: true },
      { key: 'amplitude', label: 'Amplitude', type: 'number', defaultValue: 40, min: 0, max: 120, step: 2, animatable: true },
    ],
  },

  // ── Dedicated Color / CMYK / Temporal Modules (3) ───────────────────
  {
    id: 'col-cmyk-halftone', name: 'CMYK Halftone Screen', category: 'color', description: 'Four-plate offset print screen preview with independent angles & registration.',
    params: [
      { key: 'dotSize', label: 'Dot Pitch', type: 'number', defaultValue: 6, min: 2, max: 24, step: 0.5, unit: 'px', animatable: true, randomizable: true },
      { key: 'inkGain', label: 'Ink Gain', type: 'number', defaultValue: 1.05, min: 0.5, max: 1.6, step: 0.05, animatable: true },
      { key: 'registration', label: 'Reg Offset', type: 'number', defaultValue: 0.5, min: 0, max: 12, step: 0.5, unit: 'px', animatable: true, tooltip: 'Simulates offset plate misregistration.' },
      { key: 'cyanAngle', label: 'Cyan Angle', type: 'number', defaultValue: 15, min: -90, max: 90, step: 1, unit: '°' },
      { key: 'magentaAngle', label: 'Magenta Angle', type: 'number', defaultValue: 75, min: -90, max: 90, step: 1, unit: '°' },
      { key: 'yellowAngle', label: 'Yellow Angle', type: 'number', defaultValue: 0, min: -90, max: 90, step: 1, unit: '°' },
      { key: 'blackAngle', label: 'Black Angle', type: 'number', defaultValue: 45, min: -90, max: 90, step: 1, unit: '°' },
      {
        key: 'dotShape', label: 'Dot Shape', type: 'select', defaultValue: 'circle',
        options: [{ label: 'Round', value: 'circle' }, { label: 'Diamond', value: 'diamond' }, { label: 'Square', value: 'square' }],
      },
      { key: 'paperColor', label: 'Paper Stock', type: 'color', defaultValue: '#f6f2e8' },
    ],
  },
  {
    id: 'col-palette-map', name: 'Palette Mapper', category: 'color', description: 'Snaps every pixel to the nearest color in the active palette.',
    params: [
      { key: 'strength', label: 'Strength', type: 'number', defaultValue: 1, min: 0, max: 1, step: 0.05, animatable: true },
      { key: 'grayscale', label: 'Luminance Only', type: 'boolean', defaultValue: false },
    ],
  },
  {
    id: 'tmp-shimmer', name: 'Temporal Shimmer', category: 'temporal', description: 'Frame-indexed noise pulse that animates downstream dithering.',
    params: [
      { key: 'frequency', label: 'Pulse Rate', type: 'number', defaultValue: 12, min: 1, max: 30, step: 1, unit: 'Hz', animatable: true },
      { key: 'scale', label: 'Grain Size', type: 'number', defaultValue: 2, min: 1, max: 12, step: 1, unit: 'px' },
      { key: 'amplitude', label: 'Amplitude', type: 'number', defaultValue: 36, min: 0, max: 120, step: 2, animatable: true },
    ],
  },
];

export const EFFECTS_MAP = new Map<string, EffectDef>(EFFECTS_REGISTRY.map((e) => [e.id, e]));

export function getEffectDef(id: string): EffectDef | undefined {
  return EFFECTS_MAP.get(id);
}

let uidCounter = 1;
export function createEffectInstance(effectId: string, overrides?: Partial<EffectInstance>): EffectInstance {
  const def = EFFECTS_MAP.get(effectId) ?? EFFECTS_REGISTRY[0];
  const params: Record<string, number | boolean | string> = {};
  for (const p of def.params) {
    params[p.key] = p.defaultValue;
  }
  return {
    uid: `fx-${Date.now().toString(36)}-${(uidCounter++).toString(36)}`,
    effectId: def.id,
    name: def.name,
    enabled: true,
    opacity: 1,
    blendMode: 'normal',
    params,
    lockedParams: [],
    expanded: true,
    ...overrides,
  };
}
