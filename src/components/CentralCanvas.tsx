import {
  Columns2,
  Eye,
  Film,
  Grid,
  Loader2,
  Minus,
  Plus,
  Upload,
} from 'lucide-react';
import { type DragEvent, type MouseEvent, type WheelEvent, useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../stores/editorStore';
import type { CanvasBgMode } from '../types/studio';

interface CentralCanvasProps {
  originalCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  outputCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  onFilesDrop: (files: FileList) => void;
  onImportClick: () => void;
  onFitCanvas: () => void;
  onVideoReady: () => void;
}

export function CentralCanvas({
  originalCanvasRef,
  outputCanvasRef,
  videoRef,
  onFilesDrop,
  onImportClick,
  onFitCanvas,
  onVideoReady,
}: CentralCanvasProps) {
  const asset = useEditorStore((s) => s.asset);
  const canvas = useEditorStore((s) => s.canvas);
  const updateCanvas = useEditorStore((s) => s.updateCanvas);
  const timelineOpen = useEditorStore((s) => s.timelineOpen);
  const setTimelineOpen = useEditorStore((s) => s.setTimelineOpen);
  const isRendering = useEditorStore((s) => s.isRendering);
  const renderMs = useEditorStore((s) => s.renderMs);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [draggingFile, setDraggingFile] = useState(false);
  const [panning, setPanning] = useState(false);
  const [isWheeling, setIsWheeling] = useState(false);
  const wheelTimerRef = useRef<number | null>(null);
  const panStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });
  const draggingSplitRef = useRef(false);

  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsWheeling(true);
    if (wheelTimerRef.current) window.clearTimeout(wheelTimerRef.current);
    wheelTimerRef.current = window.setTimeout(() => setIsWheeling(false), 120);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    updateCanvas({ zoom: Math.max(0.1, Math.min(12, canvas.zoom * factor)) });
  };

  const onMouseDown = (e: MouseEvent<HTMLDivElement>) => {
    if (e.button === 1 || (e.button === 0 && !draggingSplitRef.current)) {
      setPanning(true);
      panStartRef.current = { x: e.clientX, y: e.clientY, panX: canvas.panX, panY: canvas.panY };
    }
  };

  useEffect(() => {
    const onMove = (e: globalThis.MouseEvent) => {
      if (draggingSplitRef.current && outputCanvasRef.current) {
        const rect = outputCanvasRef.current.getBoundingClientRect();
        const pos = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / Math.max(1, rect.width)));
        updateCanvas({ splitPos: pos });
        return;
      }
      if (panning) {
        const dx = e.clientX - panStartRef.current.x;
        const dy = e.clientY - panStartRef.current.y;
        updateCanvas({ panX: panStartRef.current.panX + dx, panY: panStartRef.current.panY + dy });
      }
    };
    const onUp = () => {
      draggingSplitRef.current = false;
      setPanning(false);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [panning, updateCanvas, outputCanvasRef]);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDraggingFile(false);
    if (e.dataTransfer.files?.length) onFilesDrop(e.dataTransfer.files);
  };

  const stageBgClass = canvas.bgMode === 'checker' ? 'studio-checkerboard' : '';
  const stageBgStyle =
    canvas.bgMode === 'dark'
      ? { backgroundColor: '#000000' }
      : canvas.bgMode === 'light'
      ? { backgroundColor: '#ffffff' }
      : canvas.bgMode === 'custom'
      ? { backgroundColor: canvas.customBg }
      : undefined;

  const displayW = asset?.width ?? 800;
  const displayH = asset?.height ?? 600;
  const smoothTransform = !panning && !isWheeling;

  return (
    <main
      className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg-app)' }}
      onDragOver={(e) => {
        e.preventDefault();
        setDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDraggingFile(false);
      }}
      onDrop={handleDrop}
    >
      {/* Kept inside viewport with tiny size & near-zero opacity so hardware decoders never throttle */}
      <video
        key={asset?.kind === 'video' ? asset.srcUrl : 'no-video'}
        ref={videoRef}
        src={asset?.kind === 'video' ? asset.srcUrl : undefined}
        muted
        playsInline
        preload="auto"
        onLoadedData={onVideoReady}
        onCanPlay={onVideoReady}
        onSeeked={onVideoReady}
        onPlay={onVideoReady}
        className="pointer-events-none fixed bottom-0 right-0 -z-10 h-[2px] w-[2px] opacity-[0.01]"
      />

      {/* Unobstructed Gallery Canvas */}
      <div
        ref={viewportRef}
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        className={`relative flex flex-1 items-center justify-center overflow-hidden ${panning ? 'cursor-grabbing' : 'cursor-grab'}`}
      >
        {!asset ? (
          <div className="ds-panel-fade flex max-w-xs flex-col items-center gap-3 text-center p-6">
            <Upload className="h-5 w-5 opacity-40" />
            <h2 className="text-xs font-semibold uppercase tracking-[0.06em]">Drop media to start</h2>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              PNG, JPG, WebP, GIF, BMP, SVG, MP4, WebM. Processed locally.
            </p>
            <button
              type="button"
              onClick={onImportClick}
              className="ds-press mt-1 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
            >
              Open File
            </button>
          </div>
        ) : (
          <div
            className={`relative overflow-hidden ${stageBgClass}`}
            style={{
              ...stageBgStyle,
              width: displayW,
              height: displayH,
              transform: `translate(${canvas.panX}px, ${canvas.panY}px) scale(${canvas.zoom})`,
              transformOrigin: 'center center',
              transition: smoothTransform ? 'transform 220ms var(--ease-sharp)' : 'none',
              boxShadow: 'var(--canvas-shadow)',
              flexShrink: 0,
            }}
          >
            <canvas
              ref={outputCanvasRef}
              className={`block h-full w-full ${canvas.pixelated ? 'pixelated' : ''}`}
              style={{ opacity: canvas.showOriginal ? 0 : 1, transition: 'opacity 140ms var(--ease-sharp)' }}
            />
            <canvas
              ref={originalCanvasRef}
              className={`pointer-events-none absolute inset-0 h-full w-full ${canvas.pixelated ? 'pixelated' : ''}`}
              style={{
                opacity: canvas.showOriginal || canvas.showSplit ? 1 : 0,
                clipPath:
                  canvas.showSplit && !canvas.showOriginal
                    ? `inset(0 ${(1 - canvas.splitPos) * 100}% 0 0)`
                    : undefined,
                transition: 'opacity 140ms var(--ease-sharp)',
              }}
            />
            {canvas.showSplit && !canvas.showOriginal && (
              <div
                onMouseDown={(e) => {
                  e.stopPropagation();
                  draggingSplitRef.current = true;
                }}
                className="absolute inset-y-0 z-10 w-[1px] cursor-ew-resize"
                style={{ left: `${canvas.splitPos * 100}%`, backgroundColor: '#ffffff' }}
              >
                <div
                  className="absolute left-1/2 top-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center border"
                  style={{ backgroundColor: '#000000', borderColor: '#ffffff', color: '#ffffff' }}
                >
                  <Columns2 className="h-3 w-3" />
                </div>
              </div>
            )}
          </div>
        )}

        {draggingFile && (
          <div
            className="ds-backdrop-in pointer-events-none absolute inset-4 z-30 flex flex-col items-center justify-center gap-2 border border-dashed"
            style={{ backgroundColor: 'rgba(8,8,8,0.88)', borderColor: '#ffffff', color: '#ffffff' }}
          >
            <Upload className="h-5 w-5" />
            <span className="text-xs font-medium uppercase tracking-[0.06em]">Release to open</span>
          </div>
        )}

        {isRendering && (
          <div
            className="ds-panel-fade pointer-events-none absolute right-3 top-3 flex items-center gap-1.5 border px-2 py-1 font-mono text-[10px]"
            style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            <Loader2 className="h-3 w-3 animate-spin" />
            render
          </div>
        )}
      </div>

      {/* Razor-thin monochrome status & viewport bar */}
      <div
        className="studio-panel flex h-8 shrink-0 items-center justify-between gap-3 border-t px-3 font-mono text-[10.5px] select-none"
        style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
      >
        <div className="min-w-0 truncate tabular-nums" style={{ color: 'var(--text-muted)' }}>
          {asset ? `${asset.width}×${asset.height} · ${asset.kind === 'video' ? 'VID' : asset.mimeType.replace('image/', '').toUpperCase()}${renderMs > 0 ? ` · ${renderMs}ms` : ''}` : ''}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <select
            aria-label="Preview quality"
            value={canvas.previewScale}
            onChange={(e) => updateCanvas({ previewScale: Number(e.target.value) })}
            className="bg-transparent px-1.5 py-0.5 text-[10.5px] outline-none cursor-pointer"
            style={{ color: 'var(--text-primary)' }}
          >
            <option value={0.5} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>50%</option>
            <option value={0.75} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>75%</option>
            <option value={1} style={{ backgroundColor: 'var(--bg-panel-solid)' }}>100%</option>
          </select>

          <div className="mx-1 h-3 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          {(['checker', 'dark', 'light'] as CanvasBgMode[]).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => updateCanvas({ bgMode: mode })}
              title={`BG: ${mode}`}
              className="ds-press p-1 cursor-pointer"
              style={{
                backgroundColor: canvas.bgMode === mode ? 'var(--bg-surface-strong)' : 'transparent',
                color: canvas.bgMode === mode ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {mode === 'checker' ? (
                <Grid className="h-3 w-3" />
              ) : (
                <span
                  className="block h-2.5 w-2.5 border"
                  style={{
                    backgroundColor: mode === 'dark' ? '#000000' : '#ffffff',
                    borderColor: 'var(--border-strong)',
                  }}
                />
              )}
            </button>
          ))}

          <div className="mx-1 h-3 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <button
            type="button"
            onClick={() => updateCanvas({ showOriginal: !canvas.showOriginal })}
            className="ds-press inline-flex items-center gap-1 px-2 py-0.5 cursor-pointer"
            style={{
              backgroundColor: canvas.showOriginal ? 'var(--bg-active)' : 'transparent',
              color: canvas.showOriginal ? 'var(--bg-active-text)' : 'var(--text-secondary)',
            }}
          >
            <Eye className="h-3 w-3" />
            <span className="hidden sm:inline font-sans">Orig</span>
          </button>
          <button
            type="button"
            onClick={() => updateCanvas({ showSplit: !canvas.showSplit, showOriginal: false })}
            className="ds-press inline-flex items-center gap-1 px-2 py-0.5 cursor-pointer"
            style={{
              backgroundColor: canvas.showSplit ? 'var(--bg-active)' : 'transparent',
              color: canvas.showSplit ? 'var(--bg-active-text)' : 'var(--text-secondary)',
            }}
          >
            <Columns2 className="h-3 w-3" />
            <span className="hidden sm:inline font-sans">Split</span>
          </button>
          <button
            type="button"
            onClick={() => setTimelineOpen(!timelineOpen)}
            className="ds-press inline-flex items-center gap-1 px-2 py-0.5 cursor-pointer"
            style={{
              backgroundColor: timelineOpen ? 'var(--bg-active)' : 'transparent',
              color: timelineOpen ? 'var(--bg-active-text)' : 'var(--text-secondary)',
            }}
          >
            <Film className="h-3 w-3" />
            <span className="hidden sm:inline font-sans">Time</span>
          </button>

          <div className="mx-1 h-3 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

          <button type="button" onClick={() => updateCanvas({ zoom: Math.max(0.1, canvas.zoom * 0.84) })} className="p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <Minus className="h-3 w-3" />
          </button>
          <button type="button" onClick={onFitCanvas} title="Fit (0)" className="w-11 text-center tabular-nums hover:bg-[var(--bg-hover)] cursor-pointer" style={{ color: 'var(--text-primary)' }}>
            {Math.round(canvas.zoom * 100)}%
          </button>
          <button type="button" onClick={() => updateCanvas({ zoom: Math.min(12, canvas.zoom * 1.19) })} className="p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <Plus className="h-3 w-3" />
          </button>
        </div>
      </div>
    </main>
  );
}
