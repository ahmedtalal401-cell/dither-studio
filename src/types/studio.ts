export type ThemeId = 'graphite' | 'green' | 'amber' | 'light' | 'neon';

export type EffectCategory =
  | 'error-diffusion'
  | 'ordered'
  | 'pattern'
  | 'glitch'
  | 'special'
  | 'color'
  | 'temporal';

export type BlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'difference'
  | 'exclusion'
  | 'add'
  | 'hardlight';

export type ParamType = 'number' | 'boolean' | 'select' | 'color';

export interface ParamOption {
  label: string;
  value: string;
}

export interface ParamSchema {
  key: string;
  label: string;
  type: ParamType;
  defaultValue: number | boolean | string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: ParamOption[];
  tooltip?: string;
  animatable?: boolean;
  randomizable?: boolean;
}

export interface EffectDef {
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  params: ParamSchema[];
}

export interface EffectInstance {
  uid: string;
  effectId: string;
  name: string;
  enabled: boolean;
  opacity: number; // 0..1
  blendMode: BlendMode;
  params: Record<string, number | boolean | string>;
  lockedParams: string[];
  expanded: boolean;
}

export interface Palette {
  id: string;
  name: string;
  colors: string[]; // hex strings
  category: string;
  builtin?: boolean;
  favorite?: boolean;
}

export type EasingType = 'linear' | 'ease-in' | 'ease-out' | 'ease-in-out';

export interface Keyframe {
  id: string;
  effectUid: string;
  paramKey: string;
  time: number; // seconds
  value: number;
  easing: EasingType;
}

export interface AnimationSettings {
  duration: number; // seconds
  fps: number;
  loop: boolean;
  startTime: number;
  endTime: number;
  playbackSpeed: number;
}

export type CanvasBgMode = 'checker' | 'dark' | 'light' | 'custom';

export interface CanvasSettings {
  zoom: number;
  panX: number;
  panY: number;
  bgMode: CanvasBgMode;
  customBg: string;
  showSplit: boolean;
  splitPos: number; // 0..1
  showOriginal: boolean;
  pixelated: boolean;
  previewScale: number; // 0.25..1
}

export interface AssetInfo {
  id: string;
  name: string;
  kind: 'image' | 'video';
  mimeType: string;
  width: number;
  height: number;
  fileSize: number;
  duration?: number;
  fps?: number;
  srcUrl: string;
  isSample?: boolean;
}

export interface Preset {
  id: string;
  name: string;
  category: string;
  description?: string;
  builtin?: boolean;
  stack: EffectInstance[];
  paletteId: string;
  customPalette?: Palette;
  usePalette: boolean;
  keyframes?: Keyframe[];
}

export interface SavedProject {
  id: string;
  name: string;
  updatedAt: number;
  assetName: string;
  assetKind: 'image' | 'video';
  assetMimeType: string;
  assetWidth: number;
  assetHeight: number;
  assetDataUrl: string; // embedded portable data URL (for images)
  stack: EffectInstance[];
  palette: Palette;
  usePalette: boolean;
  keyframes: Keyframe[];
  animation: AnimationSettings;
  canvasBgMode: CanvasBgMode;
  canvasCustomBg: string;
  thumbnailDataUrl?: string;
}

export interface HistorySnapshot {
  stack: EffectInstance[];
  palette: Palette;
  usePalette: boolean;
  keyframes: Keyframe[];
  label: string;
}

export interface ExportOptions {
  format: 'png' | 'jpeg' | 'webp' | 'bmp' | 'svg' | 'gif' | 'mp4' | 'webm' | 'png-sequence';
  width: number;
  height: number;
  keepAspect: boolean;
  scalePct: number;
  quality: number; // 0.1..1
  transparentBg: boolean;
  bgColor: string;
  filename: string;
  svgMode: 'spans' | 'contours';
  svgThreshold: number;
  svgInvert: boolean;
  svgSimplify: number;
  svgMinPathSize: number;
  svgColor: string;
  gifFps: number;
  gifLoop: boolean;
  stillsFormat?: 'png' | 'jpeg';
  useFullVideoRange?: boolean;
}

export interface BatchItem {
  id: string;
  file: File;
  name: string;
  width: number;
  height: number;
  size: number;
  previewUrl: string;
  selected: boolean;
  status: 'idle' | 'processing' | 'done' | 'error';
  progress: number;
  outputBlob?: Blob;
  outputName?: string;
  error?: string;
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'info' | 'success' | 'error';
}

export type LeftTab = 'effects' | 'stack' | 'palettes' | 'presets' | 'assets' | 'batch';
