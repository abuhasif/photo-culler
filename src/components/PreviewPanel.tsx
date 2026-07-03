import type { WheelEvent } from 'react'
import type { PhotoRecord } from '../types'
import InspectorBar from './InspectorBar'
import PreviewFigure from './PreviewFigure'

interface PreviewPanelProps {
  selectedPhoto: PhotoRecord | null
  comparePhoto?: PhotoRecord | null
  selectedIndex: number
  compareIndex: number
  visiblePhotoCount: number
  zoomLevels: number[]
  emptyMessage: string
  getPreviewZoom: (photoId: string) => number
  onPreviewWheel: (event: WheelEvent<HTMLDivElement>, photoId: string) => void
  onZoomChange: (photoId: string, direction: -1 | 1) => void
  onZoomReset: (photoId: string) => void
  onSelectedImageLoad: (photoId: string, image: HTMLImageElement) => void
  onRejectPhoto: () => void
  onStarPhoto: () => void
  onLikePhoto: () => void
  onResetPhoto: () => void
  onSetRating: (rating: number) => void
}

export default function PreviewPanel({
  selectedPhoto,
  comparePhoto,
  selectedIndex,
  compareIndex,
  visiblePhotoCount,
  zoomLevels,
  emptyMessage,
  getPreviewZoom,
  onPreviewWheel,
  onZoomChange,
  onZoomReset,
  onSelectedImageLoad,
  onRejectPhoto,
  onStarPhoto,
  onLikePhoto,
  onResetPhoto,
  onSetRating,
}: PreviewPanelProps) {
  if (!selectedPhoto) {
    return (
      <section className="preview-panel">
        <div className="empty-state">
          <h2>No photo selected</h2>
          <p>{emptyMessage}</p>
        </div>
      </section>
    )
  }

  return (
    <section className="preview-panel">
      <div className={comparePhoto ? 'preview-frame compare' : 'preview-frame'}>
        <PreviewFigure
          photo={selectedPhoto}
          showCaption={Boolean(comparePhoto)}
          zoom={getPreviewZoom(selectedPhoto.id)}
          zoomLevels={zoomLevels}
          onWheel={onPreviewWheel}
          onZoomChange={onZoomChange}
          onZoomReset={onZoomReset}
          onImageLoad={onSelectedImageLoad}
        />
        {comparePhoto ? (
          <PreviewFigure
            photo={comparePhoto}
            showCaption
            zoom={getPreviewZoom(comparePhoto.id)}
            zoomLevels={zoomLevels}
            onWheel={onPreviewWheel}
            onZoomChange={onZoomChange}
            onZoomReset={onZoomReset}
          />
        ) : null}
      </div>

      <InspectorBar
        selectedPhoto={selectedPhoto}
        comparePhoto={comparePhoto}
        selectedIndex={selectedIndex}
        compareIndex={compareIndex}
        visiblePhotoCount={visiblePhotoCount}
        onRejectPhoto={onRejectPhoto}
        onStarPhoto={onStarPhoto}
        onLikePhoto={onLikePhoto}
        onResetPhoto={onResetPhoto}
        onSetRating={onSetRating}
      />
    </section>
  )
}
