import { create } from 'zustand';
import { createEffectInstance, getEffectDef } from '../engine/core/effectsRegistry';
import { BUILTIN_PALETTES } from '../services/palettes';
import { BUILTIN_PRESETS } from '../services/presets';
import { loadUserPrefs, paletteStorage, presetStorage, saveUserPrefs } from '../services/storage';
import type {
  AnimationSettings,
  AssetInfo,
  BlendMode,
  CanvasBgMode,
  CanvasSettings,
  EasingType,
  EffectInstance,
  HistorySnapshot,
  Keyframe,
  LeftTab,
  Palette,
  Preset,
  SavedProject,
  ThemeId,
  ToastMessage,
} from '../types/studio';

export const SAMPLE_ASSETS: AssetInfo[] = [
  {
    id: 'sample-portrait',
    name: 'Sculptor Study.jpg',
    kind: 'image',
    mimeType: 'image/jpeg',
    width: 1200,
    height: 900,
    fileSize: 0,
    srcUrl: '/src/assets/images/sample_editorial_portrait_1798555773165.jpg',
    isSample: true,
  },
  {
    id: 'sample-alpine',
    name: 'Alpine Observatory.jpg',
    kind: 'image',
    mimeType: 'image/jpeg',
    width: 1344,
    height: 768,
    fileSize: 0,
    srcUrl: '/src/assets/images/sample_alpine_architecture_1798555772288.jpg',
    isSample: true,
  },
  {
    id: 'sample-prism',
    name: 'Optical Prisms.jpg',
    kind: 'image',
    mimeType: 'image/jpeg',
    width: 1200,
    height: 900,
    fileSize: 0,
    srcUrl: '/src/assets/images/sample_prism_stilllife_1798555772188.jpg',
    isSample: true,
  },
];

const prefs = loadUserPrefs();
const initialPalette = BUILTIN_PALETTES[14]; // Architectural Cyan? Let's use Warm Sunset or Vintage Paper
const starterStack = [
  createEffectInstance('ed-atkinson', {
    params: {
      scale: 2,
      strength: 1.0,
      threshold: 126,
      brightness: 4,
      contrast: 20,
      gamma: 1.0,
      noise: 0,
      levels: 2,
      colorMode: 'palette',
      serpentine: true,
      seed: 1,
    },
  }),
];

function cloneSnapshot(s: {
  stack: EffectInstance[];
  palette: Palette;
  usePalette: boolean;
  keyframes: Keyframe[];
}, label: string): HistorySnapshot {
  return {
    stack: structuredClone(s.stack),
    palette: structuredClone(s.palette),
    usePalette: s.usePalette,
    keyframes: structuredClone(s.keyframes),
    label,
  };
}

interface EditorState {
  projectId: string;
  projectName: string;
  savedStatus: 'saved' | 'unsaved' | 'saving';
  theme: ThemeId;
  leftOpen: boolean;
  leftTab: LeftTab;
  rightOpen: boolean;
  timelineOpen: boolean;
  timelineHeight: number;
  activeModal: 'none' | 'export' | 'projects' | 'help';

  asset: AssetInfo | null;
  recentAssets: AssetInfo[];
  stack: EffectInstance[];
  selectedEffectUid: string | null;

  palettes: Palette[];
  palette: Palette;
  usePalette: boolean;
  presets: Preset[];

  keyframes: Keyframe[];
  animation: AnimationSettings;
  playheadTime: number;
  isPlaying: boolean;

  canvas: CanvasSettings;
  isRendering: boolean;
  renderMs: number;

  historyPast: HistorySnapshot[];
  historyFuture: HistorySnapshot[];
  toasts: ToastMessage[];

  // Actions
  setTheme: (theme: ThemeId) => void;
  setProjectName: (name: string) => void;
  setSavedStatus: (status: 'saved' | 'unsaved' | 'saving') => void;
  setLeftOpen: (open: boolean) => void;
  setLeftTab: (tab: LeftTab) => void;
  setRightOpen: (open: boolean) => void;
  setTimelineOpen: (open: boolean) => void;
  setTimelineHeight: (h: number) => void;
  setActiveModal: (m: 'none' | 'export' | 'projects' | 'help') => void;

