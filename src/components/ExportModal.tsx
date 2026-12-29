import { Copy, Download, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  copyImageDataToClipboard,
  exportAnimatedGif,
  exportPngSequenceZip,
  exportSingleImage,
  exportWebMAnimation,
  triggerBlobDownload,
} from '../services/exportService';
import { useEditorStore } from '../stores/editorStore';
import type { ExportOptions } from '../types/studio';

interface ExportModalProps {
  getFullResRendered: () => Promise<ImageData | null>;
  getSourceFrameAtTime: (time: number) => Promise<ImageData>;
}

export function ExportModal({ getFullResRendered, getSourceFrameAtTime }: ExportModalProps) {
  const activeModal = useEditorStore((s) => s.activeModal);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);
  const asset = useEditorStore((s) => s.asset);
  const projectName = useEditorStore((s) => s.projectName);
  const stack = useEditorStore((s) => s.stack);
  const palette = useEditorStore((s) => s.palette);
  const keyframes = useEditorStore((s) => s.keyframes);
  const animation = useEditorStore((s) => s.animation);
  const toast = useEditorStore((s) => s.toast);

  const [opts, setOpts] = useState<ExportOptions>({
    format: 'png',
    width: asset?.width ?? 1200,
    height: asset?.height ?? 900,
    keepAspect: true,
    scalePct: 100,
    quality: 0.92,
    transparentBg: true,
    bgColor: '#f4f3ef',
    filename: projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dither-studio',
    svgMode: 'spans',
    svgThreshold: 128,
    svgInvert: false,
    svgSimplify: 0.7,
    svgMinPathSize: 1,
    svgColor: '#111111',
    gifFps: animation.fps,
    gifLoop: animation.loop,
  });

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (activeModal !== 'export') return;
    const baseW = asset?.width ?? 1200;
    const baseH = asset?.height ?? 900;
    setOpts((prev) => ({
      ...prev,
      width: Math.round(baseW * (prev.scalePct / 100)),
      height: Math.round(baseH * (prev.scalePct / 100)),
      filename: projectName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'dither-studio',
      gifFps: animation.fps,
      gifLoop: animation.loop,
    }));

    let mounted = true;
    (async () => {
      const rendered = await getFullResRendered();
      if (!rendered || !mounted) return;
      const c = document.createElement('canvas');
      c.width = rendered.width;
      c.height = rendered.height;
      c.getContext('2d')!.putImageData(rendered, 0, 0);
      setPreviewUrl(c.toDataURL('image/png'));
    })();
    return () => { mounted = false; };
  }, [activeModal, asset, projectName, animation.fps, animation.loop, getFullResRendered]);

  if (activeModal !== 'export') return null;

  const isAnim = opts.format === 'gif' || opts.format === 'webm' || opts.format === 'png-sequence';
  const baseW = asset?.width ?? 1200;
  const baseH = asset?.height ?? 900;
  const aspect = baseW / Math.max(1, baseH);

  const handleExport = async () => {
    setBusy(true);
    setProgress(0);
    cancelRef.current = false;
    try {
      if (isAnim) {
        if (opts.format === 'gif') {
          const blob = await exportAnimatedGif(
            getSourceFrameAtTime,
            stack,
            palette.colors,
            keyframes,
            animation.startTime,
            animation.endTime,
            opts.gifFps,
            opts.gifLoop,
            setProgress,
            () => cancelRef.current
          );
          triggerBlobDownload(blob, `${opts.filename}.gif`);
          toast('Exported animated GIF', 'success');
        } else if (opts.format === 'webm') {
          const blob = await exportWebMAnimation(
            getSourceFrameAtTime,
            stack,
            palette.colors,
            keyframes,
            animation.startTime,
            animation.endTime,
            opts.gifFps,
            setProgress,
            () => cancelRef.current
          );
          triggerBlobDownload(blob, `${opts.filename}.webm`);
          toast('Exported WebM video', 'success');
        } else {
          const blob = await exportPngSequenceZip(
            getSourceFrameAtTime,
            stack,
            palette.colors,
            keyframes,
            animation.startTime,
            animation.endTime,
            opts.gifFps,
            opts.filename,
            setProgress,
            () => cancelRef.current
          );
          triggerBlobDownload(blob, `${opts.filename}-frames.zip`);
          toast('Exported PNG sequence ZIP', 'success');
        }
      } else {
        const rendered = await getFullResRendered();
        if (!rendered) throw new Error('No image loaded to export.');
        const { blob, filename, pathCount } = await exportSingleImage(rendered, opts);
        triggerBlobDownload(blob, filename);
        toast(
          opts.format === 'svg'
            ? `Exported SVG vector (${pathCount?.toLocaleString() ?? 0} paths)`
            : `Exported ${filename}`,
          'success'
        );
      }
      setActiveModal('none');
    } catch (err) {
      if ((err as Error).message !== 'Export cancelled') {
        toast(err instanceof Error ? err.message : 'Export failed', 'error');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    try {
      const rendered = await getFullResRendered();
      if (!rendered) throw new Error('No image available');
      await copyImageDataToClipboard(rendered);
      toast('Copied processed image to clipboard', 'success');
    } catch {
      toast('Clipboard copy failed in this browser context.', 'error');
    }
  };

  return (
    <div className="ds-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="ds-modal-in studio-glass flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-[12px] font-bold uppercase tracking-[0.06em]">Export</h2>
          <button type="button" onClick={() => setActiveModal('none')} className="ds-press p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid flex-1 gap-4 overflow-y-auto p-4 md:grid-cols-2 studio-scroll">
          {/* Preview */}
          <div className="flex flex-col gap-2">
            <div className="studio-checkerboard flex aspect-[4/3] items-center justify-center overflow-hidden rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
              {previewUrl ? (
                <img src={previewUrl} alt="Export preview" className="h-full w-full object-contain pixelated" />
              ) : (
                <span className="text-xs" style={{ color: 'var(--text-muted)' }}>Rendering preview…</span>
              )}
            </div>
            <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
              <span>{opts.width} × {opts.height}px</span>
              <span className="uppercase">{opts.format}</span>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ borderColor: 'var(--border-strong)' }}
            >
              <Copy className="h-3.5 w-3.5" />
              Copy PNG to Clipboard
            </button>
          </div>

          {/* Controls */}
          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <span style={{ color: 'var(--text-secondary)' }}>Filename</span>
              <input
                type="text"
                value={opts.filename}
                onChange={(e) => setOpts({ ...opts, filename: e.target.value })}
                className="w-full rounded border px-2.5 py-1.5 outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </label>

            <div className="space-y-1">
              <span style={{ color: 'var(--text-secondary)' }}>Format</span>
              <div className="grid grid-cols-4 gap-1.5">
                {(['png', 'jpeg', 'webp', 'bmp', 'svg', 'gif', 'webm', 'png-sequence'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setOpts({ ...opts, format: fmt })}
                    className="rounded border py-1 text-[11px] font-medium uppercase cursor-pointer"
                    style={{
                      backgroundColor: opts.format === fmt ? 'var(--accent)' : 'var(--bg-surface)',
                      borderColor: opts.format === fmt ? 'var(--accent)' : 'var(--border-subtle)',
                      color: opts.format === fmt ? 'var(--accent-text)' : 'var(--text-secondary)',
                    }}
                  >
                    {fmt === 'png-sequence' ? 'ZIP' : fmt}
                  </button>
                ))}
              </div>
            </div>

            {!isAnim && opts.format !== 'svg' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-secondary)' }}>Width (px)</span>
                    <input
                      type="number"
                      min={16}
                      max={8000}
                      value={opts.width}
                      onChange={(e) => {
                        const w = Math.max(16, Number(e.target.value) || 16);
                        setOpts({ ...opts, width: w, height: opts.keepAspect ? Math.round(w / aspect) : opts.height });
                      }}
                      className="w-full rounded border px-2 py-1 font-mono outline-none"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                    />
                  </label>
                  <label className="space-y-1">
                    <span style={{ color: 'var(--text-secondary)' }}>Height (px)</span>
                    <input
                      type="number"
                      min={16}
                      max={8000}
                      value={opts.height}
                      onChange={(e) => {
                        const h = Math.max(16, Number(e.target.value) || 16);
                        setOpts({ ...opts, height: h, width: opts.keepAspect ? Math.round(h * aspect) : opts.width });
                      }}
                      className="w-full rounded border px-2 py-1 font-mono outline-none"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                    />
                  </label>
                </div>
                <label className="block space-y-0.5">
                  <span style={{ color: 'var(--text-secondary)' }}>Scale: {opts.scalePct}%</span>
                  <input
                    type="range"
                    className="studio-slider"
                    min={25}
                    max={200}
                    step={5}
                    value={opts.scalePct}
                    onChange={(e) => {
                      const pct = Number(e.target.value);
                      setOpts({
                        ...opts,
                        scalePct: pct,
                        width: Math.round(baseW * (pct / 100)),
                        height: Math.round(baseH * (pct / 100)),
                      });
                    }}
                  />
                </label>
                {(opts.format === 'jpeg' || opts.format === 'webp') && (
                  <label className="block space-y-0.5">
                    <span style={{ color: 'var(--text-secondary)' }}>Quality: {Math.round(opts.quality * 100)}%</span>
                    <input
                      type="range"
                      className="studio-slider"
                      min={0.2}
                      max={1}
                      step={0.02}
                      value={opts.quality}
                      onChange={(e) => setOpts({ ...opts, quality: Number(e.target.value) })}
                    />
                  </label>
                )}
              </>
            )}

            {opts.format === 'svg' && (
              <div className="space-y-2.5 rounded border p-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-[11px] font-semibold">True Vector Tracing</div>
                <select
                  value={opts.svgMode}
                  onChange={(e) => setOpts({ ...opts, svgMode: e.target.value as 'spans' | 'contours' })}
                  className="w-full rounded border px-2 py-1 text-xs outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-panel)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option value="spans">Pixel Run-Length Paths (Crisp Dither)</option>
                  <option value="contours">Simplified Contours (Print / Cut / Embroidery)</option>
                </select>
                <label className="block space-y-0.5">
                  <span style={{ color: 'var(--text-secondary)' }}>Threshold: {opts.svgThreshold}</span>
                  <input type="range" className="studio-slider" min={10} max={245} value={opts.svgThreshold} onChange={(e) => setOpts({ ...opts, svgThreshold: Number(e.target.value) })} />
                </label>
                {opts.svgMode === 'contours' && (
                  <label className="block space-y-0.5">
                    <span style={{ color: 'var(--text-secondary)' }}>Simplify Epsilon: {opts.svgSimplify}</span>
                    <input type="range" className="studio-slider" min={0} max={3} step={0.1} value={opts.svgSimplify} onChange={(e) => setOpts({ ...opts, svgSimplify: Number(e.target.value) })} />
                  </label>
                )}
                <label className="block space-y-0.5">
                  <span style={{ color: 'var(--text-secondary)' }}>Min Path Size: {opts.svgMinPathSize}</span>
                  <input type="range" className="studio-slider" min={1} max={8} step={1} value={opts.svgMinPathSize} onChange={(e) => setOpts({ ...opts, svgMinPathSize: Number(e.target.value) })} />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={opts.svgInvert} onChange={(e) => setOpts({ ...opts, svgInvert: e.target.checked })} />
                    <span>Invert Mask</span>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Ink</span>
                    <input type="color" value={opts.svgColor} onChange={(e) => setOpts({ ...opts, svgColor: e.target.value })} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
                  </label>
                </div>
              </div>
            )}

            {isAnim && (
              <div className="space-y-2.5 rounded border p-2.5" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="text-[11px] font-semibold">
                  {opts.format === 'gif' ? 'Animated GIF Encoding' : opts.format === 'webm' ? 'WebM Video Encoding' : 'PNG Sequence ZIP'}
                </div>
                <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Range: {animation.startTime.toFixed(1)}s – {animation.endTime.toFixed(1)}s ({Math.max(2, Math.round((animation.endTime - animation.startTime) * opts.gifFps))} frames)
                </div>
                <label className="block space-y-0.5">
                  <span style={{ color: 'var(--text-secondary)' }}>Frame Rate: {opts.gifFps} FPS</span>
                  <input type="range" className="studio-slider" min={4} max={24} value={opts.gifFps} onChange={(e) => setOpts({ ...opts, gifFps: Number(e.target.value) })} />
                </label>
                {opts.format === 'gif' && (
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={opts.gifLoop} onChange={(e) => setOpts({ ...opts, gifLoop: e.target.checked })} />
                    <span>Infinite Loop</span>
                  </label>
                )}
              </div>
            )}

            {opts.format !== 'jpeg' && opts.format !== 'bmp' && !isAnim && (
              <div className="flex items-center justify-between gap-2 pt-1">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={opts.transparentBg} onChange={(e) => setOpts({ ...opts, transparentBg: e.target.checked })} />
                  <span>Transparent Background</span>
                </label>
                {!opts.transparentBg && (
                  <input type="color" value={opts.bgColor} onChange={(e) => setOpts({ ...opts, bgColor: e.target.value })} className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0" />
                )}
              </div>
            )}

            {busy && (
              <div className="space-y-1">
                <div className="h-2 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-surface)' }}>
                  <div className="h-full transition-all" style={{ width: `${Math.round(progress * 100)}%`, backgroundColor: 'var(--accent)' }} />
                </div>
                <div className="flex justify-between text-[11px] font-mono">
                  <span>Encoding {Math.round(progress * 100)}%…</span>
                  <button type="button" onClick={() => { cancelRef.current = true; }} style={{ color: 'var(--danger)' }} className="cursor-pointer">
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t px-5 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={() => setActiveModal('none')}
            className="ds-press border px-3.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.05em] hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
          >
            Close
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={handleExport}
            className="ds-press inline-flex items-center gap-1.5 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] disabled:opacity-40 cursor-pointer hover:opacity-85"
            style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
          >
            <Download className="h-3.5 w-3.5" />
            {busy ? 'Exporting…' : `Download ${opts.format === 'png-sequence' ? 'ZIP' : opts.format.toUpperCase()}`}
          </button>
        </div>
      </div>
    </div>
  );
}
