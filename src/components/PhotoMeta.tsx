import type { PhotoRecord } from '../types'
import {
  formatSharpnessStatus,
  getPhotoFormatLabel,
  hasCurrentSharpnessAnalysis,
} from '../lib/photoHelpers'

interface PhotoMetaProps {
  photo: PhotoRecord
  className?: string
  positionLabel?: string
  compareLabel?: string
}

function classNames(...values: Array<string | undefined>) {
  return values.filter(Boolean).join(' ')
}

function SharpnessLine({ photo }: { photo: PhotoRecord }) {
  if (!hasCurrentSharpnessAnalysis(photo)) {
    return (
      <>
        Old blur {photo.blurScore || 'n/a'} | reimport to refresh sharpness
        {photo.analyzedTileCount ? ` | ${photo.analyzedTileCount} old tiles` : ''}
        {photo.isBlurry ? ' | likely blurry' : ''}
      </>
    )
  }

  return (
    <>
      Sharpness {photo.blurScore || 'n/a'}
      {photo.sharpnessStatus ? ` | ${formatSharpnessStatus(photo.sharpnessStatus)}` : ''}
      {photo.globalSharpnessScore ? ` | global ${photo.globalSharpnessScore}` : ''}
      {photo.centerSharpnessScore ? ` | center ${photo.centerSharpnessScore}` : ''}
      {photo.tileSharpnessScore ? ` | tiles ${photo.tileSharpnessScore}` : ''}
      {photo.laplacianScore ? ` | L ${photo.laplacianScore}` : ''}
      {photo.tenengradScore ? ` | T ${photo.tenengradScore}` : ''}
      {photo.brennerScore ? ` | B ${photo.brennerScore}` : ''}
      {photo.analyzedTileCount ? ` | ${photo.analyzedTileCount} useful tiles` : ''}
      {photo.isBlurry ? ' | likely blurry' : ''}
    </>
  )
}

function FaceLine({ photo }: { photo: PhotoRecord }) {
  if (photo.faceDetectionStatus === 'pending') {
    return <> | scanning faces</>
  }

  if (photo.faceDetectionStatus === 'failed') {
    return <> | face scan failed</>
  }

  if (photo.faceCount !== undefined) {
    return (
      <>
        {' '}
        | faces {photo.faceCount}
        {photo.faceSharpnessScore !== undefined ? ` | face sharpness ${photo.faceSharpnessScore}` : ''}
        {photo.averageFaceSharpnessScore !== undefined
          ? ` | avg face ${photo.averageFaceSharpnessScore}`
          : ''}
        {photo.sharpestFaceScore !== undefined ? ` | best face ${photo.sharpestFaceScore}` : ''}
        {photo.hasSoftFace ? ' | soft face' : ''}
      </>
    )
  }

  return null
}

export default function PhotoMeta({
  photo,
  className,
  positionLabel,
  compareLabel,
}: PhotoMetaProps) {
  return (
    <div className={classNames('photo-meta', className)}>
      <div className="photo-title">
        <h2>{photo.fileName}</h2>
        {photo.hasFace ? <span className="face-badge">Face detected</span> : null}
        {photo.hasSoftFace ? <span className="soft-face-badge">Soft face</span> : null}
      </div>
      <p>
        {getPhotoFormatLabel(photo)}
        {photo.camera ? ` | ${photo.camera}` : ''}
        {photo.takenAt ? ` | ${photo.takenAt}` : ''}
      </p>
      <p>
        <SharpnessLine photo={photo} />
        {photo.similarGroupId
          ? ` | similar group ${photo.similarGroupId} (${photo.similarGroupSize})`
          : ''}
        <FaceLine photo={photo} />
      </p>
      {positionLabel || compareLabel ? (
        <p>
          {positionLabel}
          {compareLabel ? ` | ${compareLabel}` : ''}
        </p>
      ) : null}
    </div>
  )
}
