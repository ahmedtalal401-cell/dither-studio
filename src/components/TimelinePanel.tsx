import {
  ChevronLeft,
  ChevronRight,
  Diamond,
  Film,
  Pause,
  Play,
  Repeat,
  Rewind,
  SkipBack,
  SkipForward,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { extractVideoFilmstrip } from '../services/mediaLoader';
import { useEditorStore } from '../stores/editorStore';
import type { EasingType } from '../types/studio';

function formatTime(t: number): string {
  const s = Math.max(0, t);
  const mins = Math.floor(s / 60);
  const secs = Math.floor(s % 60);
  const hundredths = Math.floor((s - Math.floor(s)) * 100);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(hundredths).padStart(2, '0')}`;
}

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
  const [filmstrip, setFilmstrip] = useState<string[]>([]);
  const rulerRef = useRef<HTMLDivElement>(null);

  // Extract lightweight video thumbnails after giving the main player decoder priority
  useEffect(() => {
    if (!asset || asset.kind !== 'video') {
      setFilmstrip([]);
      return;
    }
    let alive = true;
    setFilmstrip([]);
    const timer = window.setTimeout(() => {
      extractVideoFilmstrip(asset.srcUrl, 6, () => !alive).then((thumbs) => {
        if (alive) setFilmstrip(thumbs);
      });
    }, 280);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [asset]);

  if (!timelineOpen) return null;

  const duration = Math.max(0.5, animation.duration);
  const startT = Math.max(0, Math.min(duration, animation.startTime));
  const endT = Math.max(startT + 0.1, Math.min(duration, animation.endTime || duration));
  const fps = Math.max(1, animation.fps);
  const frameStep = 1 / fps;
  const currentFrame = Math.floor(playheadTime * fps);
  const totalFrames = Math.max(1, Math.ceil(duration * fps));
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
  const tickCount = Math.min(10, Math.max(4, Math.round(duration)));
  for (let i = 0; i <= tickCount; i++) {
    ticks.push((i / tickCount) * duration);
  }

  return (
    <section
      className="ds-drawer-bottom studio-panel flex shrink-0 flex-col border-t select-none"
      style={{ height: timelineHeight, borderColor: 'var(--border-subtle)' }}
    >
      <div
        onMouseDown={handleResizeStart}
        className="h-1 w-full cursor-ns-resize transition-colors hover:bg-[var(--text-primary)]"
      />

      {/* Clean Corporate Transport Bar */}
      <div
        className="flex h-10 shrink-0 items-center justify-between gap-3 border-b px-3 text-[11px]"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setPlayheadTime(startT); }}
            title="Go to Start"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.max(0, playheadTime - 1))}
            title="Rewind 1 second"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <Rewind className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.max(0, playheadTime - frameStep))}
            title="Previous frame"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            title="Play / Pause (Space)"
            className="ds-press mx-1 flex h-6 w-7 items-center justify-center cursor-pointer"
            style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
          >
            {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 translate-x-[0.5px]" />}
          </button>
          <button
            type="button"
            onClick={() => setPlayheadTime(Math.min(duration, playheadTime + frameStep))}
            title="Next frame"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => { setIsPlaying(false); setPlayheadTime(endT); }}
            title="Go to End"
            className="ds-press p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateAnimation({ loop: !animation.loop })}
            title="Loop"
            className="ds-press ml-1 p-1.5 cursor-pointer"
            style={{
              backgroundColor: animation.loop ? 'var(--bg-surface-strong)' : 'transparent',
              color: animation.loop ? 'var(--text-primary)' : 'var(--text-muted)',
            }}
          >
            <Repeat className="h-3.5 w-3.5" />
          </button>

          <span className="ml-2.5 font-mono text-[10.5px] tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {formatTime(playheadTime)}
            <span style={{ color: 'var(--text-muted)' }}> / {formatTime(duration)} · F{currentFrame}/{totalFrames}</span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Trim In / Out */}
          <div className="hidden lg:flex items-center gap-1 border-r pr-2" style={{ borderColor: 'var(--border-subtle)' }}>
            <button
              type="button"
              onClick={() => updateAnimation({ startTime: Math.min(playheadTime, endT - 0.1) })}
              title="Set trim start to playhead"
              className="ds-press border px-1.5 py-0.5 font-mono text-[10px] hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              In {startT.toFixed(1)}s
            </button>
            <button
              type="button"
              onClick={() => updateAnimation({ endTime: Math.max(playheadTime, startT + 0.1) })}
              title="Set trim end to playhead"
              className="ds-press border px-1.5 py-0.5 font-mono text-[10px] hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            >
              Out {endT.toFixed(1)}s
            </button>
          </div>

          {selectedKf && (
            <div className="flex items-center gap-1 border-r pr-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <select
                value={selectedKf.easing}
                onChange={(e) => updateKeyframeEasing(selectedKf.id, e.target.value as EasingType)}
                className="border bg-transparent px-1.5 py-0.5 text-[10px] outline-none cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="linear" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Linear</option>
                <option value="ease-in" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease In</option>
                <option value="ease-out" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease Out</option>
                <option value="ease-in-out" style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Ease In-Out</option>
              </select>
              <button
                type="button"
                onClick={() => { deleteKeyframe(selectedKf.id); setSelectedKfId(null); }}
                className="p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}

          <select
            aria-label="Playback speed"
            value={animation.playbackSpeed}
            onChange={(e) => updateAnimation({ playbackSpeed: Number(e.target.value) })}
            className="border bg-transparent px-1.5 py-0.5 font-mono text-[10px] outline-none cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value={0.5} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>0.5×</option>
            <option value={1} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>1×</option>
            <option value={1.5} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>1.5×</option>
            <option value={2} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>2×</option>
          </select>

          <label className="hidden sm:flex items-center gap-1 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
            FPS
            <input
              type="number"
              min={4}
              max={30}
              value={animation.fps}
              onChange={(e) => updateAnimation({ fps: Math.max(4, Math.min(30, Number(e.target.value) || 12)) })}
              className="w-10 border bg-transparent px-1 py-0.5 text-center tabular-nums outline-none"
              style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>

          {keyframes.length > 0 && (
            <button
              type="button"
              onClick={clearKeyframes}
              className="px-1.5 py-0.5 text-[10px] hover:underline cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModal('export')}
            className="ds-press inline-flex items-center gap-1 px-2.5 py-1 text-[10.5px] font-semibold uppercase tracking-[0.04em] cursor-pointer"
            style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
          >
            <Film className="h-3 w-3" />
            Export
          </button>
          <button
            type="button"
            onClick={() => setTimelineOpen(false)}
            className="p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Tracks & Filmstrip */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="w-40 shrink-0 border-r" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex h-6 items-center border-b px-3 font-mono text-[9.5px] uppercase" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
            Track
          </div>
          <div className="studio-scroll h-[calc(100%-24px)] overflow-y-auto">
            {asset?.kind === 'video' && (
              <div className="flex h-12 items-center truncate border-b px-3 text-[11px] font-medium" style={{ borderColor: 'var(--border-subtle)' }}>
                {asset.name}
              </div>
            )}
            {tracks.map((tr) => (
              <div
                key={`${tr.effectUid}::${tr.paramKey}`}
                className="flex h-7 items-center truncate border-b px-3 text-[10.5px]"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                {tr.label}
              </div>
            ))}
            {!tracks.length && asset?.kind !== 'video' && (
              <div className="p-3 text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                Use the diamond icon on any slider to keyframe.
              </div>
            )}
          </div>
        </div>

        <div className="relative min-w-0 flex-1 overflow-hidden">
          {/* Interactive Ruler */}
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
            className="relative h-6 cursor-ew-resize border-b"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {ticks.map((t, i) => (
              <div
                key={i}
                className="absolute bottom-0 top-0 flex items-center pl-1 font-mono text-[9px] tabular-nums"
                style={{ left: `${(t / duration) * 100}%`, color: 'var(--text-muted)' }}
              >
                {t.toFixed(1)}s
              </div>
            ))}
          </div>

          <div
            className="studio-scroll relative h-[calc(100%-24px)] overflow-y-auto"
            onMouseDown={(e) => {
              if ((e.target as HTMLElement).closest('button')) return;
              scrubFromClientX(e.clientX);
            }}
          >
            {/* Trim shading outside In / Out */}
            {startT > 0.02 && (
              <div
                className="pointer-events-none absolute bottom-0 left-0 top-0 z-[5] bg-black/55"
                style={{ width: `${(startT / duration) * 100}%` }}
              />
            )}
            {endT < duration - 0.02 && (
              <div
                className="pointer-events-none absolute bottom-0 right-0 top-0 z-[5] bg-black/55"
                style={{ width: `${((duration - endT) / duration) * 100}%` }}
              />
            )}

            {/* Real video filmstrip */}
            {asset?.kind === 'video' && (
              <div className="flex h-12 w-full overflow-hidden border-b" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                {filmstrip.length > 0 ? (
                  filmstrip.map((src, i) => (
                    <img
                      key={i}
                      src={src}
                      alt={`Frame ${i + 1}`}
                      draggable={false}
                      className="h-full min-w-0 flex-1 object-cover border-r grayscale opacity-90"
                      style={{ borderColor: 'rgba(0,0,0,0.4)' }}
                    />
                  ))
                ) : (
                  <div className="flex h-full w-full items-center px-3 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    Loading video filmstrip…
                  </div>
                )}
              </div>
            )}

            {tracks.map((tr) => (
              <div key={`${tr.effectUid}::${tr.paramKey}`} className="relative h-7 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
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
                      color: kf.id === selectedKfId ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    <Diamond className="h-3 w-3" fill="currentColor" />
                  </button>
                ))}
              </div>
            ))}
          </div>

          {/* Razor Playhead */}
          <div
            className="pointer-events-none absolute bottom-0 top-0 z-10 w-[1.5px]"
            style={{
              left: `${(playheadTime / duration) * 100}%`,
              backgroundColor: 'var(--text-primary)',
            }}
          />
        </div>
      </div>
    </section>
  );
}
