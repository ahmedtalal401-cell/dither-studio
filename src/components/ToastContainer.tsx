import { X } from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

export function ToastContainer() {
  const toasts = useEditorStore((s) => s.toasts);
  const dismiss = useEditorStore((s) => s.dismissToast);

  if (!toasts.length) return null;

  return (
    <div className="pointer-events-none fixed bottom-11 left-1/2 z-[100] flex -translate-x-1/2 flex-col items-center gap-1.5">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="ds-toast-in pointer-events-auto flex items-center gap-3 border px-3 py-1.5 font-mono text-[11px]"
          style={{
            backgroundColor: 'var(--bg-active)',
            color: 'var(--bg-active-text)',
            borderColor: 'var(--bg-active)',
          }}
        >
          <span>{t.message}</span>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      ))}
    </div>
  );
}
