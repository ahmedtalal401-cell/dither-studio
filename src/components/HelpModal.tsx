import { X } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

const SHORTCUTS = [
  ['Ctrl / Cmd + Z', 'Undo'],
  ['Ctrl / Cmd + Shift + Z', 'Redo'],
  ['Ctrl / Cmd + S', 'Save project locally'],
  ['Ctrl / Cmd + O', 'Import image or video'],
  ['Ctrl / Cmd + E', 'Open Export dialog'],
  ['Space', 'Play / Pause timeline'],
  ['+ / -', 'Zoom in / out'],
  ['0', 'Fit image to screen'],
  ['Delete', 'Remove selected effect'],
  ['Esc', 'Close active modal'],
];

export function HelpModal() {
  const activeModal = useEditorStore((s) => s.activeModal);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);

  if (activeModal !== 'help') return null;

  return (
    <div className="ds-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="ds-modal-in studio-glass flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-[12px] font-bold uppercase tracking-[0.06em]">Guide</h2>
          <button type="button" onClick={() => setActiveModal('none')} className="ds-press p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="studio-scroll flex-1 overflow-y-auto p-5 space-y-4 text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
          <section>
            <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Getting Started</h3>
            <p>
              Import any PNG, JPG, WebP, BMP, GIF, SVG, MP4, or WebM via the Import button, drag-and-drop onto the canvas, or paste from your clipboard. All pixel processing runs locally inside your browser using a Web Worker—your images never leave your device.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Stacking Effects Non-Destructively</h3>
            <p>
              In the <strong>Effects</strong> tab, clicking an algorithm replaces the active stack for quick exploration, while clicking the <strong>+</strong> button appends it to your pipeline. Switch to the <strong>Stack</strong> tab to drag-reorder effects, toggle visibility, duplicate, or adjust blend modes and opacity in the right Inspector.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Palettes & CMYK Print Screening</h3>
            <p>
              Use the <strong>Palettes</strong> tab to edit custom colors, generate cohesive schemes, or extract a palette directly from your source photo using K-Means or Median Cut clustering. For offset print previews, select <strong>CMYK Halftone Screen</strong> under Color & CMYK (note that on-screen RGB simulation approximates subtractive ink plates and is not ICC color-managed proof output).
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-1" style={{ color: 'var(--text-primary)' }}>Animation, Video & Export</h3>
            <p>
              Click any diamond icon beside an animatable parameter to set a keyframe at the playhead, then open the bottom Timeline to scrub, adjust easing, FPS, or duration. Export still images as PNG, JPG, WebP, BMP, or genuine SVG vectors (pixel run-length paths or simplified contours for cutting/embroidery). Export animations as GIF, WebM, or a PNG sequence ZIP.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold mb-2" style={{ color: 'var(--text-primary)' }}>Keyboard Shortcuts</h3>
            <div className="divide-y rounded border" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
              {SHORTCUTS.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between px-3 py-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>{label}</span>
                  <kbd className="font-mono text-[11px]" style={{ color: 'var(--text-primary)' }}>{key}</kbd>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
