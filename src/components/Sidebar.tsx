import {
  AlertTriangle,
  Check,
  Grid3X3,
  Image,
  Layers,
  X,
  type LucideIcon,
} from 'lucide-react'
import type { FilterMode, FileTypeFilterMode } from '../lib/uiTypes'
import type { PhotoRecord } from '../types'
import ThumbGrid from './ThumbGrid'

interface SidebarProps {
  photos: PhotoRecord[]
  activePhotoId?: string | null
  filter: FilterMode
  fileTypeFilter: FileTypeFilterMode
  onFilterChange: (filter: FilterMode) => void
  onFileTypeFilterChange: (filter: FileTypeFilterMode) => void
  onSelectPhoto: (photoId: string) => void
}

const filters: Array<{ icon: LucideIcon; label: string; value: FilterMode }> = [
  { icon: Grid3X3, label: 'All', value: 'all' },
  { icon: Check, label: 'Picked', value: 'picked' },
  { icon: X, label: 'Rejected', value: 'rejected' },
  { icon: Image, label: 'Unrated', value: 'unrated' },
  { icon: AlertTriangle, label: 'Blurry', value: 'blurry' },
  { icon: Layers, label: 'Similar', value: 'similar' },
]

const fileTypeFilters: Array<{ label: string; value: FileTypeFilterMode }> = [
  { label: 'Both', value: 'both' },
  { label: 'JPEG', value: 'jpeg' },
  { label: 'RAW', value: 'raw' },
]

export default function Sidebar({
  photos,
  activePhotoId,
  filter,
  fileTypeFilter,
  onFilterChange,
  onFileTypeFilterChange,
  onSelectPhoto,
}: SidebarProps) {
  return (
    <aside className="sidebar">
      <div className="filter-tabs" aria-label="Photo filters">
        {filters.map((item) => {
          const Icon = item.icon

          return (
            <button
              key={item.value}
              type="button"
              className={filter === item.value ? 'active' : ''}
              onClick={() => onFilterChange(item.value)}
              title={item.label}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      <div className="file-type-tabs" aria-label="File type filters">
        {fileTypeFilters.map((item) => (
          <button
            key={item.value}
            type="button"
            className={fileTypeFilter === item.value ? 'active' : ''}
            onClick={() => onFileTypeFilterChange(item.value)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <ThumbGrid
        photos={photos}
        activePhotoId={activePhotoId}
        onSelectPhoto={onSelectPhoto}
      />
    </aside>
  )
}
