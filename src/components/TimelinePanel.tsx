import {
  ChevronLeft,
  ChevronRight,
  Diamond,
  Film,
  Pause,
  Play,
  Repeat,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { useEditorStore } from '../stores/editorStore';
import type { EasingType } from '../types/studio';

export function TimelinePanel() {
  const timelineOpen = useEditorStore((s) => s.timelineOpen);
  const timelineHeight = useEditorStore((s) => s.timelineHeight);
  const setTimelineOpen = useEditorStore((s) => s.setTimelineOpen);
  const setTimelineHeight = useEditorStore((s) => s.setTimelineHeight);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);

  const asset = useEditorStore((s) => s.asset);
  const stack = useEditorStore((s) => s.stack);
  const keyframes = useEditorStore((s) => s.keyframes);
  const animation = useEditorStore((s) => s.animation);
  const playheadTime = useEditorStore((s) => s.playheadTime);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const setPlayheadTime = useEditorStore((s) => s.setPlayheadTime);
  const setIsPlaying = useEditorStore((s) => s.setIsPlaying);
  const updateAnimation = useEditorStore((s) => s.updateAnimation);
  const deleteKeyframe = useEditorStore((s) => s.deleteKeyframe);
  const updateKeyframeEasing = useEditorStore((s) => s.updateKeyframeEasing);
  const clearKeyframes = useEditorStore((s) => s.clearKeyframes);

  const [selectedKfId, setSelectedKfId] = useState<string | null>(null);
  const rulerRef = useRef<HTMLDivElement>(null);

  if (!timelineOpen) return null;

  const duration = Math.max(0.5, animation.duration);
  const step = 1 / Math.max(1, animation.fps);
  const selectedKf = keyframes.find((k) => k.id === selectedKfId);

  const tracksMap = new Map<string, { label: string; effectUid: string; paramKey: string; items: typeof keyframes }>();
  for (const kf of keyframes) {
    const id = `${kf.effectUid}::${kf.paramKey}`;
    const fx = stack.find((e) => e.uid === kf.effectUid);
    if (!tracksMap.has(id)) {
      tracksMap.set(id, {
        label: `${fx?.name ?? 'Effect'} · ${kf.paramKey}`,
        effectUid: kf.effectUid,
        paramKey: kf.paramKey,
        items: [],
      });
    }
    tracksMap.get(id)!.items.push(kf);
  }
  const tracks = Array.from(tracksMap.values());

  const scrubFromClientX = (clientX: number) => {
    if (!rulerRef.current) return;
    const rect = rulerRef.current.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    setPlayheadTime(frac * duration);
  };

  const handleResizeStart = (e: React.MouseEvent) => {
    const startY = e.clientY;
    const startH = timelineHeight;
    const onMove = (ev: MouseEvent) => setTimelineHeight(startH + (startY - ev.clientY));
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const ticks = [];
  const tickCount = Math.min(12, Math.max(4, Math.round(duration * 2)));
  for (let i = 0; i <= tickCount; i++) {
    ticks.push((i / tickCount) * duration);
  }

  return (
    <section
      className="ds-drawer-bottom studio-panel flex shrink-0 flex-col border-t select-none"
      style={{
        height: timelineHeight,
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div
        onMouseDown={handleResizeStart}
        className="h-1 w-full cursor-ns-resize transition-colors hover:bg-[var(--accent)]"
      />

      {/* Transport Bar */}
      <div
        className="flex h-10 shrink-0 items-center justify-between gap-3 border-b px-4 text-[11px]"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setPlayheadTime(0); }}
            title="Stop"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.max(0, playheadTime - step))}
            title="Previous frame"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            title="Play / Pause (Space)"
            className="ds-press flex h-6 w-6 items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[0.5px]" />}
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.min(duration, playheadTime + step))}
            title="Next frame"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateAnimation({ loop: !animation.loop })}
            title="Loop"
            className="ds-press p-1.5 cursor-pointer"
            style={{
              backgroundColor: animation.loop ? 'var(--bg-surface-strong)' : 'transparent',
              color: animation.loop ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <span className="ml-2 font-mono text-[11px] tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {playheadTime.toFixed(2)}s
            <span style={{ color: 'var(--text-muted)' }}> / {duration.toFixed(2)}s</span>
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {selectedKf && (
            <div className="flex items-center gap-1.5 border-r pr-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <select
                value={selectedKf.easing}
                onChange={(e) => updateKeyframeEasing(selectedKf.id, e.target.value as EasingType)}
                className="rounded-md px-1.5 py-0.5 text-[10.5px] outline-none cursor-pointer"
                style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
              >
                <option value="linear" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Linear</option>
                <option value="ease-in" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease In</option>
                <option value="ease-out" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease Out</option>
                <option value="ease-in-out" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease In-Out</option>
              </select>
              <button
                type="button"
                onClick={() => { deleteKeyframe(selectedKf.id); setSelectedKfId(null); }}
                title="Delete keyframe"
                className="ds-press rounded-md p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}

          <label className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            FPS
            <input
              type="number"
              min={4}
              max={30}
              value={animation.fps}
              onChange={(e) => updateAnimation({ fps: Math.max(4, Math.min(30, Number(e.target.value) || 12)) })}
              className="w-11 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            />
          </label>
          <label className="flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            Dur
            <input
              type="number"
              min={0.5}
              max={30}
              step={0.5}
              value={Number(animation.duration.toFixed(1))}
              onChange={(e) => {
                const d = Math.max(0.5, Math.min(30, Number(e.target.value) || 3));
                updateAnimation({ duration: d, endTime: d });
              }}
              className="w-12 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-primary)' }}
            />
          </label>

          {keyframes.length > 0 && (
            <button
              type="button"
              onClick={clearKeyframes}
              className="ds-press rounded-md px-2 py-1 text-[10.5px] hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModal('export')}
            className="ds-press inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
          >
            <Film className="h-3 w-3" />
            Export
          </button>
          <button
            type="button"
            onClick={() => setTimelineOpen(false)}
            title="Collapse timeline"
            className="ds-press rounded-full p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks & Ruler */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="w-48 shrink-0 border-r" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex h-7 items-center border-b px-4 text-[10px] font-medium" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            Tracks
          </div>
          <div className="studio-scroll h-[calc(100%-28px)] overflow-y-auto">
            {asset?.kind === 'video' && (
              <div className="flex h-8 items-center truncate border-b px-4 text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                {asset.name}
              </div>
            )}
            {tracks.map((tr) => (
              <div
                key={`${tr.effectUid}::${tr.paramKey}`}
                className="flex h-8 items-center truncate border-b px-4 text-[11px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {tr.label}
              </div>
            ))}
            {!tracks.length && asset?.kind !== 'video' && (
              <div className="p-4 text-[10.5px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Hover any slider in the Inspector and click the diamond to animate it.
              </div>
            )}
          </div>
        </div>

        <div className="relative min-w-0 flex-1 overflow-hidden">
          <div
            ref={rulerRef}
            onMouseDown={(e) => {
              scrubFromClientX(e.clientX);
              const onMove = (ev: MouseEvent) => scrubFromClientX(ev.clientX);
              const onUp = () => {
                window.removeEventListener('mousemove', onMove);
                window.removeEventListener('mouseup', onUp);
              };
              window.addEventListener('mousemove', onMove);
              window.addEventListener('mouseup', onUp);
            }}
            className="relative h-7 cursor-ew-resize border-b"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {ticks.map((t, i) => (
              <div
                key={i}
                className="absolute bottom-0 top-0 flex items-center pl-1.5 font-mono text-[9.5px] tabular-nums"
                style={{ left: `${(t / duration) * 100}%`, color: 'var(--text-muted)' }}
              >
                <span>{t.toFixed(1)}s</span>
              </div>
            ))}
          </div>

          <div className="studio-scroll relative h-[calc(100%-28px)] overflow-y-auto">
            {asset?.kind === 'video' && (
              <div className="flex h-8 items-center border-b px-1" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="h-5 w-full rounded-md" style={{ backgroundColor: 'var(--accent-soft)' }} />
              </div>
            )}
            {tracks.map((tr) => (
              <div key={`${tr.effectUid}::${tr.paramKey}`} className="relative h-8 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {tr.items.map((kf) => (
                  <button
                    key={kf.id}
                    type="button"
                    onClick={() => {
                      setSelectedKfId(kf.id);
                      setPlayheadTime(kf.time);
                    }}
                    title={`${kf.paramKey}: ${kf.value.toFixed(2)} @ ${kf.time.toFixed(2)}s (${kf.easing})`}
                    className="ds-press absolute top-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                    style={{
                      left: `${(kf.time / duration) * 100}%`,
                      color: kf.id === selectedKfId ? 'var(--accent)' : 'var(--text-primary)',
                    }}
                  >
                    <Diamond className="h-3.5 w-3.5" fill="currentColor" />
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Playhead */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 z-10 w-[1.5px]"
            style={{
              left: `${(playheadTime / duration) * 100}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>
      </div>
    </section>
  );
}
