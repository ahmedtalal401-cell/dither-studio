import {
  Contrast,
  FolderOpen,
  HelpCircle,
  PanelLeft,
  PanelRight,
  Redo2,
  Save,
  Undo2,
  Upload,
} from 'lucide-react';
import { useEditorStore } from '../stores/editorStore';

interface TopBarProps {
  onImportClick: () => void;
  onSaveProject: () => void;
  onFitCanvas: () => void;
  onCopyClipboard: () => void;
}

export function TopBar({ onImportClick, onSaveProject }: TopBarProps) {
  const projectName = useEditorStore((s) => s.projectName);
  const setProjectName = useEditorStore((s) => s.setProjectName);
  const savedStatus = useEditorStore((s) => s.savedStatus);
  const theme = useEditorStore((s) => s.theme);
  const setTheme = useEditorStore((s) => s.setTheme);
  const undo = useEditorStore((s) => s.undo);
  const redo = useEditorStore((s) => s.redo);
  const canUndo = useEditorStore((s) => s.historyPast.length > 0);
  const canRedo = useEditorStore((s) => s.historyFuture.length > 0);
  const leftOpen = useEditorStore((s) => s.leftOpen);
  const rightOpen = useEditorStore((s) => s.rightOpen);
  const setLeftOpen = useEditorStore((s) => s.setLeftOpen);
  const setRightOpen = useEditorStore((s) => s.setRightOpen);
  const setActiveModal = useEditorStore((s) => s.setActiveModal);

  const iconBtn =
    'ds-press flex h-7 w-7 items-center justify-center hover:bg-[var(--bg-hover)] disabled:opacity-25 cursor-pointer';

  return (
    <header
      className="studio-panel relative z-40 flex h-10 shrink-0 items-center justify-between gap-4 border-b px-3 select-none"
      style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
    >
      {/* Left: Stark Wordmark + Open/Save */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex items-center gap-2 pr-3 border-r" style={{ borderColor: 'var(--border-subtle)' }}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <rect x="0" y="0" width="7" height="7" fill="var(--text-primary)" />
            <rect x="7" y="7" width="7" height="7" fill="var(--text-primary)" />
            <rect x="7" y="0" width="7" height="7" fill="var(--text-primary)" opacity="0.2" />
            <rect x="0" y="7" width="7" height="7" fill="var(--text-primary)" opacity="0.2" />
          </svg>
          <span className="text-[12px] font-bold tracking-[0.06em] uppercase whitespace-nowrap">
            Dither
          </span>
        </div>

        <button
          type="button"
          onClick={onImportClick}
          className="ds-press hidden sm:inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Upload className="h-3 w-3" />
          Open
        </button>
        <button
          type="button"
          onClick={onSaveProject}
          title="Save Project (Ctrl+S)"
          className="ds-press hidden sm:inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <Save className="h-3 w-3" />
          Save
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('projects')}
          title="Saved Projects"
          className="ds-press hidden md:inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium hover:bg-[var(--bg-hover)] cursor-pointer"
          style={{ color: 'var(--text-secondary)' }}
        >
          <FolderOpen className="h-3 w-3" />
          Projects
        </button>
      </div>

      {/* Center: Project Name */}
      <div className="hidden md:flex items-center gap-2 min-w-0">
        <input
          type="text"
          value={projectName}
          onChange={(e) => setProjectName(e.target.value)}
          aria-label="Project name"
          className="w-44 bg-transparent px-2 py-0.5 text-center text-[11.5px] font-medium outline-none transition-colors hover:bg-[var(--bg-hover)] focus:bg-[var(--bg-surface)]"
          style={{ color: 'var(--text-primary)' }}
        />
        {savedStatus !== 'saved' && (
          <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
            {savedStatus === 'saving' ? 'saving' : 'unsaved'}
          </span>
        )}
      </div>

      {/* Right: Instrument Controls + Export */}
      <div className="flex items-center gap-0.5 shrink-0">
        <button type="button" onClick={undo} disabled={!canUndo} title="Undo (Ctrl+Z)" className={iconBtn} style={{ color: 'var(--text-secondary)' }}>
          <Undo2 className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={redo} disabled={!canRedo} title="Redo (Ctrl+Shift+Z)" className={iconBtn} style={{ color: 'var(--text-secondary)' }}>
          <Redo2 className="h-3.5 w-3.5" />
        </button>

        <div className="mx-1.5 h-3.5 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />

        <button
          type="button"
          onClick={() => setLeftOpen(!leftOpen)}
          title="Toggle Left Panel"
          className={iconBtn}
          style={{ color: leftOpen ? 'var(--text-primary)' : 'var(--text-muted)' }}
        >
          <PanelLeft className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setRightOpen(!rightOpen)}
          title="Toggle Inspector"
          className={iconBtn}
          style={{ color: rightOpen ? 'var(--text-primary)' : 'var(--text-muted)' }}
        >
          <PanelRight className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setTheme(theme === 'light' ? 'graphite' : 'light')}
          title={theme === 'light' ? 'Switch to Obsidian Dark' : 'Switch to Paper Light'}
          className={iconBtn}
          style={{ color: 'var(--text-secondary)' }}
        >
          <Contrast className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('help')}
          title="Guide & Shortcuts"
          className={iconBtn}
          style={{ color: 'var(--text-secondary)' }}
        >
          <HelpCircle className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => setActiveModal('export')}
          className="ds-press ml-2 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] whitespace-nowrap shrink-0 cursor-pointer hover:opacity-85"
          style={{ backgroundColor: 'var(--bg-active)', color: 'var(--bg-active-text)' }}
        >
          Export
        </button>
      </div>
    </header>
  );
}