  setAsset: (asset: AssetInfo) => void;
  setRendering: (busy: boolean, ms?: number) => void;
  updateCanvas: (partial: Partial<CanvasSettings>) => void;

  pushHistory: (label: string) => void;
  undo: () => void;
  redo: () => void;

  // Effect stack actions
  addEffect: (effectId: string) => void;
  replacePrimaryEffect: (effectId: string) => void;
  removeEffect: (uid: string) => void;
  duplicateEffect: (uid: string) => void;
  reorderEffects: (fromIndex: number, toIndex: number) => void;
  selectEffect: (uid: string | null) => void;
  toggleEffectEnabled: (uid: string) => void;
  toggleEffectExpanded: (uid: string) => void;
  setEffectOpacity: (uid: string, opacity: number) => void;
  setEffectBlendMode: (uid: string, mode: BlendMode) => void;
  setEffectParam: (uid: string, key: string, value: number | boolean | string, recordHistory?: boolean) => void;
  resetEffectParam: (uid: string, key: string) => void;
  resetEffect: (uid: string) => void;
  resetStack: () => void;
  toggleParamLock: (uid: string, key: string) => void;
  randomizeEffect: (uid: string) => void;
  randomizeStack: () => void;

  // Palette actions
  hydrateStorage: () => Promise<void>;
  selectPalette: (palette: Palette) => void;
  setUsePalette: (use: boolean) => void;
  updateActivePaletteColors: (colors: string[]) => void;
  saveCustomPalette: (name: string, colors: string[]) => Promise<void>;
  deleteCustomPalette: (id: string) => Promise<void>;
  duplicatePalette: (pal: Palette) => Promise<void>;
  toggleFavoritePalette: (id: string) => Promise<void>;
  renameCustomPalette: (id: string, name: string) => Promise<void>;

  // Presets actions
  applyPreset: (preset: Preset) => void;
  saveCurrentAsPreset: (name: string, category: string) => Promise<void>;
  deleteCustomPreset: (id: string) => Promise<void>;
  duplicatePreset: (preset: Preset) => Promise<void>;
  renameCustomPreset: (id: string, name: string) => Promise<void>;
  importPreset: (preset: Preset) => Promise<void>;

  // Animation & keyframes
  setPlayheadTime: (t: number) => void;
  setIsPlaying: (playing: boolean) => void;
  updateAnimation: (partial: Partial<AnimationSettings>) => void;
  addOrUpdateKeyframe: (effectUid: string, paramKey: string, value: number, easing?: EasingType) => void;
  deleteKeyframe: (id: string) => void;
  updateKeyframeEasing: (id: string, easing: EasingType) => void;
  clearKeyframes: () => void;

  // Project loading
  loadSavedProject: (project: SavedProject) => void;
  newProject: () => void;

  // Toasts
  toast: (message: string, type?: 'info' | 'success' | 'error') => void;
  dismissToast: (id: string) => void;
}

