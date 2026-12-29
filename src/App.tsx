/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CentralCanvas } from './components/CentralCanvas';
import { ExportModal } from './components/ExportModal';
import { HelpModal } from './components/HelpModal';
import { LeftSidebar } from './components/LeftSidebar';
import { ProjectsModal } from './components/ProjectsModal';
import { RightInspector } from './components/RightInspector';
import { TimelinePanel } from './components/TimelinePanel';
import { ToastContainer } from './components/ToastContainer';
import { TopBar } from './components/TopBar';
import { runEffectPipeline } from './engine/core/pipeline';
import { copyImageDataToClipboard } from './services/exportService';
import {
  captureVideoFrameSync,
  extractImageDataFromUrl,
  extractVideoFrame,
  loadFileAsAsset,
  renderFullResolution,
  urlToDataUrl,
} from './services/mediaLoader';
import { projectStorage } from './services/storage';
import { useEditorStore } from './stores/editorStore';
import type { SavedProject } from './types/studio';
import type { RenderRequest, RenderResponse } from './workers/render.worker';

export default function App() {
  const asset = useEditorStore((s) => s.asset);
  const stack = useEditorStore((s) => s.stack);
  const palette = useEditorStore((s) => s.palette);
  const keyframes = useEditorStore((s) => s.keyframes);
  const playheadTime = useEditorStore((s) => s.playheadTime);
  const isPlaying = useEditorStore((s) => s.isPlaying);
  const animation = useEditorStore((s) => s.animation);
  const previewScale = useEditorStore((s) => s.canvas.previewScale);
  const theme = useEditorStore((s) => s.theme);
  const rightOpen = useEditorStore((s) => s.rightOpen);
  const hydrateStorage = useEditorStore((s) => s.hydrateStorage);
  const setAsset = useEditorStore((s) => s.setAsset);
  const setRendering = useEditorStore((s) => s.setRendering);
  const updateCanvas = useEditorStore((s) => s.updateCanvas);
  const toast = useEditorStore((s) => s.toast);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement>(null);
  const outputCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const sourceCacheRef = useRef<{ url: string; scale: number; data: ImageData } | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const workerBusyRef = useRef(false);
  const pendingReqRef = useRef<RenderRequest | null>(null);
  const isPlayingRef = useRef(false);
  const jobIdRef = useRef(0);
  const renderStartRef = useRef(0);
  const [videoReadyTick, setVideoReadyTick] = useState(0);
  const handleVideoReady = useCallback(() => {
    setVideoReadyTick((t) => t + 1);
  }, []);

  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  // Sync theme attribute on mount/change
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Hydrate IndexedDB custom palettes & presets once
  useEffect(() => {
    hydrateStorage();
  }, [hydrateStorage]);

  // Initialize Web Worker for non-blocking pixel processing
  useEffect(() => {
    try {
      const worker = new Worker(new URL('./workers/render.worker.ts', import.meta.url), {
        type: 'module',
      });
      worker.onmessage = (e: MessageEvent<RenderResponse>) => {
        const { jobId, width, height, buffer } = e.data;
        workerBusyRef.current = false;

        // During live playback, always paint completed frames instead of discarding them
        if (isPlayingRef.current || jobId === jobIdRef.current) {
          const outCanvas = outputCanvasRef.current;
          if (outCanvas) {
            if (outCanvas.width !== width || outCanvas.height !== height) {
              outCanvas.width = width;
              outCanvas.height = height;
            }
            const ctx = outCanvas.getContext('2d');
            if (ctx) {
              ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer), width, height), 0, 0);
            }
          }
          setRendering(false, Math.max(1, Math.round(performance.now() - renderStartRef.current)));
        }

        // Immediately dispatch queued latest frame if one arrived while busy
        if (pendingReqRef.current && workerRef.current) {
          const next = pendingReqRef.current;
          pendingReqRef.current = null;
          workerBusyRef.current = true;
          renderStartRef.current = performance.now();
          workerRef.current.postMessage(next, [next.buffer]);
        }
      };
      workerRef.current = worker;
      return () => {
        worker.terminate();
        workerRef.current = null;
        workerBusyRef.current = false;
        pendingReqRef.current = null;
      };
    } catch {
      workerRef.current = null;
    }
  }, [setRendering]);

  // Dispatch a frame to the worker with latest-wins backpressure
  const submitRenderFrame = useCallback(
    (src: ImageData, time: number, skipOriginalIfHidden = false) => {
      const st = useEditorStore.getState();
      const orig = originalCanvasRef.current;
      if (orig && (!skipOriginalIfHidden || st.canvas.showOriginal || st.canvas.showSplit)) {
        if (orig.width !== src.width || orig.height !== src.height) {
          orig.width = src.width;
          orig.height = src.height;
        }
        orig.getContext('2d')?.putImageData(src, 0, 0);
      }

      const jobId = ++jobIdRef.current;
      if (workerRef.current) {
        const copy = src.data.slice();
        const req: RenderRequest = {
          jobId,
          width: src.width,
          height: src.height,
          buffer: copy.buffer as ArrayBuffer,
          stack: st.stack,
          paletteColors: st.palette.colors,
          keyframes: st.keyframes,
          time,
        };
        if (workerBusyRef.current) {
          pendingReqRef.current = req;
        } else {
          workerBusyRef.current = true;
          renderStartRef.current = performance.now();
          if (!isPlayingRef.current) setRendering(true);
          workerRef.current.postMessage(req, [req.buffer]);
        }
      } else {
        const t0 = performance.now();
        const out = runEffectPipeline(src.data, src.width, src.height, {
          stack: st.stack,
          paletteColors: st.palette.colors,
          keyframes: st.keyframes,
          time,
        });
        const outCanvas = outputCanvasRef.current;
        if (outCanvas) {
          if (outCanvas.width !== src.width || outCanvas.height !== src.height) {
            outCanvas.width = src.width;
            outCanvas.height = src.height;
          }
          outCanvas.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(out), src.width, src.height), 0, 0);
        }
        setRendering(false, Math.max(1, Math.round(performance.now() - t0)));
      }
    },
    [setRendering]
  );

  // Fit canvas to viewport helper
  const fitCanvas = useCallback(() => {
    const a = useEditorStore.getState().asset;
    if (!a) return;
    const availW = Math.max(320, window.innerWidth - (useEditorStore.getState().leftOpen ? 252 : 0) - (useEditorStore.getState().rightOpen ? 256 : 0) - 48);
    const availH = Math.max(240, window.innerHeight - 44 - 32 - (useEditorStore.getState().timelineOpen ? useEditorStore.getState().timelineHeight : 0) - 48);
    const zoom = Math.max(0.1, Math.min(4, Math.min(availW / a.width, availH / a.height)));
    updateCanvas({ zoom: Number(zoom.toFixed(3)), panX: 0, panY: 0 });
  }, [updateCanvas]);

  // Auto-fit when a new asset loads
  useEffect(() => {
    if (!asset) return;
    sourceCacheRef.current = null;
    const id = requestAnimationFrame(fitCanvas);
    return () => cancelAnimationFrame(id);
  }, [asset, fitCanvas]);

  // Helper to get current source ImageData (for preview, extraction, etc.)
  const getPreviewSourceData = useCallback(async (scale: number): Promise<ImageData | null> => {
    const a = useEditorStore.getState().asset;
    if (!a) return null;
    if (a.kind === 'video') {
      const video = videoRef.current;
      if (!video) return null;
      // During live playback, pull directly from the actively playing element without seeking
      return extractVideoFrame(video, useEditorStore.getState().playheadTime, scale, !useEditorStore.getState().isPlaying);
    }
    if (
      sourceCacheRef.current &&
      sourceCacheRef.current.url === a.srcUrl &&
      sourceCacheRef.current.scale === scale
    ) {
      return sourceCacheRef.current.data;
    }
    const data = await extractImageDataFromUrl(a.srcUrl, scale);
    sourceCacheRef.current = { url: a.srcUrl, scale, data };
    return data;
  }, []);

  // Main render trigger when PAUSED (or when editing effects/palette/scrubbing)
  useEffect(() => {
    if (!asset || isPlaying) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const src = await getPreviewSourceData(previewScale);
        if (!src || cancelled) return;
        submitRenderFrame(src, playheadTime, false);
      } catch {
        setRendering(false);
      }
    }, 24);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [asset, stack, palette, keyframes, playheadTime, previewScale, isPlaying, videoReadyTick, getPreviewSourceData, submitRenderFrame, setRendering]);

  // Smooth dedicated live playback loop (zero React thrashing, zero cancelled worker frames)
  useEffect(() => {
    const video = videoRef.current;
    const activeAsset = useEditorStore.getState().asset;
    if (!isPlaying) {
      if (video && !video.paused) video.pause();
      return;
    }

    let raf = 0;
    let alive = true;
    let lastTs = performance.now();
    let lastPlayheadSync = 0;
    let lastVideoTime = -1;
    let imgTime = useEditorStore.getState().playheadTime;

    if (activeAsset?.kind === 'video' && video) {
      const st = useEditorStore.getState();
      const startT = Math.max(0, st.animation.startTime);
      const maxT = Math.max(startT + 0.1, st.animation.endTime || st.animation.duration);
      video.playbackRate = Math.max(0.25, Math.min(4, st.animation.playbackSpeed));
      if (video.currentTime < startT || video.currentTime >= maxT) {
        try { video.currentTime = startT; } catch { /* ignore */ }
      }
      video.play().catch(() => { /* ignore autoplay block */ });
    }

    const tick = (ts: number) => {
      if (!alive) return;
      const dt = Math.min(0.1, (ts - lastTs) / 1000);
      lastTs = ts;
      const st = useEditorStore.getState();
      const startT = Math.max(0, st.animation.startTime);
      const maxT = Math.max(startT + 0.1, st.animation.endTime || st.animation.duration);

      if (st.asset?.kind === 'video' && video) {
        const rate = Math.max(0.25, Math.min(4, st.animation.playbackSpeed));
        if (Math.abs(video.playbackRate - rate) > 0.01) video.playbackRate = rate;

        const cur = video.currentTime;
        if (cur >= maxT || video.ended) {
          if (st.animation.loop) {
            try { video.currentTime = startT; } catch { /* ignore */ }
            video.play().catch(() => {});
            lastVideoTime = -1;
            st.setPlayheadTime(startT);
          } else {
            video.pause();
            st.setPlayheadTime(maxT);
            st.setIsPlaying(false);
            return;
          }
        } else {
          // Adaptive resolution during live playback so even 1080p/4K videos stay silky smooth
          if (video.readyState >= 2 && video.videoWidth > 0 && Math.abs(cur - lastVideoTime) > 0.004) {
            lastVideoTime = cur;
            const maxDim = Math.max(video.videoWidth, video.videoHeight);
            const liveScale = Math.min(st.canvas.previewScale, 540 / maxDim);
            const frame = captureVideoFrameSync(video, Math.max(0.2, liveScale));
            if (frame) {
              submitRenderFrame(frame, cur, true);
            }
          }
          // Throttle timeline UI timecode updates to ~15Hz
          if (ts - lastPlayheadSync > 66) {
            lastPlayheadSync = ts;
            st.setPlayheadTime(cur);
          }
        }
      } else if (st.asset?.kind === 'image') {
        imgTime += dt * st.animation.playbackSpeed;
        if (imgTime >= maxT) {
          if (st.animation.loop) {
            imgTime = startT;
          } else {
            st.setPlayheadTime(maxT);
            st.setIsPlaying(false);
            return;
          }
        }
        const cached = sourceCacheRef.current;
        if (cached && cached.url === st.asset.srcUrl) {
          submitRenderFrame(cached.data, imgTime, true);
        }
        if (ts - lastPlayheadSync > 66) {
          lastPlayheadSync = ts;
          st.setPlayheadTime(imgTime);
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      pendingReqRef.current = null;
      if (video && !video.paused) video.pause();
    };
  }, [isPlaying, submitRenderFrame]);

  // Full-resolution render helper for Export & Clipboard
  const getFullResRendered = useCallback(async (): Promise<ImageData | null> => {
    const st = useEditorStore.getState();
    if (!st.asset) return null;
    const src =
      st.asset.kind === 'video' && videoRef.current
        ? await extractVideoFrame(videoRef.current, st.playheadTime, 1, true)
        : await extractImageDataFromUrl(st.asset.srcUrl, 1);
    if (!src) return null;
    return renderFullResolution(src, st.stack, st.palette.colors, st.keyframes, st.playheadTime);
  }, []);

  const getSourceFrameAtTime = useCallback(async (time: number): Promise<ImageData> => {
    const st = useEditorStore.getState();
    if (!st.asset) throw new Error('No media loaded');
    const maxDim = 960;
    const scale = Math.min(1, maxDim / Math.max(st.asset.width, st.asset.height));
    if (st.asset.kind === 'video' && videoRef.current) {
      const frame = await extractVideoFrame(videoRef.current, time, scale, true);
      if (!frame) throw new Error('Could not read video frame.');
      return frame;
    }
    return extractImageDataFromUrl(st.asset.srcUrl, scale);
  }, []);

  // File import handler
  const handleFiles = useCallback(
    async (files: FileList | File[]) => {
      const first = Array.from(files)[0];
      if (!first) return;
      try {
        const nextAsset = await loadFileAsAsset(first);
        setAsset(nextAsset);
        toast(`Imported ${nextAsset.name}`, 'success');
      } catch (err) {
        toast(err instanceof Error ? err.message : 'Failed to import file', 'error');
      }
    },
    [setAsset, toast]
  );

  // Paste images from clipboard
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            handleFiles([file]);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFiles]);

  // Save current project to IndexedDB
  const handleSaveProject = useCallback(async () => {
    const st = useEditorStore.getState();
    if (!st.asset) {
      toast('Import an image before saving a project.', 'error');
      return;
    }
    st.setSavedStatus('saving');
    try {
      const assetDataUrl = st.asset.kind === 'image' ? await urlToDataUrl(st.asset.srcUrl) : '';
      let thumb: string | undefined;
      if (outputCanvasRef.current && outputCanvasRef.current.width > 0) {
        const tc = document.createElement('canvas');
        const ratio = outputCanvasRef.current.height / Math.max(1, outputCanvasRef.current.width);
        tc.width = 160;
        tc.height = Math.max(60, Math.round(160 * ratio));
        tc.getContext('2d')?.drawImage(outputCanvasRef.current, 0, 0, tc.width, tc.height);
        thumb = tc.toDataURL('image/jpeg', 0.72);
      }
      const proj: SavedProject = {
        id: st.projectId,
        name: st.projectName,
        updatedAt: Date.now(),
        assetName: st.asset.name,
        assetKind: st.asset.kind,
        assetMimeType: st.asset.mimeType,
        assetWidth: st.asset.width,
        assetHeight: st.asset.height,
        assetDataUrl,
        stack: structuredClone(st.stack),
        palette: structuredClone(st.palette),
        usePalette: st.usePalette,
        keyframes: structuredClone(st.keyframes),
        animation: structuredClone(st.animation),
        canvasBgMode: st.canvas.bgMode,
        canvasCustomBg: st.canvas.customBg,
        thumbnailDataUrl: thumb,
      };
      await projectStorage.save(proj);
      st.setSavedStatus('saved');
      toast(`Saved "${proj.name}" locally`, 'success');
    } catch {
      st.setSavedStatus('unsaved');
      toast('Could not save project to IndexedDB.', 'error');
    }
  }, [toast]);

  const handleCopyClipboard = useCallback(async () => {
    try {
      const rendered = await getFullResRendered();
      if (!rendered) throw new Error('No image loaded');
      await copyImageDataToClipboard(rendered);
      toast('Copied processed output to clipboard', 'success');
    } catch {
      toast('Clipboard copy unavailable in this browser.', 'error');
    }
  }, [getFullResRendered, toast]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT');
      const st = useEditorStore.getState();

      if (e.key === 'Escape' && st.activeModal !== 'none') {
        st.setActiveModal('none');
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveProject();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        fileInputRef.current?.click();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'e') {
        e.preventDefault();
        st.setActiveModal('export');
        return;
      }

      if (typing) return;

      if (e.key === ' ') {
        e.preventDefault();
        st.setIsPlaying(!st.isPlaying);
      } else if (e.key === '0') {
        fitCanvas();
      } else if (e.key === '=' || e.key === '+') {
        st.updateCanvas({ zoom: Math.min(12, st.canvas.zoom * 1.18) });
      } else if (e.key === '-') {
        st.updateCanvas({ zoom: Math.max(0.1, st.canvas.zoom * 0.85) });
      } else if (e.key === 'Delete' && st.selectedEffectUid) {
        st.removeEffect(st.selectedEffectUid);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fitCanvas, handleSaveProject]);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden" style={{ backgroundColor: 'var(--bg-app)' }}>
      {/* Hidden global file importer */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/*,.bmp,.tiff,.svg"
        className="hidden"
        onChange={(e) => {
          if (e.target.files?.length) handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      <TopBar
        onImportClick={() => fileInputRef.current?.click()}
        onSaveProject={handleSaveProject}
        onFitCanvas={fitCanvas}
        onCopyClipboard={handleCopyClipboard}
      />

      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftSidebar
          onImportClick={() => fileInputRef.current?.click()}
          getSourceImageData={() => getPreviewSourceData(0.5)}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <CentralCanvas
            originalCanvasRef={originalCanvasRef}
            outputCanvasRef={outputCanvasRef}
            videoRef={videoRef}
            onFilesDrop={handleFiles}
            onImportClick={() => fileInputRef.current?.click()}
            onFitCanvas={fitCanvas}
            onVideoReady={handleVideoReady}
          />
          <TimelinePanel />
        </div>

        {rightOpen && <RightInspector />}
      </div>

      <ExportModal
        getFullResRendered={getFullResRendered}
        getSourceFrameAtTime={getSourceFrameAtTime}
      />
      <ProjectsModal onSaveCurrent={handleSaveProject} />
      <HelpModal />
      <ToastContainer />
    </div>
  );
}
