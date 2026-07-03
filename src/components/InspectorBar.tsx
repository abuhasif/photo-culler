import { Check, RotateCcw, Star, X } from 'lucide-react'
import type { PhotoRecord } from '../types'
import PhotoMeta from './PhotoMeta'

interface InspectorBarProps {
  selectedPhoto: PhotoRecord
  comparePhoto?: PhotoRecord | null
  selectedIndex: number
  compareIndex: number
  visiblePhotoCount: number
  onRejectPhoto: () => void
  onStarPhoto: () => void
  onLikePhoto: () => void
  onResetPhoto: () => void
  onSetRating: (rating: number) => void
}

export default function InspectorBar({
  selectedPhoto,
  comparePhoto,
  selectedIndex,
  compareIndex,
  visiblePhotoCount,
  onRejectPhoto,
  onStarPhoto,
  onLikePhoto,
  onResetPhoto,
  onSetRating,
}: InspectorBarProps) {
  return (
    <div className="inspector">
      <PhotoMeta
        photo={selectedPhoto}
        positionLabel={`${selectedIndex + 1} of ${visiblePhotoCount} shown`}
        compareLabel={comparePhoto ? `comparing with ${comparePhoto.fileName}` : undefined}
      />

      <div className="controls">
        <div className="decision-buttons" aria-label="Cull actions">
          <button
            type="button"
            className={
              selectedPhoto.status === 'rejected'
                ? 'swipe-action reject active'
                : 'swipe-action reject'
            }
            onClick={onRejectPhoto}
            aria-label="Reject photo"
          >
            <X size={50} strokeWidth={2.8} />
          </button>
          <button
            type="button"
            className={
              selectedPhoto.status === 'picked' && selectedPhoto.rating === 5
                ? 'swipe-action star active'
                : 'swipe-action star'
            }
            onClick={onStarPhoto}
            aria-label="Star photo with 5 stars"
          >
            <Star size={45} fill="currentColor" strokeWidth={0} />
          </button>
          <button
            type="button"
            className={
              selectedPhoto.status === 'picked' && selectedPhoto.rating === 3
                ? 'swipe-action like active'
                : 'swipe-action like'
            }
            onClick={onLikePhoto}
            aria-label="Tick photo with 3 stars"
          >
            <Check size={45} strokeWidth={2.8} />
          </button>
          <button
            type="button"
            className={
              selectedPhoto.status === 'unrated' && selectedPhoto.rating === 0
                ? 'reset-action active'
                : 'reset-action'
            }
            onClick={onResetPhoto}
          >
            <RotateCcw size={15} />
            Reset
          </button>
        </div>

        <div className="rating-buttons" aria-label="Star rating">
          {[1, 2, 3, 4, 5].map((rating) => (
            <button
              key={rating}
              type="button"
              className={selectedPhoto.rating >= rating ? 'filled' : ''}
              onClick={() => onSetRating(rating)}
              aria-label={`${rating} star`}
            >
              <Star
                size={16}
                fill={selectedPhoto.rating >= rating ? 'currentColor' : 'none'}
              />
            </button>
          ))}
        </div>
      </div>

      {comparePhoto ? (
        <PhotoMeta
          photo={comparePhoto}
          className="compare-meta"
          positionLabel={`${compareIndex + 1} of ${visiblePhotoCount} shown`}
        />
      ) : null}
    </div>
  )
}