const MAX_HISTORY = 50;

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: `proj-${Date.now().toString(36)}`,
  projectName: 'Untitled Composition',
  savedStatus: 'unsaved',
  theme: prefs.theme ?? 'graphite',
  leftOpen: true,
  leftTab: 'effects',
  rightOpen: true,
  timelineOpen: false,
  timelineHeight: 210,
  activeModal: 'none',

  asset: SAMPLE_ASSETS[0],
  recentAssets: [...SAMPLE_ASSETS],
  stack: starterStack,
  selectedEffectUid: starterStack[0].uid,

  palettes: [...BUILTIN_PALETTES],
  palette: BUILTIN_PALETTES[0] ?? initialPalette,
  usePalette: true,
  presets: [...BUILTIN_PRESETS],

  keyframes: [],
  animation: {
    duration: 3.0,
    fps: 12,
    loop: true,
    startTime: 0,
    endTime: 3.0,
    playbackSpeed: 1,
  },
  playheadTime: 0,
  isPlaying: false,

  canvas: {
    zoom: 1,
    panX: 0,
    panY: 0,
    bgMode: 'checker' as CanvasBgMode,
    customBg: '#14161a',
    showSplit: false,
    splitPos: 0.5,
    showOriginal: false,
    pixelated: prefs.pixelated ?? true,
    previewScale: prefs.previewScale ?? 0.75,
  },
  isRendering: false,
  renderMs: 0,

  historyPast: [],
  historyFuture: [],
  toasts: [],

  setTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    saveUserPrefs({ theme });
    set({ theme });
  },
  setProjectName: (projectName) => set({ projectName, savedStatus: 'unsaved' }),
  setSavedStatus: (savedStatus) => set({ savedStatus }),
  setLeftOpen: (leftOpen) => set({ leftOpen }),
  setLeftTab: (leftTab) => set({ leftTab, leftOpen: true }),
  setRightOpen: (rightOpen) => set({ rightOpen }),
  setTimelineOpen: (timelineOpen) => set({ timelineOpen }),
  setTimelineHeight: (timelineHeight) => set({ timelineHeight: Math.max(150, Math.min(420, timelineHeight)) }),
  setActiveModal: (activeModal) => set({ activeModal }),

  setAsset: (asset) =>
    set((s) => ({
      asset,
      recentAssets: [asset, ...s.recentAssets.filter((a) => a.id !== asset.id)].slice(0, 12),
      savedStatus: 'unsaved',
      playheadTime: 0,
      isPlaying: false,
      timelineOpen: asset.kind === 'video' ? true : s.timelineOpen,
      animation:
        asset.kind === 'video' && asset.duration
          ? {
              ...s.animation,
              duration: asset.duration,
              startTime: 0,
              endTime: asset.duration,
              fps: asset.fps ?? 15,
            }
          : s.animation,
    })),

  setRendering: (isRendering, ms) => set((s) => ({ isRendering, renderMs: ms ?? s.renderMs })),

  updateCanvas: (partial) =>
    set((s) => {
      const next = { ...s.canvas, ...partial };
      if (partial.pixelated !== undefined) saveUserPrefs({ pixelated: partial.pixelated });
      if (partial.previewScale !== undefined) saveUserPrefs({ previewScale: partial.previewScale });
      return { canvas: next };
    }),

  pushHistory: (label) =>
    set((s) => ({
      historyPast: [...s.historyPast.slice(-(MAX_HISTORY - 1)), cloneSnapshot(s, label)],
      historyFuture: [],
      savedStatus: 'unsaved',
    })),

  undo: () =>
    set((s) => {
      if (!s.historyPast.length) return s;
      const prev = s.historyPast[s.historyPast.length - 1];
      const current = cloneSnapshot(s, 'Redo');
      return {
        stack: structuredClone(prev.stack),
        palette: structuredClone(prev.palette),
        usePalette: prev.usePalette,
        keyframes: structuredClone(prev.keyframes),
        selectedEffectUid: prev.stack.some((fx) => fx.uid === s.selectedEffectUid)
          ? s.selectedEffectUid
          : prev.stack[0]?.uid ?? null,
        historyPast: s.historyPast.slice(0, -1),
        historyFuture: [current, ...s.historyFuture.slice(0, MAX_HISTORY - 1)],
        savedStatus: 'unsaved',
      };
    }),

  redo: () =>
    set((s) => {
      if (!s.historyFuture.length) return s;
      const next = s.historyFuture[0];
      const current = cloneSnapshot(s, 'Undo');
      return {
        stack: structuredClone(next.stack),
        palette: structuredClone(next.palette),
        usePalette: next.usePalette,
        keyframes: structuredClone(next.keyframes),
        selectedEffectUid: next.stack.some((fx) => fx.uid === s.selectedEffectUid)
          ? s.selectedEffectUid
          : next.stack[0]?.uid ?? null,
        historyPast: [...s.historyPast.slice(-(MAX_HISTORY - 1)), current],
        historyFuture: s.historyFuture.slice(1),
        savedStatus: 'unsaved',
      };
    }),

  addEffect: (effectId) => {
    get().pushHistory('Add effect');
    const inst = createEffectInstance(effectId);
    set((s) => ({
      stack: [...s.stack, inst],
      selectedEffectUid: inst.uid,
      rightOpen: true,
    }));
  },

  replacePrimaryEffect: (effectId) => {
    get().pushHistory('Switch algorithm');
    const inst = createEffectInstance(effectId);
    set({
      stack: [inst],
      selectedEffectUid: inst.uid,
      rightOpen: true,
    });
  },

  removeEffect: (uid) => {
    get().pushHistory('Remove effect');
    set((s) => {
      const nextStack = s.stack.filter((fx) => fx.uid !== uid);
      return {
        stack: nextStack,
        keyframes: s.keyframes.filter((k) => k.effectUid !== uid),
        selectedEffectUid:
          s.selectedEffectUid === uid ? nextStack[nextStack.length - 1]?.uid ?? null : s.selectedEffectUid,
      };
    });
  },

  duplicateEffect: (uid) => {
    const target = get().stack.find((fx) => fx.uid === uid);
    if (!target) return;
    get().pushHistory('Duplicate effect');
    const copy: EffectInstance = {
      ...structuredClone(target),
      uid: `fx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${target.name} Copy`,
    };
    set((s) => {
      const idx = s.stack.findIndex((fx) => fx.uid === uid);
      const next = [...s.stack];
      next.splice(idx + 1, 0, copy);
      return { stack: next, selectedEffectUid: copy.uid };
    });
  },

  reorderEffects: (fromIndex, toIndex) => {
    if (fromIndex === toIndex) return;
    get().pushHistory('Reorder effects');
    set((s) => {
      const next = [...s.stack];
      const [moved] = next.splice(fromIndex, 1);
      if (!moved) return s;
      next.splice(toIndex, 0, moved);
      return { stack: next };
    });
  },

  selectEffect: (uid) => set({ selectedEffectUid: uid }),

  toggleEffectEnabled: (uid) => {
    get().pushHistory('Toggle effect');
    set((s) => ({
      stack: s.stack.map((fx) => (fx.uid === uid ? { ...fx, enabled: !fx.enabled } : fx)),
    }));
  },

  toggleEffectExpanded: (uid) =>
    set((s) => ({
      stack: s.stack.map((fx) => (fx.uid === uid ? { ...fx, expanded: !fx.expanded } : fx)),
    })),

  setEffectOpacity: (uid, opacity) =>
    set((s) => ({
      stack: s.stack.map((fx) => (fx.uid === uid ? { ...fx, opacity: Math.max(0, Math.min(1, opacity)) } : fx)),
      savedStatus: 'unsaved',
    })),

  setEffectBlendMode: (uid, blendMode) => {
    get().pushHistory('Change blend mode');
    set((s) => ({
      stack: s.stack.map((fx) => (fx.uid === uid ? { ...fx, blendMode } : fx)),
    }));
  },

  setEffectParam: (uid, key, value, recordHistory = false) => {
    if (recordHistory) get().pushHistory('Update parameter');
    set((s) => ({
      stack: s.stack.map((fx) =>
        fx.uid === uid ? { ...fx, params: { ...fx.params, [key]: value } } : fx
      ),
      savedStatus: 'unsaved',
    }));
  },

  resetEffectParam: (uid, key) => {
    const fx = get().stack.find((e) => e.uid === uid);
    const def = fx ? getEffectDef(fx.effectId) : undefined;
    const schema = def?.params.find((p) => p.key === key);
    if (!fx || !schema) return;
    get().pushHistory('Reset parameter');
    set((s) => ({
      stack: s.stack.map((e) =>
        e.uid === uid ? { ...e, params: { ...e.params, [key]: schema.defaultValue } } : e
      ),
    }));
  },

  resetEffect: (uid) => {
    const fx = get().stack.find((e) => e.uid === uid);
    const def = fx ? getEffectDef(fx.effectId) : undefined;
    if (!fx || !def) return;
    get().pushHistory('Reset effect');
    const defaults: Record<string, number | boolean | string> = {};
    for (const p of def.params) defaults[p.key] = p.defaultValue;
    set((s) => ({
      stack: s.stack.map((e) => (e.uid === uid ? { ...e, params: defaults, opacity: 1, blendMode: 'normal' } : e)),
    }));
  },

  resetStack: () => {
    get().pushHistory('Clear stack');
    set({ stack: [], selectedEffectUid: null, keyframes: [] });
  },

  toggleParamLock: (uid, key) =>
    set((s) => ({
      stack: s.stack.map((fx) => {
        if (fx.uid !== uid) return fx;
        const locked = fx.lockedParams.includes(key)
          ? fx.lockedParams.filter((k) => k !== key)
          : [...fx.lockedParams, key];
        return { ...fx, lockedParams: locked };
      }),
    })),

  randomizeEffect: (uid) => {
    const fx = get().stack.find((e) => e.uid === uid);
    const def = fx ? getEffectDef(fx.effectId) : undefined;
    if (!fx || !def) return;
    get().pushHistory('Randomize effect');
    const nextParams = { ...fx.params };
    for (const p of def.params) {
      if (fx.lockedParams.includes(p.key) || !p.randomizable) continue;
      if (p.type === 'number' && p.min !== undefined && p.max !== undefined) {
        const step = p.step ?? 1;
        const raw = p.min + Math.random() * (p.max - p.min);
        nextParams[p.key] = Number((Math.round(raw / step) * step).toFixed(3));
      } else if (p.type === 'boolean') {
        nextParams[p.key] = Math.random() > 0.5;
      } else if (p.type === 'select' && p.options?.length) {
        nextParams[p.key] = p.options[Math.floor(Math.random() * p.options.length)].value;
      }
    }
    set((s) => ({
      stack: s.stack.map((e) => (e.uid === uid ? { ...e, params: nextParams } : e)),
    }));
    get().toast(`Randomized ${fx.name}`, 'info');
  },

  randomizeStack: () => {
    const stack = get().stack;
    if (!stack.length) return;
    get().pushHistory('Randomize stack');
    const nextStack = stack.map((fx) => {
      const def = getEffectDef(fx.effectId);
      if (!def || !fx.enabled) return fx;
      const nextParams = { ...fx.params };
      for (const p of def.params) {
        if (fx.lockedParams.includes(p.key) || !p.randomizable) continue;
        if (p.type === 'number' && p.min !== undefined && p.max !== undefined) {
          const step = p.step ?? 1;
          const raw = p.min + Math.random() * (p.max - p.min);
          nextParams[p.key] = Number((Math.round(raw / step) * step).toFixed(3));
        }
      }
      return { ...fx, params: nextParams };
    });
    set({ stack: nextStack });
    get().toast('Shuffled unlocked parameters across stack', 'info');
  },

  hydrateStorage: async () => {
    const [customPals, customPresets] = await Promise.all([
      paletteStorage.list(),
      presetStorage.list(),
    ]);
    set({
      palettes: [...BUILTIN_PALETTES, ...customPals],
      presets: [...BUILTIN_PRESETS, ...customPresets],
    });
  },

  selectPalette: (palette) => {
    get().pushHistory('Change palette');
    set({ palette: structuredClone(palette), usePalette: true });
  },

  setUsePalette: (usePalette) => set({ usePalette, savedStatus: 'unsaved' }),

  updateActivePaletteColors: (colors) =>
    set((s) => ({ palette: { ...s.palette, colors }, savedStatus: 'unsaved' })),

  saveCustomPalette: async (name, colors) => {
    const pal: Palette = {
      id: `pal-user-${Date.now().toString(36)}`,
      name: name.trim() || 'Custom Palette',
      category: 'Custom',
      colors: colors.length >= 2 ? colors : ['#000000', '#ffffff'],
      builtin: false,
    };
    await paletteStorage.save(pal);
    set((s) => ({ palettes: [...s.palettes, pal], palette: pal }));
    get().toast(`Saved palette "${pal.name}"`, 'success');
  },

  deleteCustomPalette: async (id) => {
    await paletteStorage.remove(id);
    set((s) => {
      const next = s.palettes.filter((p) => p.id !== id);
      return { palettes: next, palette: s.palette.id === id ? next[0] ?? BUILTIN_PALETTES[0] : s.palette };
    });
    get().toast('Palette removed', 'info');
  },

  duplicatePalette: async (pal) => {
    const copy: Palette = {
      ...structuredClone(pal),
      id: `pal-user-${Date.now().toString(36)}`,
      name: `${pal.name} Copy`,
      category: 'Custom',
      builtin: false,
    };
    await paletteStorage.save(copy);
    set((s) => ({ palettes: [...s.palettes, copy], palette: copy }));
    get().toast(`Duplicated "${pal.name}"`, 'success');
  },

  toggleFavoritePalette: async (id) => {
    const target = get().palettes.find((p) => p.id === id);
    if (!target) return;
    const updated = { ...target, favorite: !target.favorite };
    if (!target.builtin) await paletteStorage.save(updated);
    set((s) => ({ palettes: s.palettes.map((p) => (p.id === id ? updated : p)) }));
  },

  renameCustomPalette: async (id, name) => {
    const target = get().palettes.find((p) => p.id === id);
    if (!target || target.builtin) return;
    const updated = { ...target, name: name.trim() || target.name };
    await paletteStorage.save(updated);
    set((s) => ({
      palettes: s.palettes.map((p) => (p.id === id ? updated : p)),
      palette: s.palette.id === id ? updated : s.palette,
    }));
  },

  applyPreset: (preset) => {
    get().pushHistory(`Apply preset ${preset.name}`);
    const clonedStack = structuredClone(preset.stack).map((fx, i) => ({
      ...fx,
      uid: `fx-${Date.now().toString(36)}-${i}`,
    }));
    const pal = preset.customPalette
      ? structuredClone(preset.customPalette)
      : get().palettes.find((p) => p.id === preset.paletteId) ?? get().palette;
    set({
      stack: clonedStack,
      selectedEffectUid: clonedStack[0]?.uid ?? null,
      palette: pal,
      usePalette: preset.usePalette,
      keyframes: preset.keyframes ? structuredClone(preset.keyframes) : [],
    });
    get().toast(`Applied preset "${preset.name}"`, 'success');
  },

  saveCurrentAsPreset: async (name, category) => {
    const s = get();
    const preset: Preset = {
      id: `pre-user-${Date.now().toString(36)}`,
      name: name.trim() || 'Untitled Preset',
      category: category || 'Custom',
      builtin: false,
      stack: structuredClone(s.stack),
      paletteId: s.palette.id,
      customPalette: s.palette.builtin ? undefined : structuredClone(s.palette),
      usePalette: s.usePalette,
      keyframes: structuredClone(s.keyframes),
    };
    await presetStorage.save(preset);
    set((prev) => ({ presets: [...prev.presets, preset] }));
    get().toast(`Saved preset "${preset.name}"`, 'success');
  },

  deleteCustomPreset: async (id) => {
    await presetStorage.remove(id);
    set((s) => ({ presets: s.presets.filter((p) => p.id !== id) }));
    get().toast('Preset deleted', 'info');
  },

  duplicatePreset: async (preset) => {
    const copy: Preset = {
      ...structuredClone(preset),
      id: `pre-user-${Date.now().toString(36)}`,
      name: `${preset.name} Copy`,
      builtin: false,
    };
    await presetStorage.save(copy);
    set((s) => ({ presets: [...s.presets, copy] }));
    get().toast(`Duplicated "${preset.name}"`, 'success');
  },

  renameCustomPreset: async (id, name) => {
    const target = get().presets.find((p) => p.id === id);
    if (!target || target.builtin) return;
    const updated = { ...target, name: name.trim() || target.name };
    await presetStorage.save(updated);
    set((s) => ({ presets: s.presets.map((p) => (p.id === id ? updated : p)) }));
  },

  importPreset: async (preset) => {
    const clean: Preset = {
      ...preset,
      id: `pre-user-${Date.now().toString(36)}`,
      builtin: false,
    };
    await presetStorage.save(clean);
    set((s) => ({ presets: [...s.presets, clean] }));
    get().applyPreset(clean);
  },

  setPlayheadTime: (t) =>
    set((s) => ({ playheadTime: Math.max(0, Math.min(s.animation.duration, t)) })),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  updateAnimation: (partial) =>
    set((s) => ({ animation: { ...s.animation, ...partial }, savedStatus: 'unsaved' })),

  addOrUpdateKeyframe: (effectUid, paramKey, value, easing = 'linear') => {
    const time = Number(get().playheadTime.toFixed(2));
    get().pushHistory('Add keyframe');
    set((s) => {
      const existing = s.keyframes.find(
        (k) => k.effectUid === effectUid && k.paramKey === paramKey && Math.abs(k.time - time) < 0.05
      );
      if (existing) {
        return {
          keyframes: s.keyframes.map((k) => (k.id === existing.id ? { ...k, value, easing } : k)),
        };
      }
      return {
        keyframes: [
          ...s.keyframes,
          { id: `kf-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, effectUid, paramKey, time, value, easing },
        ],
        timelineOpen: true,
      };
    });
    get().toast(`Keyframe set at ${time.toFixed(2)}s`, 'info');
  },

  deleteKeyframe: (id) => {
    get().pushHistory('Delete keyframe');
    set((s) => ({ keyframes: s.keyframes.filter((k) => k.id !== id) }));
  },

  updateKeyframeEasing: (id, easing) => {
    get().pushHistory('Update easing');
    set((s) => ({ keyframes: s.keyframes.map((k) => (k.id === id ? { ...k, easing } : k)) }));
  },

  clearKeyframes: () => {
    get().pushHistory('Clear keyframes');
    set({ keyframes: [] });
  },

  loadSavedProject: (p) => {
    set({
      projectId: p.id,
      projectName: p.name,
      savedStatus: 'saved',
      asset: {
        id: `asset-${p.id}`,
        name: p.assetName,
        kind: p.assetKind,
        mimeType: p.assetMimeType,
        width: p.assetWidth,
        height: p.assetHeight,
        fileSize: p.assetDataUrl.length,
        srcUrl: p.assetDataUrl,
      },
      stack: structuredClone(p.stack),
      selectedEffectUid: p.stack[0]?.uid ?? null,
      palette: structuredClone(p.palette),
      usePalette: p.usePalette,
      keyframes: structuredClone(p.keyframes),
      animation: structuredClone(p.animation),
      canvas: {
        ...get().canvas,
        bgMode: p.canvasBgMode,
        customBg: p.canvasCustomBg,
      },
      historyPast: [],
      historyFuture: [],
      activeModal: 'none',
    });
    get().toast(`Opened project "${p.name}"`, 'success');
  },

  newProject: () => {
    const fx = createEffectInstance('ed-floyd-steinberg');
    set({
      projectId: `proj-${Date.now().toString(36)}`,
      projectName: 'Untitled Composition',
      savedStatus: 'unsaved',
      stack: [fx],
      selectedEffectUid: fx.uid,
      keyframes: [],
      playheadTime: 0,
      isPlaying: false,
      historyPast: [],
      historyFuture: [],
    });
    get().toast('Started new project', 'info');
  },

  toast: (message, type = 'info') => {
    const id = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, message, type }] }));
    setTimeout(() => get().dismissToast(id), 3200);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
