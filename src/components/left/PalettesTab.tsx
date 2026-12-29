import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Heart,
  Plus,
  Shuffle,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { extractPaletteFromImageData, generateRandomPalette } from '../../engine/core/color';
import { triggerBlobDownload } from '../../services/exportService';
import { useEditorStore } from '../../stores/editorStore';
import type { Palette } from '../../types/studio';

interface PalettesTabProps {
  getSourceImageData: () => Promise<ImageData | null>;
}

export function PalettesTab({ getSourceImageData }: PalettesTabProps) {
  const palettes = useEditorStore((s) => s.palettes);
  const activePalette = useEditorStore((s) => s.palette);
  const selectPalette = useEditorStore((s) => s.selectPalette);
  const updateActivePaletteColors = useEditorStore((s) => s.updateActivePaletteColors);
  const saveCustomPalette = useEditorStore((s) => s.saveCustomPalette);
  const deleteCustomPalette = useEditorStore((s) => s.deleteCustomPalette);
  const duplicatePalette = useEditorStore((s) => s.duplicatePalette);
  const toggleFavoritePalette = useEditorStore((s) => s.toggleFavoritePalette);
  const toast = useEditorStore((s) => s.toast);

  const [extractCount, setExtractCount] = useState(6);
  const [extractMethod, setExtractMethod] = useState<'kmeans' | 'mediancut'>('kmeans');
  const [extractSort, setExtractSort] = useState<'luminance' | 'hue' | 'dominant'>('luminance');
  const [minDist, setMinDist] = useState(8);
  const [extracting, setExtracting] = useState(false);
  const [newName, setNewName] = useState('');
  const [filterFavs, setFilterFavs] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const handleExtract = async () => {
    setExtracting(true);
    try {
      const data = await getSourceImageData();
      if (!data) {
        toast('Import an image first to extract its palette.', 'error');
        return;
      }
      const colors = extractPaletteFromImageData(data, {
        count: extractCount,
        method: extractMethod,
        minDistance: minDist,
        sortBy: extractSort,
      });
      updateActivePaletteColors(colors);
      toast(`Extracted ${colors.length} colors via ${extractMethod === 'kmeans' ? 'K-Means' : 'Median Cut'}`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Extraction failed', 'error');
    } finally {
      setExtracting(false);
    }
  };

  const handleRandom = () => {
    const colors = generateRandomPalette(Math.max(2, activePalette.colors.length));
    updateActivePaletteColors(colors);
    toast('Generated random palette', 'info');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(activePalette, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, `${activePalette.name.toLowerCase().replace(/\s+/g, '-')}-palette.json`);
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<Palette>;
      if (!Array.isArray(parsed.colors) || parsed.colors.length < 2) {
        throw new Error('Invalid palette JSON');
      }
      await saveCustomPalette(parsed.name || file.name.replace(/\.json$/i, ''), parsed.colors);
    } catch {
      toast('Could not import palette JSON file.', 'error');
    }
  };

  const moveColor = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= activePalette.colors.length) return;
    const next = [...activePalette.colors];
    [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
    updateActivePaletteColors(next);
  };

  const list = filterFavs ? palettes.filter((p) => p.favorite) : palettes;

  return (
    <div className="space-y-4">
      {/* Active palette editor */}
      <div className="space-y-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center justify-between gap-2">
          <span className="truncate text-xs font-semibold">{activePalette.name}</span>
          <div className="flex items-center gap-1 shrink-0">
            <button type="button" onClick={handleRandom} title="Generate random palette" className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
              <Shuffle className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={handleExportJson} title="Export palette JSON" className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
              <Download className="h-3.5 w-3.5" />
            </button>
            <button type="button" onClick={() => importRef.current?.click()} title="Import palette JSON" className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer" style={{ color: 'var(--text-secondary)' }}>
              <Upload className="h-3.5 w-3.5" />
            </button>
            <input
              ref={importRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleImportJson(f);
                e.target.value = '';
              }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          {activePalette.colors.map((hex, i) => (
            <div key={`${i}-${hex}`} className="flex items-center gap-1.5">
              <input
                type="color"
                value={hex}
                onChange={(e) => {
                  const next = [...activePalette.colors];
                  next[i] = e.target.value;
                  updateActivePaletteColors(next);
                }}
                className="h-6 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
              />
              <input
                type="text"
                value={hex.toUpperCase()}
                onChange={(e) => {
                  const v = e.target.value;
                  if (/^#[0-9a-fA-F]{6}$/.test(v)) {
                    const next = [...activePalette.colors];
                    next[i] = v.toLowerCase();
                    updateActivePaletteColors(next);
                  }
                }}
                className="min-w-0 flex-1 rounded border px-1.5 py-0.5 font-mono text-[11px] outline-none"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <button type="button" onClick={() => moveColor(i, -1)} disabled={i === 0} className="rounded p-0.5 hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer">
                <ArrowUp className="h-3 w-3" />
              </button>
              <button type="button" onClick={() => moveColor(i, 1)} disabled={i === activePalette.colors.length - 1} className="rounded p-0.5 hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer">
                <ArrowDown className="h-3 w-3" />
              </button>
              <button
                type="button"
                disabled={activePalette.colors.length <= 2}
                onClick={() => updateActivePaletteColors(activePalette.colors.filter((_, idx) => idx !== i))}
                className="rounded p-0.5 hover:bg-[var(--bg-hover)] disabled:opacity-30 cursor-pointer"
                style={{ color: 'var(--danger)' }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>

        <div className="flex gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => updateActivePaletteColors([...activePalette.colors, '#888888'])}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded border py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Plus className="h-3 w-3" />
            Add Color
          </button>
        </div>

        <div className="flex gap-1.5 pt-1">
          <input
            type="text"
            placeholder="Save as custom name…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="min-w-0 flex-1 rounded border px-2 py-1 text-[11px] outline-none"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={() => {
              saveCustomPalette(newName || `${activePalette.name} Custom`, activePalette.colors);
              setNewName('');
            }}
            className="rounded px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            Save
          </button>
        </div>
      </div>

      {/* Extract from image */}
      <div className="space-y-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="text-[11px] font-semibold">Extract from Source Image</div>
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <select
            value={extractMethod}
            onChange={(e) => setExtractMethod(e.target.value as 'kmeans' | 'mediancut')}
            className="rounded border px-1.5 py-1 outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value="kmeans">K-Means</option>
            <option value="mediancut">Median Cut</option>
          </select>
          <select
            value={extractSort}
            onChange={(e) => setExtractSort(e.target.value as 'luminance' | 'hue' | 'dominant')}
            className="rounded border px-1.5 py-1 outline-none cursor-pointer"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value="luminance">Sort: Luma</option>
            <option value="hue">Sort: Hue</option>
            <option value="dominant">Sort: Dominant</option>
          </select>
        </div>
        <div className="grid grid-cols-2 gap-2 text-[11px]" style={{ color: 'var(--text-secondary)' }}>
          <label className="space-y-0.5">
            <span>Colors: {extractCount}</span>
            <input type="range" className="studio-slider" min={2} max={16} step={1} value={extractCount} onChange={(e) => setExtractCount(Number(e.target.value))} />
          </label>
          <label className="space-y-0.5">
            <span>Min Dist: {minDist}</span>
            <input type="range" className="studio-slider" min={0} max={28} step={2} value={minDist} onChange={(e) => setMinDist(Number(e.target.value))} />
          </label>
        </div>
        <button
          type="button"
          disabled={extracting}
          onClick={handleExtract}
          className="flex w-full items-center justify-center gap-1.5 rounded border py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] disabled:opacity-50 cursor-pointer"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          <Sparkles className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
          {extracting ? 'Extracting…' : 'Extract Palette'}
        </button>
      </div>

      {/* Palette Library */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold">Library ({list.length})</span>
          <button
            type="button"
            onClick={() => setFilterFavs(!filterFavs)}
            className="text-[11px] cursor-pointer"
            style={{ color: filterFavs ? 'var(--accent)' : 'var(--text-muted)' }}
          >
            {filterFavs ? 'Show All' : 'Favorites'}
          </button>
        </div>
        <div className="space-y-1.5">
          {list.map((p) => {
            const active = p.id === activePalette.id;
            return (
              <div
                key={p.id}
                className="group rounded border p-1.5 transition-colors"
                style={{
                  backgroundColor: active ? 'var(--bg-active)' : 'var(--bg-surface)',
                  borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                }}
              >
                <div className="mb-1 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={() => selectPalette(p)}
                    className="min-w-0 flex-1 truncate text-left text-[11px] font-medium cursor-pointer"
                  >
                    {p.name}
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0 opacity-70 group-hover:opacity-100">
                    <button type="button" onClick={() => toggleFavoritePalette(p.id)} title="Favorite" className="p-0.5 cursor-pointer" style={{ color: p.favorite ? 'var(--accent)' : 'inherit' }}>
                      <Heart className="h-3 w-3" fill={p.favorite ? 'currentColor' : 'none'} />
                    </button>
                    <button type="button" onClick={() => duplicatePalette(p)} title="Duplicate" className="p-0.5 cursor-pointer">
                      <Copy className="h-3 w-3" />
                    </button>
                    {!p.builtin && (
                      <button type="button" onClick={() => deleteCustomPalette(p.id)} title="Delete" className="p-0.5 cursor-pointer" style={{ color: 'var(--danger)' }}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectPalette(p)}
                  className="flex h-4 w-full overflow-hidden rounded cursor-pointer"
                >
                  {p.colors.map((hex, i) => (
                    <span key={`${p.id}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                  ))}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
