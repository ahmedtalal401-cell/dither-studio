import {
  Copy,
  Download,
  Eye,
  EyeOff,
  GripVertical,
  Plus,
  Search,
  Shuffle,
  Trash2,
  Upload,
} from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { CATEGORY_LABELS, EFFECTS_REGISTRY } from '../engine/core/effectsRegistry';
import { triggerBlobDownload } from '../services/exportService';
import { formatBytes } from '../services/mediaLoader';
import { SAMPLE_ASSETS, useEditorStore } from '../stores/editorStore';
import type { EffectCategory, LeftTab, Preset } from '../types/studio';
import { BatchTab } from './left/BatchTab';
import { PalettesTab } from './left/PalettesTab';

interface LeftSidebarProps {
  onImportClick: () => void;
  getSourceImageData: () => Promise<ImageData | null>;
}

const TABS: Array<{ id: LeftTab; label: string }> = [
  { id: 'effects', label: 'FX' },
  { id: 'stack', label: 'Stack' },
  { id: 'palettes', label: 'Color' },
  { id: 'assets', label: 'Media' },
  { id: 'batch', label: 'Batch' },
];

export function LeftSidebar({ onImportClick, getSourceImageData }: LeftSidebarProps) {
  const leftOpen = useEditorStore((s) => s.leftOpen);
  const leftTab = useEditorStore((s) => s.leftTab);
  const setLeftTab = useEditorStore((s) => s.setLeftTab);

  const stack = useEditorStore((s) => s.stack);
  const selectedUid = useEditorStore((s) => s.selectedEffectUid);
  const addEffect = useEditorStore((s) => s.addEffect);
  const replacePrimaryEffect = useEditorStore((s) => s.replacePrimaryEffect);
  const selectEffect = useEditorStore((s) => s.selectEffect);
  const removeEffect = useEditorStore((s) => s.removeEffect);
  const duplicateEffect = useEditorStore((s) => s.duplicateEffect);
  const reorderEffects = useEditorStore((s) => s.reorderEffects);
  const toggleEffectEnabled = useEditorStore((s) => s.toggleEffectEnabled);
  const resetStack = useEditorStore((s) => s.resetStack);
  const randomizeStack = useEditorStore((s) => s.randomizeStack);

  const presets = useEditorStore((s) => s.presets);
  const applyPreset = useEditorStore((s) => s.applyPreset);
  const saveCurrentAsPreset = useEditorStore((s) => s.saveCurrentAsPreset);
  const deleteCustomPreset = useEditorStore((s) => s.deleteCustomPreset);
  const duplicatePreset = useEditorStore((s) => s.duplicatePreset);
  const importPreset = useEditorStore((s) => s.importPreset);

  const asset = useEditorStore((s) => s.asset);
  const recentAssets = useEditorStore((s) => s.recentAssets);
  const setAsset = useEditorStore((s) => s.setAsset);
  const toast = useEditorStore((s) => s.toast);

  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<EffectCategory | 'all'>('all');
  const [presetName, setPresetName] = useState('');
  const [presetCat, setPresetCat] = useState('Custom');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const presetImportRef = useRef<HTMLInputElement>(null);

  const filteredEffects = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EFFECTS_REGISTRY.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (!q) return true;
      return e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
    });
  }, [query, catFilter]);

  const handleImportPresetFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as Preset;
      if (!Array.isArray(parsed.stack)) throw new Error('Invalid preset file');
      await importPreset(parsed);
      toast(`Imported "${parsed.name}"`, 'success');
    } catch {
      toast('Invalid preset JSON file.', 'error');
    }
  };

  if (!leftOpen) return null;

  return (
    <aside
      className="ds-drawer-left studio-panel flex w-[252px] shrink-0 flex-col border-r select-none"
      style={{ borderColor: 'var(--border-subtle)' }}
    >
      {/* Clean monochrome single-row tab strip — no extra icon rail */}
      <nav
        aria-label="Workspace tabs"
        className="flex h-9 shrink-0 items-stretch border-b px-1"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        {TABS.map(({ id, label }) => {
          const active = leftTab === id || (id === 'effects' && leftTab === 'presets');
          return (
            <button
              key={id}
              type="button"
              onClick={() => setLeftTab(id)}
              className="relative flex flex-1 items-center justify-center text-[10.5px] font-medium transition-colors cursor-pointer"
              style={{
                color: active ? 'var(--text-primary)' : 'var(--text-muted)',
              }}
            >
              {label}
              {active && (
                <span
                  className="absolute bottom-0 left-1.5 right-1.5 h-[1.5px]"
                  style={{ backgroundColor: 'var(--text-primary)' }}
                />
              )}
            </button>
          );
        })}
      </nav>

      <div key={leftTab} className="ds-panel-fade studio-scroll flex-1 overflow-y-auto px-3 py-3">
        {/* EFFECTS */}
        {leftTab === 'effects' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 border-b pb-2 text-[10.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setLeftTab('effects')}
                className="font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                Algorithms
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('presets')}
                className="transition-colors hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Presets
              </button>
            </div>
            <div className="relative border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <Search className="pointer-events-none absolute left-0 top-1/2 h-3 w-3 -translate-y-1/2 opacity-40" />
              <input
                type="text"
                placeholder="Filter 64 algorithms"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full bg-transparent py-1.5 pl-5 pr-1 text-[11.5px] outline-none"
                style={{ color: 'var(--text-primary)' }}
              />
            </div>

            <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-[10.5px]">
              {(['all', 'error-diffusion', 'ordered', 'pattern', 'glitch', 'special', 'color', 'temporal'] as const).map((cat) => {
                const active = catFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCatFilter(cat)}
                    className="transition-colors cursor-pointer"
                    style={{
                      color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                      fontWeight: active ? 600 : 400,
                      textDecoration: active ? 'underline' : 'none',
                      textUnderlineOffset: '3px',
                    }}
                  >
                    {cat === 'all' ? 'All' : CATEGORY_LABELS[cat].split(' ')[0]}
                  </button>
                );
              })}
            </div>

            <div className="divide-y pt-1" style={{ borderColor: 'var(--border-subtle)' }}>
              {filteredEffects.map((e) => {
                const isActiveSingle = stack.length === 1 && stack[0]?.effectId === e.id;
                return (
                  <div
                    key={e.id}
                    className="group flex items-center justify-between gap-2 px-1.5 py-2 transition-colors hover:bg-[var(--bg-hover)]"
                    style={{
                      borderColor: 'var(--border-subtle)',
                      backgroundColor: isActiveSingle ? 'var(--bg-active)' : 'transparent',
                      color: isActiveSingle ? 'var(--bg-active-text)' : 'var(--text-primary)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => replacePrimaryEffect(e.id)}
                      className="min-w-0 flex-1 truncate text-left text-[11.5px] font-medium cursor-pointer"
                    >
                      {e.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addEffect(e.id);
                        toast(`Stacked ${e.name}`, 'info');
                      }}
                      title={`Add ${e.name} to stack`}
                      className="shrink-0 p-0.5 opacity-40 transition-opacity group-hover:opacity-100 cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              {!filteredEffects.length && (
                <p className="py-8 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  No results.
                </p>
              )}
            </div>
          </div>
        )}

        {/* STACK */}
        {leftTab === 'stack' && (
          <div className="space-y-3">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setLeftTab('effects')}
                className="ds-press inline-flex flex-1 items-center justify-center gap-1.5 border py-1.5 text-[11px] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--text-primary)' }}
              >
                <Plus className="h-3 w-3" />
                Add
              </button>
              <button
                type="button"
                onClick={randomizeStack}
                title="Randomize unlocked"
                className="ds-press border p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Shuffle className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={resetStack}
                title="Clear stack"
                className="ds-press border p-1.5 hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>

            <div className="space-y-1">
              {stack.map((fx, idx) => {
                const selected = fx.uid === selectedUid;
                return (
                  <div
                    key={fx.uid}
                    draggable
                    onDragStart={() => setDragIdx(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIdx !== null && dragIdx !== idx) reorderEffects(dragIdx, idx);
                      setDragIdx(null);
                    }}
                    onClick={() => selectEffect(fx.uid)}
                    className="group flex items-center gap-2 border px-2 py-2 text-[11.5px] transition-colors cursor-pointer"
                    style={{
                      backgroundColor: selected ? 'var(--bg-active)' : 'transparent',
                      color: selected ? 'var(--bg-active-text)' : 'var(--text-primary)',
                      borderColor: selected ? 'var(--bg-active)' : 'var(--border-subtle)',
                      opacity: fx.enabled ? 1 : 0.45,
                    }}
                  >
                    <GripVertical className="h-3 w-3 shrink-0 opacity-40 cursor-grab" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{fx.name}</div>
                      <div className="font-mono text-[9.5px] opacity-60">
                        {fx.blendMode} · {Math.round(fx.opacity * 100)}%
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); toggleEffectEnabled(fx.uid); }}
                      className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      {fx.enabled ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); duplicateEffect(fx.uid); }}
                      className="hidden group-hover:inline-flex p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeEffect(fx.uid); }}
                      className="p-0.5 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                );
              })}
              {!stack.length && (
                <p className="py-8 text-center text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  No effects in stack.
                </p>
              )}
            </div>
          </div>
        )}

        {/* COLOR / PALETTES */}
        {leftTab === 'palettes' && <PalettesTab getSourceImageData={getSourceImageData} />}

        {/* PRESETS */}
        {leftTab === 'presets' && (
          <div className="space-y-3">
            <div className="flex items-center gap-3 border-b pb-2 text-[10.5px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => setLeftTab('effects')}
                className="transition-colors hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--text-muted)' }}
              >
                Algorithms
              </button>
              <button
                type="button"
                onClick={() => setLeftTab('presets')}
                className="font-semibold underline underline-offset-4 cursor-pointer"
                style={{ color: 'var(--text-primary)' }}
              >
                Presets
              </button>
            </div>
            <div className="space-y-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <input
                type="text"
                placeholder="Preset name"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                className="w-full border bg-transparent px-2 py-1 text-[11.5px] outline-none"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <div className="flex gap-1.5">
                <select
                  value={presetCat}
                  onChange={(e) => setPresetCat(e.target.value)}
                  className="flex-1 border bg-transparent px-1.5 py-1 text-[11px] outline-none cursor-pointer"
                  style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <option style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Custom</option>
                  <option style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Print</option>
                  <option style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Retro</option>
                  <option style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Glitch</option>
                  <option style={{ backgroundColor: 'var(--bg-panel-solid)' }}>Editorial</option>
                </select>
                <button
                  type="button"
                  onClick={() => {
                    saveCurrentAsPreset(presetName || 'Studio Preset', presetCat);
                    setPresetName('');
                  }}
                  className="ds-press px-3 py-1 text-[11px] font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
                >
                  Save
                </button>
              </div>
              <button
                type="button"
                onClick={() => presetImportRef.current?.click()}
                className="flex w-full items-center justify-center gap-1.5 border py-1 text-[10.5px] hover:bg-[var(--bg-hover)] cursor-pointer"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                <Upload className="h-3 w-3" />
                Import JSON
              </button>
              <input
                ref={presetImportRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportPresetFile(f);
                  e.target.value = '';
                }}
              />
            </div>

            <div className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="group flex items-center justify-between gap-2 px-1.5 py-2 hover:bg-[var(--bg-hover)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <button type="button" onClick={() => applyPreset(p)} className="min-w-0 flex-1 text-left cursor-pointer">
                    <div className="truncate text-[11.5px] font-medium">{p.name}</div>
                    <div className="font-mono text-[9.5px]" style={{ color: 'var(--text-muted)' }}>
                      {p.category} · {p.stack.length} fx
                    </div>
                  </button>
                  <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={() => {
                        const blob = new Blob([JSON.stringify(p, null, 2)], { type: 'application/json' });
                        triggerBlobDownload(blob, `${p.name.toLowerCase().replace(/\s+/g, '-')}-preset.json`);
                      }}
                      className="p-1 cursor-pointer"
                    >
                      <Download className="h-3 w-3" />
                    </button>
                    <button type="button" onClick={() => duplicatePreset(p)} className="p-1 cursor-pointer">
                      <Copy className="h-3 w-3" />
                    </button>
                    {!p.builtin && (
                      <button type="button" onClick={() => deleteCustomPreset(p.id)} className="p-1 cursor-pointer">
                        <Trash2 className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MEDIA */}
        {leftTab === 'assets' && (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onImportClick}
              className="ds-press flex w-full items-center justify-center gap-1.5 py-2 text-[11px] font-semibold uppercase tracking-[0.05em] cursor-pointer"
              style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
            >
              <Upload className="h-3.5 w-3.5" />
              Import Media
            </button>

            {asset && (
              <div className="space-y-1 border-b pb-3 font-mono text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <div className="truncate font-sans text-[11.5px] font-semibold" style={{ color: 'var(--text-primary)' }}>
                  {asset.name}
                </div>
                <div>{asset.width} × {asset.height}px · {formatBytes(asset.fileSize)}</div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-1.5">
              {[...recentAssets, ...SAMPLE_ASSETS.filter((s) => !recentAssets.some((r) => r.id === s.id))].map((item) => {
                const active = asset?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setAsset(item)}
                    className="group overflow-hidden border text-left cursor-pointer"
                    style={{
                      borderColor: active ? 'var(--text-primary)' : 'var(--border-subtle)',
                    }}
                  >
                    {item.kind === 'image' ? (
                      <img src={item.srcUrl} alt={item.name} className="h-20 w-full object-cover grayscale transition-all duration-300 group-hover:grayscale-0" />
                    ) : (
                      <div className="flex h-20 w-full items-center justify-center font-mono text-[10px]">
                        VIDEO
                      </div>
                    )}
                    <div className="truncate px-1.5 py-1 text-[10px]">{item.name}</div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* BATCH */}
        {leftTab === 'batch' && <BatchTab />}
      </div>
    </aside>
  );
}
