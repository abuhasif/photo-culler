import type { PhotoRecord } from '../types'

interface ThumbGridProps {
  photos: PhotoRecord[]
  activePhotoId?: string | null
  onSelectPhoto: (photoId: string) => void
}

export default function ThumbGrid({
  photos,
  activePhotoId,
  onSelectPhoto,
}: ThumbGridProps) {
  return (
    <div className="thumb-grid">
      {photos.map((photo) => (
        <button
          key={photo.id}
          type="button"
          className={`thumb ${activePhotoId === photo.id ? 'selected' : ''}`}
          onClick={() => onSelectPhoto(photo.id)}
          title={photo.fileName}
        >
          <img src={photo.thumbnailUrl} alt="" loading="lazy" />
          <span className={`status-dot ${photo.status}`} />
          <span className="thumb-rating">
            {photo.rating > 0 ? '*'.repeat(photo.rating) : ''}
          </span>
          <span className="thumb-badges">
            {photo.isBlurry ? <span>Blur</span> : null}
            {photo.similarGroupId ? <span>{photo.similarGroupId}</span> : null}
            {photo.isRaw ? <span>RAW</span> : null}
          </span>
        </button>
      ))}
    </div>
  )
}
