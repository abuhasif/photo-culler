import {
  AlertTriangle,
  ArrowUpDown,
  Check,
  Columns2,
  Download,
  FolderOpen,
  Grid3X3,
  Image,
  Layers,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react'
import type { SortMode } from '../lib/uiTypes'

interface StatsBarProps {
  totalCount: number
  pickedCount: number
  rejectedCount: number
  unratedCount: number
  blurryCount: number
  similarGroupCount: number
  sortMode: SortMode
  compareMode: boolean
  canCompare: boolean
  canSave: boolean
  canExportPicked: boolean
  canMoveRejected: boolean
  isImporting: boolean
  isExporting: boolean
  isMovingRejects: boolean
  onSortModeChange: (sortMode: SortMode) => void
  onSaveProject: () => void
  onLoadProject: () => void
  onToggleCompareMode: () => void
  onImportFolder: () => void
  onExportPicked: () => void
  onMoveRejected: () => void
}

export default function StatsBar({
  totalCount,
  pickedCount,
  rejectedCount,
  unratedCount,
  blurryCount,
  similarGroupCount,
  sortMode,
  compareMode,
  canCompare,
  canSave,
  canExportPicked,
  canMoveRejected,
  isImporting,
  isExporting,
  isMovingRejects,
  onSortModeChange,
  onSaveProject,
  onLoadProject,
  onToggleCompareMode,
  onImportFolder,
  onExportPicked,
  onMoveRejected,
}: StatsBarProps) {
  return (
    <section className="stats-row" aria-label="Cull summary">
      <div className="stats-group">
        <span><Image size={14} />{totalCount} total</span>
        <span><Check size={14} />{pickedCount} picked</span>
        <span><X size={14} />{rejectedCount} rejected</span>
        <span><Grid3X3 size={14} />{unratedCount} unrated</span>
        <span><AlertTriangle size={14} />{blurryCount} blurry</span>
        <span><Layers size={14} />{similarGroupCount} groups</span>
      </div>

      <div className="topbar-actions">
        <label className="sort-control">
          <ArrowUpDown size={15} />
          <select
            value={sortMode}
            onChange={(event) => onSortModeChange(event.target.value as SortMode)}
          >
            <option value="import">Import order</option>
            <option value="rating-desc">Rating high to low</option>
            <option value="rating-asc">Rating low to high</option>
            <option value="status">Status</option>
            <option value="blur">Sharpest first</option>
            <option value="similar">Similar groups</option>
            <option value="name">Name</option>
          </select>
        </label>
        <button type="button" className="toolbar-button" onClick={onSaveProject} disabled={!canSave}>
          <Save size={16} />
          Save
        </button>
        <button type="button" className="toolbar-button" onClick={onLoadProject}>
          <Upload size={16} />
          Load
        </button>
        <button
          type="button"
          className={compareMode ? 'toolbar-button active' : 'toolbar-button'}
          onClick={onToggleCompareMode}
          disabled={!canCompare}
        >
          <Columns2 size={16} />
          Compare
        </button>
        <button type="button" className="toolbar-button" onClick={onImportFolder} disabled={isImporting}>
          <FolderOpen size={16} />
          {isImporting ? 'Importing...' : 'Import Folder'}
        </button>
        <button
          type="button"
          className="primary toolbar-button"
          onClick={onExportPicked}
          disabled={isExporting || !canExportPicked}
        >
          <Download size={16} />
          {isExporting ? 'Exporting...' : 'Export Picked'}
        </button>
        <button
          type="button"
          className="danger toolbar-button"
          onClick={onMoveRejected}
          disabled={isMovingRejects || !canMoveRejected}
        >
          <Trash2 size={16} />
          {isMovingRejects ? 'Moving...' : 'Move Rejects'}
        </button>
      </div>
    </section>
  )
}
