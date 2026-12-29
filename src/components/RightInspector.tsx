import { Diamond, Lock, RotateCcw, Shuffle, Unlock } from 'lucide-react';
import type { CSSProperties } from 'react';
import { getEffectDef } from '../engine/core/effectsRegistry';
import { useEditorStore } from '../stores/editorStore';
import type { BlendMode, ParamSchema } from '../types/studio';

const BLEND_MODES: Array<{ value: BlendMode; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'add', label: 'Add' },
  { value: 'hardlight', label: 'Hard Light' },
];

function sliderFillStyle(value: number, min: number, max: number): CSSProperties {
  const pct = max > min ? Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100)) : 0;
  return { '--slider-pct': `${pct}%` } as CSSProperties;
}

export function RightInspector() {
  const stack = useEditorStore((s) => s.stack);
  const selectedUid = useEditorStore((s) => s.selectedEffectUid);
  const palette = useEditorStore((s) => s.palette);
  const keyframes = useEditorStore((s) => s.keyframes);
  const playheadTime = useEditorStore((s) => s.playheadTime);
  const setEffectParam = useEditorStore((s) => s.setEffectParam);
  const setEffectOpacity = useEditorStore((s) => s.setEffectOpacity);
  const setEffectBlendMode = useEditorStore((s) => s.setEffectBlendMode);
  const toggleParamLock = useEditorStore((s) => s.toggleParamLock);
  const resetEffectParam = useEditorStore((s) => s.resetEffectParam);
  const resetEffect = useEditorStore((s) => s.resetEffect);
  const randomizeEffect = useEditorStore((s) => s.randomizeEffect);
  const addOrUpdateKeyframe = useEditorStore((s) => s.addOrUpdateKeyframe);
  const setLeftTab = useEditorStore((s) => s.setLeftTab);

  const fx = stack.find((e) => e.uid === selectedUid) ?? stack[0] ?? null;
  const def = fx ? getEffectDef(fx.effectId) : undefined;

  if (!fx || !def) {
    return (
      <aside
        className="ds-drawer-right studio-panel flex w-[256px] shrink-0 flex-col border-l p-4 select-none"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: 'var(--text-muted)' }}>
          Inspector
        </div>
        <p className="mt-4 text-[11.5px]" style={{ color: 'var(--text-muted)' }}>
          Select an effect to adjust parameters.
        </p>
      </aside>
    );
  }

  const renderControl = (p: ParamSchema) => {
    const val = fx.params[p.key] ?? p.defaultValue;
    const locked = fx.lockedParams.includes(p.key);
    const hasKf = keyframes.some((k) => k.effectUid === fx.uid && k.paramKey === p.key);
    const kfAtHead = keyframes.some(
      (k) => k.effectUid === fx.uid && k.paramKey === p.key && Math.abs(k.time - playheadTime) < 0.05
    );

    if (p.type === 'number') {
      const numVal = Number(val);
      const min = p.min ?? 0;
      const max = p.max ?? 100;
      return (
        <div key={p.key} className="group space-y-0.5">
          <div className="flex items-center justify-between gap-1.5">
            <label
              className="truncate text-[11px] font-medium"
              style={{ color: 'var(--text-secondary)' }}
              title={p.tooltip}
            >
              {p.label}
            </label>
            <div className="flex items-center gap-0.5 shrink-0">
              <div className={`flex items-center gap-0.5 transition-opacity ${locked || hasKf ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                {p.animatable && (
                  <button
                    type="button"
                    onClick={() => addOrUpdateKeyframe(fx.uid, p.key, numVal)}
                    title="Keyframe"
                    className="p-0.5 cursor-pointer"
                    style={{ color: kfAtHead ? 'var(--text-primary)' : 'var(--text-muted)' }}
                  >
                    <Diamond className="h-2.5 w-2.5" fill={kfAtHead ? 'currentColor' : 'none'} />
                  </button>
                )}
                {p.randomizable && (
                  <button
                    type="button"
                    onClick={() => toggleParamLock(fx.uid, p.key)}
                    title={locked ? 'Unlock' : 'Lock'}
                    className="p-0.5 cursor-pointer"
                    style={{ color: locked ? 'var(--text-primary)' : 'var(--text-muted)' }}
                  >
                    {locked ? <Lock className="h-2.5 w-2.5" /> : <Unlock className="h-2.5 w-2.5" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => resetEffectParam(fx.uid, p.key)}
                  title="Reset"
                  className="p-0.5 cursor-pointer"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                </button>
              </div>
              <input
                type="number"
                value={Number.isFinite(numVal) ? Number(numVal.toFixed(3)) : 0}
                min={min}
                max={max}
                step={p.step ?? 1}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v)) setEffectParam(fx.uid, p.key, v);
                }}
                className="w-12 bg-transparent py-0.5 text-right font-mono text-[10.5px] tabular-nums outline-none focus:bg-[var(--bg-surface)]"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>
          </div>
          <input
            type="range"
            className="studio-slider"
            style={sliderFillStyle(numVal, min, max)}
            min={min}
            max={max}
            step={p.step ?? 1}
            value={numVal}
            onChange={(e) => setEffectParam(fx.uid, p.key, Number(e.target.value))}
          />
        </div>
      );
    }

    if (p.type === 'boolean') {
      const checked = Boolean(val);
      return (
        <label key={p.key} className="flex items-center justify-between gap-2 py-1 text-[11px] font-medium cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
          <span>{p.label}</span>
          <button
            type="button"
            role="switch"
            aria-checked={checked}
            onClick={() => setEffectParam(fx.uid, p.key, !checked, true)}
            className="px-2 py-0.5 font-mono text-[10px] border transition-colors cursor-pointer"
            style={{
              backgroundColor: checked ? 'var(--bg-active)' : 'transparent',
              color: checked ? 'var(--bg-active-text)' : 'var(--text-muted)',
              borderColor: checked ? 'var(--bg-active)' : 'var(--border-strong)',
            }}
          >
            {checked ? 'ON' : 'OFF'}
          </button>
        </label>
      );
    }

    if (p.type === 'select') {
      return (
        <div key={p.key} className="flex items-center justify-between gap-2 py-0.5">
          <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            {p.label}
          </label>
          <select
            value={String(val)}
            onChange={(e) => setEffectParam(fx.uid, p.key, e.target.value, true)}
            className="border bg-transparent px-1.5 py-0.5 text-[11px] outline-none cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            {p.options?.map((o) => (
              <option key={o.value} value={o.value} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      );
    }

    if (p.type === 'color') {
      return (
        <div key={p.key} className="flex items-center justify-between gap-2 py-0.5">
          <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            {p.label}
          </label>
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
              {String(val).toUpperCase()}
            </span>
            <input
              type="color"
              value={String(val)}
              onChange={(e) => setEffectParam(fx.uid, p.key, e.target.value)}
              className="h-4 w-6 cursor-pointer border-0 bg-transparent p-0"
            />
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <aside
      className="ds-drawer-right studio-panel flex w-[256px] shrink-0 flex-col border-l select-none"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex h-9 shrink-0 items-center justify-between border-b px-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="truncate text-[11.5px] font-semibold tracking-tight">{fx.name}</h2>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => randomizeEffect(fx.uid)}
            title="Randomize"
            className="ds-press p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <Shuffle className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => resetEffect(fx.uid)}
            title="Reset"
            className="ds-press p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>
      </div>

      <div key={fx.uid} className="ds-panel-fade studio-scroll flex-1 overflow-y-auto px-3.5 py-3.5 space-y-4">
        {/* Blending */}
        <div className="space-y-2.5 border-b pb-3.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>Blend</label>
            <select
              value={fx.blendMode}
              onChange={(e) => setEffectBlendMode(fx.uid, e.target.value as BlendMode)}
              className="border bg-transparent px-1.5 py-0.5 text-[11px] outline-none cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {BLEND_MODES.map((m) => (
                <option key={m.value} value={m.value} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-0.5">
            <div className="flex items-center justify-between text-[11px]">
              <span style={{ color: 'var(--text-secondary)' }}>Opacity</span>
              <span className="font-mono text-[10.5px] tabular-nums">{Math.round(fx.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              className="studio-slider"
              style={sliderFillStyle(fx.opacity, 0, 1)}
              min={0}
              max={1}
              step={0.01}
              value={fx.opacity}
              onChange={(e) => setEffectOpacity(fx.uid, Number(e.target.value))}
            />
          </div>
        </div>

        {/* Parameters */}
        <div className="space-y-3">{def.params.map(renderControl)}</div>

        {/* Palette */}
        <div className="border-t pt-3.5 space-y-2" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-[11px]">
            <span style={{ color: 'var(--text-secondary)' }}>Palette</span>
            <button
              type="button"
              onClick={() => setLeftTab('palettes')}
              className="hover:underline cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Edit
            </button>
          </div>
          <button
            type="button"
            onClick={() => setLeftTab('palettes')}
            className="flex h-5 w-full border overflow-hidden cursor-pointer"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            {palette.colors.map((hex, i) => (
              <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
            ))}
          </button>
          <div className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {palette.name} ({palette.colors.length})
          </div>
        </div>
      </div>
    </aside>
  );
}
