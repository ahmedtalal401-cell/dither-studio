import { Archive, CheckSquare, Download, Play, Square, Trash2, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { createZipFromEntries, exportSingleImage, triggerBlobDownload } from '../../services/exportService';
import { extractImageDataFromUrl, formatBytes, loadFileAsAsset, renderFullResolution } from '../../services/mediaLoader';
import { useEditorStore } from '../../stores/editorStore';
import type { BatchItem, ExportOptions } from '../../types/studio';

export function BatchTab() {
  const stack = useEditorStore((s) => s.stack);
  const palette = useEditorStore((s) => s.palette);
  const presets = useEditorStore((s) => s.presets);
  const palettes = useEditorStore((s) => s.palettes);
  const toast = useEditorStore((s) => s.toast);

  const [items, setItems] = useState<BatchItem[]>([]);
  const [sourcePresetId, setSourcePresetId] = useState<string>('current');
  const [format, setFormat] = useState<'png' | 'jpeg' | 'webp' | 'svg'>('png');
  const [scalePct, setScalePct] = useState(100);
  const [suffix, setSuffix] = useState('_dithered');
  const [running, setRunning] = useState(false);
  const [overallPct, setOverallPct] = useState(0);
  const cancelRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList) => {
    const added: BatchItem[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/') && !/\.(png|jpe?g|webp|bmp|gif|svg)$/i.test(file.name)) continue;
      try {
        const asset = await loadFileAsAsset(file);
        added.push({
          id: asset.id,
          file,
          name: file.name,
          width: asset.width,
          height: asset.height,
          size: file.size,
          previewUrl: asset.srcUrl,
          selected: true,
          status: 'idle',
          progress: 0,
        });
      } catch {
        toast(`Skipped unreadable file: ${file.name}`, 'error');
      }
    }
    if (added.length) {
      setItems((prev) => [...prev, ...added]);
      toast(`Queued ${added.length} image(s)`, 'info');
    }
  };

  const runBatch = async () => {
    const selected = items.filter((i) => i.selected);
    if (!selected.length) {
      toast('Select at least one image to process.', 'error');
      return;
    }
    cancelRef.current = false;
    setRunning(true);
    setOverallPct(0);

    let activeStack = stack;
    let activeColors = palette.colors;
    if (sourcePresetId !== 'current') {
      const preset = presets.find((p) => p.id === sourcePresetId);
      if (preset) {
        activeStack = preset.stack;
        const pObj = preset.customPalette ?? palettes.find((p) => p.id === preset.paletteId);
        if (pObj) activeColors = pObj.colors;
      }
    }

    let completed = 0;
    for (const item of selected) {
      if (cancelRef.current) break;
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, status: 'processing', progress: 0.25 } : it)));
      try {
        const srcData = await extractImageDataFromUrl(item.previewUrl, scalePct / 100);
        const rendered = renderFullResolution(srcData, activeStack, activeColors, [], 0);
        const base = item.name.replace(/\.[a-z0-9]+$/i, '') + suffix;
        const opts: ExportOptions = {
          format,
          width: rendered.width,
          height: rendered.height,
          keepAspect: true,
          scalePct,
          quality: 0.92,
          transparentBg: true,
          bgColor: '#000000',
          filename: base,
          svgMode: 'spans',
          svgThreshold: 128,
          svgInvert: false,
          svgSimplify: 0.8,
          svgMinPathSize: 1,
          svgColor: '#111111',
          gifFps: 12,
          gifLoop: true,
        };
        const { blob, filename } = await exportSingleImage(rendered, opts);
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id ? { ...it, status: 'done', progress: 1, outputBlob: blob, outputName: filename } : it
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, status: 'error', error: err instanceof Error ? err.message : 'Failed' }
              : it
          )
        );
      }
      completed++;
      setOverallPct(completed / selected.length);
      await new Promise((r) => setTimeout(r, 0));
    }
    setRunning(false);
    if (!cancelRef.current) toast(`Finished processing ${completed} image(s)`, 'success');
  };

  const downloadAllZip = async () => {
    const entries = items
      .filter((i) => i.status === 'done' && i.outputBlob && i.outputName)
      .map((i) => ({ name: i.outputName!, blob: i.outputBlob! }));
    if (!entries.length) {
      toast('No processed images to archive yet.', 'error');
      return;
    }
    const zipBlob = await createZipFromEntries(entries);
    triggerBlobDownload(zipBlob, `dither-studio-batch-${entries.length}.zip`);
    toast(`Downloaded ZIP with ${entries.length} files`, 'success');
  };

  const doneCount = items.filter((i) => i.status === 'done').length;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <Upload className="h-3.5 w-3.5" />
          Add Images
        </button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <div className="space-y-2 border-b pb-3 text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
        <label className="block space-y-1">
          <span style={{ color: 'var(--text-secondary)' }}>Pipeline Source</span>
          <select
            value={sourcePresetId}
            onChange={(e) => setSourcePresetId(e.target.value)}
            className="w-full rounded border px-2 py-1 outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value="current">Current Effect Stack</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                Preset: {p.name}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-1.5">
          <label className="space-y-1">
            <span style={{ color: 'var(--text-secondary)' }}>Format</span>
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value as 'png' | 'jpeg' | 'webp' | 'svg')}
              className="w-full rounded border px-1.5 py-1 outline-none cursor-pointer"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="png">PNG</option>
              <option value="jpeg">JPG</option>
              <option value="webp">WebP</option>
              <option value="svg">SVG Vector</option>
            </select>
          </label>
          <label className="space-y-1">
            <span style={{ color: 'var(--text-secondary)' }}>Suffix</span>
            <input
              type="text"
              value={suffix}
              onChange={(e) => setSuffix(e.target.value)}
              className="w-full rounded border px-1.5 py-1 outline-none"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </label>
        </div>

        <label className="block space-y-0.5">
          <span style={{ color: 'var(--text-secondary)' }}>Scale: {scalePct}%</span>
          <input type="range" className="studio-slider" min={25} max={100} step={5} value={scalePct} onChange={(e) => setScalePct(Number(e.target.value))} />
        </label>

        <div className="flex gap-1.5 pt-1">
          {!running ? (
            <button
              type="button"
              disabled={!items.some((i) => i.selected)}
              onClick={runBatch}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded py-1.5 text-xs font-semibold disabled:opacity-40 cursor-pointer"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
            >
              <Play className="h-3.5 w-3.5" />
              Process Selected
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { cancelRef.current = true; }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-semibold cursor-pointer"
              style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
            >
              <X className="h-3.5 w-3.5" />
              Cancel
            </button>
          )}
          <button
            type="button"
            disabled={!doneCount}
            onClick={downloadAllZip}
            title="Download ZIP archive"
            className="inline-flex items-center gap-1 rounded border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40 cursor-pointer"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <Archive className="h-3.5 w-3.5" />
            ZIP
          </button>
        </div>

        {running && (
          <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--bg-surface)' }}>
            <div className="h-full transition-all" style={{ width: `${Math.round(overallPct * 100)}%`, backgroundColor: 'var(--accent)' }} />
          </div>
        )}
      </div>

      {items.length > 0 && (
        <div className="flex items-center justify-between text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <button
            type="button"
            onClick={() => {
              const allSel = items.every((i) => i.selected);
              setItems((prev) => prev.map((it) => ({ ...it, selected: !allSel })));
            }}
            className="hover:underline cursor-pointer"
          >
            {items.every((i) => i.selected) ? 'Deselect All' : 'Select All'} ({items.length})
          </button>
          <button
            type="button"
            onClick={() => setItems((prev) => prev.filter((it) => !it.selected))}
            className="hover:underline cursor-pointer"
            style={{ color: 'var(--danger)' }}
          >
            Remove Selected
          </button>
        </div>
      )}

      <div className="space-y-1.5">
        {items.map((it) => (
          <div
            key={it.id}
            className="flex items-center gap-2 rounded border p-1.5 text-[11px]"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setItems((prev) => prev.map((x) => (x.id === it.id ? { ...x, selected: !x.selected } : x)))}
              className="shrink-0 cursor-pointer"
              style={{ color: it.selected ? 'var(--accent)' : 'var(--text-muted)' }}
            >
              {it.selected ? <CheckSquare className="h-3.5 w-3.5" /> : <Square className="h-3.5 w-3.5" />}
            </button>
            <img src={it.previewUrl} alt={it.name} className="h-8 w-8 shrink-0 rounded object-cover" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{it.name}</div>
              <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                {it.width}×{it.height} · {formatBytes(it.size)} · {it.status}
              </div>
            </div>
            {it.status === 'done' && it.outputBlob && it.outputName && (
              <button
                type="button"
                onClick={() => triggerBlobDownload(it.outputBlob!, it.outputName!)}
                title="Download"
                className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ color: 'var(--accent)' }}
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                URL.revokeObjectURL(it.previewUrl);
                setItems((prev) => prev.filter((x) => x.id !== it.id));
              }}
              className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        {!items.length && (
          <p className="py-6 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Queue multiple images to apply your current effect stack or any preset and export as a ZIP archive.
          </p>
        )}
      </div>
    </div>
  );
}
