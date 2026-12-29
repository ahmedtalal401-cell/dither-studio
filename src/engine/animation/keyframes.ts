import type { EasingType, Keyframe } from '../../types/studio';

export function applyEasing(t: number, easing: EasingType): number {
  const x = t < 0 ? 0 : t > 1 ? 1 : t;
  switch (easing) {
    case 'ease-in':
      return x * x * x;
    case 'ease-out': {
      const inv = 1 - x;
      return 1 - inv * inv * inv;
    }
    case 'ease-in-out':
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case 'linear':
    default:
      return x;
  }
}

/**
 * Evaluate all animated parameter overrides for a given effect instance at time `time`.
 */
export function evaluateEffectKeyframes(
  effectUid: string,
  keyframes: Keyframe[],
  time: number
): Record<string, number> {
  const grouped = new Map<string, Keyframe[]>();
  for (let i = 0; i < keyframes.length; i++) {
    const kf = keyframes[i];
    if (kf.effectUid !== effectUid) continue;
    let list = grouped.get(kf.paramKey);
    if (!list) {
      list = [];
      grouped.set(kf.paramKey, list);
    }
    list.push(kf);
  }

  const out: Record<string, number> = {};
  grouped.forEach((list, key) => {
    list.sort((a, b) => a.time - b.time);
    if (list.length === 1) {
      out[key] = list[0].value;
      return;
    }
    if (time <= list[0].time) {
      out[key] = list[0].value;
      return;
    }
    const last = list[list.length - 1];
    if (time >= last.time) {
      out[key] = last.value;
      return;
    }
    for (let i = 0; i < list.length - 1; i++) {
      const a = list[i];
      const b = list[i + 1];
      if (time >= a.time && time <= b.time) {
        const span = b.time - a.time;
        const rawT = span > 1e-6 ? (time - a.time) / span : 0;
        const eased = applyEasing(rawT, b.easing);
        out[key] = a.value + (b.value - a.value) * eased;
        break;
      }
    }
  });
  return out;
}
