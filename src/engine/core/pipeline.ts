import type { EffectInstance, Keyframe } from '../../types/studio';
import { evaluateEffectKeyframes } from '../animation/keyframes';
import { applyErrorDiffusion } from '../dithering/errorDiffusion';
import { applyOrderedDither, applyPatternDither } from '../dithering/orderedAndPatterns';
import { applyGlitchEffect } from '../effects/glitchEffects';
import { applySpecialEffect } from '../effects/specialEffects';
import { compositeBuffers } from './blend';
import { paletteToRgbArray } from './color';

export interface PipelineOptions {
  stack: EffectInstance[];
  paletteColors: string[];
  keyframes?: Keyframe[];
  time?: number;
  shouldCancel?: () => boolean;
}

/**
 * Pure, non-destructive pixel pipeline executing the ordered effect stack on a copy of `source`.
 */
export function runEffectPipeline(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  opts: PipelineOptions
): Uint8ClampedArray {
  const working = new Uint8ClampedArray(source);
  const activeStack = opts.stack.filter((fx) => fx.enabled && fx.opacity > 0);
  if (!activeStack.length) return working;

  const palette = paletteToRgbArray(opts.paletteColors);
  const time = opts.time ?? 0;
  const keyframes = opts.keyframes ?? [];

  for (let i = 0; i < activeStack.length; i++) {
    if (opts.shouldCancel?.()) break;
    const fx = activeStack[i];
    const animated = keyframes.length ? evaluateEffectKeyframes(fx.uid, keyframes, time) : {};
    const params: Record<string, number | boolean | string> = { ...fx.params, ...animated };

    let next: Uint8ClampedArray;
    if (fx.effectId.startsWith('ed-')) {
      next = applyErrorDiffusion(working, width, height, palette, {
        effectId: fx.effectId,
        scale: Number(params.scale ?? 2),
        strength: Number(params.strength ?? 1),
        threshold: Number(params.threshold ?? 128),
        brightness: Number(params.brightness ?? 0),
        contrast: Number(params.contrast ?? 0),
        gamma: Number(params.gamma ?? 1),
        noise: Number(params.noise ?? 0),
        levels: Number(params.levels ?? 2),
        colorMode: (params.colorMode as 'palette' | 'grayscale' | 'rgb' | 'mono') ?? 'palette',
        serpentine: Boolean(params.serpentine ?? true),
        seed: Number(params.seed ?? 1),
      });
    } else if (fx.effectId.startsWith('ord-')) {
      next = applyOrderedDither(working, width, height, palette, {
        effectId: fx.effectId,
        scale: Number(params.scale ?? 2),
        spread: Number(params.spread ?? 96),
        threshold: Number(params.threshold ?? 128),
        brightness: Number(params.brightness ?? 0),
        contrast: Number(params.contrast ?? 0),
        gamma: Number(params.gamma ?? 1),
        levels: Number(params.levels ?? 2),
        angle: Number(params.angle ?? 0),
        offsetX: Number(params.offsetX ?? 0),
        offsetY: Number(params.offsetY ?? 0),
        colorMode: (params.colorMode as 'palette' | 'grayscale' | 'rgb' | 'mono') ?? 'palette',
      });
    } else if (fx.effectId.startsWith('pat-')) {
      next = applyPatternDither(working, width, height, palette, {
        effectId: fx.effectId,
        cellSize: Number(params.cellSize ?? 8),
        angle: Number(params.angle ?? 30),
        density: Number(params.density ?? 1.05),
        contrast: Number(params.contrast ?? 18),
        brightness: Number(params.brightness ?? 0),
        threshold: Number(params.threshold ?? 128),
        softness: Number(params.softness ?? 0.1),
        invert: Boolean(params.invert ?? false),
        colorMode: (params.colorMode as 'palette' | 'mono' | 'duotone') ?? 'duotone',
      });
    } else if (fx.effectId.startsWith('gl-')) {
      next = applyGlitchEffect(fx.effectId, working, width, height, params, time);
    } else {
      next = applySpecialEffect(fx.effectId, working, width, height, palette, params, time);
    }

    compositeBuffers(working, next, fx.blendMode, fx.opacity);
  }

  return working;
}
