import { createEffectInstance } from '../engine/core/effectsRegistry';
import type { Preset } from '../types/studio';

export const BUILTIN_PRESETS: Preset[] = [
  {
    id: 'pre-bw-classic',
    name: 'Black & White',
    category: 'Classic',
    description: 'Pure 1-bit high-contrast Floyd–Steinberg black and white.',
    builtin: true,
    paletteId: 'pal-mac-1bit',
    usePalette: true,
    stack: [
      createEffectInstance('ed-floyd-steinberg', {
        params: { scale: 2, strength: 1.0, threshold: 128, brightness: 4, contrast: 28, gamma: 1.0, noise: 0, levels: 2, colorMode: 'palette', serpentine: true, seed: 1 },
      }),
    ],
  },
  {
    id: 'pre-gameboy',
    name: 'Game Boy',
    category: 'Retro',
    description: 'Iconic 4-shade DMG olive LCD screen with chunky Bayer dithering.',
    builtin: true,
    paletteId: 'pal-gameboy-dmg',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-4', {
        params: { scale: 3, spread: 102, threshold: 126, brightness: 4, contrast: 20, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
    ],
  },
  {
    id: 'pre-nokia',
    name: 'Nokia 3310',
    category: 'Retro',
    description: 'Classic 2-tone green-grey monochrome mobile LCD matrix.',
    builtin: true,
    paletteId: 'pal-nokia-3310',
    usePalette: true,
    stack: [
      createEffectInstance('ed-atkinson', {
        params: { scale: 3, strength: 1.0, threshold: 124, brightness: 6, contrast: 32, gamma: 1.0, noise: 0, levels: 2, colorMode: 'palette', serpentine: true, seed: 3 },
      }),
    ],
  },
  {
    id: 'pre-sega',
    name: 'Sega Genesis',
    category: 'Retro',
    description: 'Crisp 16-bit Mega Drive Bayer crosshatch dithering with bold colors.',
    builtin: true,
    paletteId: 'pal-sega-genesis',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-4', {
        params: { scale: 2, spread: 96, threshold: 128, brightness: 2, contrast: 18, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
      createEffectInstance('gl-scanlines', {
        opacity: 0.25,
        params: { intensity: 0.35, spacing: 3, thickness: 0.4, darkness: 0.45 },
      }),
    ],
  },
  {
    id: 'pre-newspaper',
    name: 'Newspaper',
    category: 'Print',
    description: 'Classic rotary halftone dot screen on warm newsprint stock.',
    builtin: true,
    paletteId: 'pal-newsprint',
    usePalette: true,
    stack: [
      createEffectInstance('pat-circle-halftone', {
        params: { cellSize: 7, angle: 45, density: 1.12, brightness: 4, contrast: 28, threshold: 128, softness: 0.08, invert: false, colorMode: 'duotone' },
      }),
    ],
  },
  {
    id: 'pre-mac-1bit',
    name: 'Macintosh 1-Bit',
    category: 'Classic',
    description: 'Crisp early desktop bitmap look using classic Atkinson error diffusion.',
    builtin: true,
    paletteId: 'pal-mac-1bit',
    usePalette: true,
    stack: [
      createEffectInstance('ed-atkinson', {
        params: { scale: 2, strength: 1.0, threshold: 126, brightness: 6, contrast: 24, gamma: 1.0, noise: 0, levels: 2, colorMode: 'palette', serpentine: true, seed: 1 },
      }),
    ],
  },
  {
    id: 'pre-cga-retro',
    name: 'CGA Computer',
    category: 'Retro',
    description: 'Vintage 4-color cyan & magenta ordered computer display.',
    builtin: true,
    paletteId: 'pal-cga-cool',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-2', {
        params: { scale: 3, spread: 112, threshold: 128, brightness: 0, contrast: 22, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
    ],
  },
  {
    id: 'pre-bayer-bw',
    name: 'Bayer Monochrome',
    category: 'Classic',
    description: 'Architectural 8×8 ordered black-and-white halftone raster.',
    builtin: true,
    paletteId: 'pal-mono',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-8', {
        params: { scale: 2, spread: 92, threshold: 128, brightness: 2, contrast: 22, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 2, colorMode: 'palette' },
      }),
    ],
  },
  {
    id: 'pre-editorial-atkinson',
    name: 'Editorial Atkinson',
    category: 'Print',
    description: 'High-contrast crisp monochrome stipple on warm paper stock.',
    builtin: true,
    paletteId: 'pal-vintage-mac',
    usePalette: true,
    stack: [
      createEffectInstance('ed-atkinson', {
        params: { scale: 2, strength: 1.0, threshold: 126, brightness: 6, contrast: 22, gamma: 1.0, noise: 0, levels: 2, colorMode: 'palette', serpentine: true, seed: 1 },
      }),
    ],
  },
  {
    id: 'pre-bayer-arcade',
    name: 'Bayer Arcade',
    category: 'Retro',
    description: 'Classic 4×4 ordered matrix mapped to an 8-color arcade palette.',
    builtin: true,
    paletteId: 'pal-arcade-8',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-4', {
        params: { scale: 3, spread: 104, threshold: 128, brightness: 0, contrast: 14, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
    ],
  },
  {
    id: 'pre-cmyk-press',
    name: 'Offset CMYK Press',
    category: 'Print',
    description: 'Four-plate halftone simulation with subtle misregistration.',
    builtin: true,
    paletteId: 'pal-vintage-mac',
    usePalette: false,
    stack: [
      createEffectInstance('col-cmyk-halftone', {
        params: { dotSize: 6, inkGain: 1.08, registration: 1.0, cyanAngle: 15, magentaAngle: 75, yellowAngle: 0, blackAngle: 45, dotShape: 'circle', paperColor: '#f4efe4' },
      }),
    ],
  },
  {
    id: 'pre-green-crt',
    name: 'Phosphor Terminal',
    category: 'Terminal',
    description: 'Green phosphor dithering with radiant glow and CRT scanlines.',
    builtin: true,
    paletteId: 'pal-phosphor-green',
    usePalette: true,
    stack: [
      createEffectInstance('ed-floyd-steinberg', {
        params: { scale: 2, strength: 1.0, threshold: 120, brightness: 4, contrast: 28, gamma: 1.05, noise: 4, levels: 2, colorMode: 'palette', serpentine: true, seed: 2 },
      }),
      createEffectInstance('sp-radiant-glow', {
        opacity: 0.75,
        params: { threshold: 80, radius: 8, strength: 0.9, tint: '#34d399', tintAmount: 0.45 },
      }),
      createEffectInstance('gl-scanlines', {
        opacity: 0.65,
        params: { intensity: 0.7, spacing: 3, thickness: 0.45, darkness: 0.6 },
      }),
    ],
  },
  {
    id: 'pre-amber-crt',
    name: 'Amber Monitor',
    category: 'Terminal',
    description: 'Warm amber ordered raster with subtle vignette.',
    builtin: true,
    paletteId: 'pal-amber-crt',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-8', {
        params: { scale: 2, spread: 96, threshold: 124, brightness: 0, contrast: 22, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
      createEffectInstance('sp-vignette', {
        params: { strength: 0.55, softness: 0.6 },
      }),
    ],
  },
  {
    id: 'pre-riso-halftone',
    name: 'Risograph Dots',
    category: 'Halftone',
    description: 'Rotated circular halftone screen printed in pastel ink.',
    builtin: true,
    paletteId: 'pal-crimson-press',
    usePalette: true,
    stack: [
      createEffectInstance('pat-circle-halftone', {
        params: { cellSize: 9, angle: 32, density: 1.08, brightness: 4, contrast: 24, threshold: 128, softness: 0.08, invert: false, colorMode: 'duotone' },
      }),
    ],
  },
  {
    id: 'pre-glitch-dither',
    name: 'Signal Glitch',
    category: 'Glitch',
    description: 'Stacked pixel sorting, RGB channel split, and Bayer quantization.',
    builtin: true,
    paletteId: 'pal-synthwave',
    usePalette: true,
    stack: [
      createEffectInstance('gl-pixel-sorting', {
        opacity: 0.75,
        params: { intensity: 0.7, threshold: 100, maxSpan: 120, direction: 'horizontal' },
      }),
      createEffectInstance('ord-bayer-4', {
        opacity: 0.88,
        params: { scale: 2, spread: 92, threshold: 128, brightness: 0, contrast: 18, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
      createEffectInstance('gl-rgb-split', {
        params: { intensity: 0.85, redX: 6, redY: 0, blueX: -6, blueY: 0 },
      }),
    ],
  },
  {
    id: 'pre-woodcut-lines',
    name: 'Engraved Woodcut',
    category: 'Print',
    description: 'Diagonal engraving lines evoking vintage bookplate illustrations.',
    builtin: true,
    paletteId: 'pal-vintage-mac',
    usePalette: true,
    stack: [
      createEffectInstance('pat-line-screen', {
        params: { cellSize: 6, angle: -28, density: 1.15, brightness: 0, contrast: 26, threshold: 128, softness: 0.06, invert: false, colorMode: 'duotone' },
      }),
    ],
  },
  {
    id: 'pre-sunset-jarvis',
    name: 'Sunset Diffusion',
    category: 'Editorial',
    description: 'Smooth Jarvis–Judice–Ninke diffusion in warm dusk tones.',
    builtin: true,
    paletteId: 'pal-warm-sunset',
    usePalette: true,
    stack: [
      createEffectInstance('ed-jarvis', {
        params: { scale: 2, strength: 1.0, threshold: 128, brightness: 4, contrast: 14, gamma: 1.0, noise: 0, levels: 4, colorMode: 'palette', serpentine: true, seed: 1 },
      }),
    ],
  },
  {
    id: 'pre-handheld-pixel',
    name: 'Handheld Classic',
    category: 'Retro',
    description: 'Chunky 4-shade olive sage game screen aesthetic.',
    builtin: true,
    paletteId: 'pal-pocket-sage',
    usePalette: true,
    stack: [
      createEffectInstance('ord-bayer-4', {
        params: { scale: 4, spread: 100, threshold: 126, brightness: 2, contrast: 16, gamma: 1.0, angle: 0, offsetX: 0, offsetY: 0, levels: 4, colorMode: 'palette' },
      }),
    ],
  },
];
