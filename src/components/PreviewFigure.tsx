import { useState, type SyntheticEvent, type WheelEvent } from 'react'
import { RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import type { PhotoRecord } from '../types'

interface PreviewFigureProps {
  photo: PhotoRecord
  showCaption: boolean
  zoom: number
  zoomLevels: number[]
  onWheel: (event: WheelEvent<HTMLDivElement>, photoId: string) => void
  onZoomChange: (photoId: string, direction: -1 | 1) => void
  onZoomReset: (photoId: string) => void
  onImageLoad?: (photoId: string, image: HTMLImageElement) => void
}

export default function PreviewFigure({
  photo,
  showCaption,
  zoom,
  zoomLevels,
  onWheel,
  onZoomChange,
  onZoomReset,
  onImageLoad,
}: PreviewFigureProps) {
  const zoomIndex = zoomLevels.indexOf(zoom)
  const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null)

  const handleImageLoad = (event: SyntheticEvent<HTMLImageElement>) => {
    const image = event.currentTarget
    setImageSize({ width: image.naturalWidth, height: image.naturalHeight })
    onImageLoad?.(photo.id, image)
  }

  const visibleFaces = photo.faces?.filter((face) => face.width > 0 && face.height > 0) ?? []

  return (
    <figure className="preview-figure">
      <div className="zoom-stage" onWheel={(event) => onWheel(event, photo.id)}>
        <div
          className="zoom-canvas"
          style={{
            width: `${zoom * 100}%`,
            height: `${zoom * 100}%`,
          }}
        >
          <div className="preview-image-layer">
            <img
              src={photo.originalUrl}
              alt={photo.fileName}
              crossOrigin="anonymous"
              onLoad={handleImageLoad}
            />
            {imageSize && visibleFaces.length > 0 ? (
              <svg
                className="face-overlay"
                viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
              >
                {visibleFaces.map((face, index) => (
                  <rect
                    key={`${face.x}-${face.y}-${index}`}
                    className={
                      face.sharpnessScore !== undefined && face.sharpnessScore < 70
                        ? 'soft'
                        : undefined
                    }
                    x={face.x}
                    y={face.y}
                    width={face.width}
                    height={face.height}
                    rx={Math.max(4, Math.min(face.width, face.height) * 0.08)}
                    vectorEffect="non-scaling-stroke"
                  />
                ))}
              </svg>
            ) : null}
          </div>
        </div>
      </div>
      <div className="zoom-controls" aria-label={`Zoom controls for ${photo.fileName}`}>
        <button
          type="button"
          onClick={() => onZoomChange(photo.id, -1)}
          disabled={zoomIndex <= 0}
          title="Zoom out"
          aria-label={`Zoom out ${photo.fileName}`}
        >
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          onClick={() => onZoomReset(photo.id)}
          disabled={zoom === zoomLevels[0]}
          title="Reset zoom"
          aria-label={`Reset zoom for ${photo.fileName}`}
        >
          <RotateCcw size={14} />
        </button>
        <span>{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          onClick={() => onZoomChange(photo.id, 1)}
          disabled={zoomIndex >= zoomLevels.length - 1}
          title="Zoom in"
          aria-label={`Zoom in ${photo.fileName}`}
        >
          <ZoomIn size={15} />
        </button>
      </div>
      {showCaption ? <figcaption>{photo.fileName}</figcaption> : null}
    </figure>
  )
}
