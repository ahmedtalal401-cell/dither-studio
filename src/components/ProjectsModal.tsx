import { Copy, Download, FolderOpen, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { triggerBlobDownload } from '../services/exportService';
import { projectStorage } from '../services/storage';
import { useEditorStore } from '../stores/editorStore';
import type { SavedProject } from '../types/studio';

interface ProjectsModalProps {
  onSaveCurrent: () => Promise<void>;
}

export function ProjectsModal({ onSaveCurrent }: ProjectsModalProps) {
  const activeModal = useEditorStore((s) => s.activeModal);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);
  const loadSavedProject = useEditorStore((s) => s.loadSavedProject);
  const newProject = useEditorStore((s) => s.newProject);
  const toast = useEditorStore((s) => s.toast);

  const [projects, setProjects] = useState<SavedProject[]>([]);
  const [loading, setLoading] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  const refresh = async () => {
    setLoading(true);
    setProjects(await projectStorage.list());
    setLoading(false);
  };

  useEffect(() => {
    if (activeModal === 'projects') refresh();
  }, [activeModal]);

  if (activeModal !== 'projects') return null;

  const handleDelete = async (id: string) => {
    await projectStorage.remove(id);
    await refresh();
    toast('Project deleted', 'info');
  };

  const handleDuplicate = async (p: SavedProject) => {
    const copy: SavedProject = {
      ...structuredClone(p),
      id: `proj-${Date.now().toString(36)}`,
      name: `${p.name} Copy`,
      updatedAt: Date.now(),
    };
    await projectStorage.save(copy);
    await refresh();
    toast('Project duplicated', 'success');
  };

  const handleImportFile = async (file: File) => {
    try {
      const parsed = JSON.parse(await file.text()) as SavedProject;
      if (!parsed.assetDataUrl || !Array.isArray(parsed.stack)) {
        throw new Error('Invalid project file');
      }
      parsed.id = `proj-${Date.now().toString(36)}`;
      parsed.updatedAt = Date.now();
      await projectStorage.save(parsed);
      await refresh();
      loadSavedProject(parsed);
    } catch {
      toast('Could not open project file.', 'error');
    }
  };

  return (
    <div className="ds-backdrop-in fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="ds-modal-in studio-glass flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b px-5 py-3" style={{ borderColor: 'var(--border-subtle)' }}>
          <h2 className="text-[12px] font-bold uppercase tracking-[0.06em]">Projects</h2>
          <button type="button" onClick={() => setActiveModal('none')} className="ds-press p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-2 border-b px-4 py-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            type="button"
            onClick={async () => { await onSaveCurrent(); await refresh(); }}
            className="inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
          >
            <Plus className="h-3.5 w-3.5" />
            Save Current Project
          </button>
          <button
            type="button"
            onClick={() => { newProject(); setActiveModal('none'); }}
            className="rounded border px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            New Project
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
            style={{ borderColor: 'var(--border-strong)' }}
          >
            <Upload className="h-3.5 w-3.5" />
            Import .ditherproj.json
          </button>
          <input
            ref={importRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImportFile(f);
              e.target.value = '';
            }}
          />
        </div>

        <div className="studio-scroll flex-1 overflow-y-auto p-4">
          {loading ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>Loading local projects…</p>
          ) : !projects.length ? (
            <p className="py-8 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
              No saved projects yet. Press Ctrl+S or click Save Current Project to store your work locally.
            </p>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex gap-3 rounded-lg border p-2.5"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
                    {p.thumbnailDataUrl || p.assetDataUrl ? (
                      <img src={p.thumbnailDataUrl || p.assetDataUrl} alt={p.name} className="h-full w-full object-cover pixelated" />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="truncate text-xs font-semibold">{p.name}</div>
                      <div className="text-[10px] font-mono" style={{ color: 'var(--text-muted)' }}>
                        {p.stack.length} fx · {new Date(p.updatedAt).toLocaleDateString()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 pt-1">
                      <button
                        type="button"
                        onClick={() => loadSavedProject(p)}
                        className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-text)' }}
                      >
                        <FolderOpen className="h-3 w-3" />
                        Open
                      </button>
                      <button
                        type="button"
                        title="Export portable project file"
                        onClick={() => {
                          const blob = new Blob([JSON.stringify(p)], { type: 'application/json' });
                          triggerBlobDownload(blob, `${p.name.toLowerCase().replace(/\s+/g, '-')}.ditherproj.json`);
                        }}
                        className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                      <button type="button" title="Duplicate" onClick={() => handleDuplicate(p)} className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer">
                        <Copy className="h-3 w-3" />
                      </button>
                      <button type="button" title="Delete" onClick={() => handleDelete(p.id)} className="rounded p-1 hover:bg-[var(--bg-hover)] cursor-pointer" style={{ color: 'var(--danger)' }}>
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
