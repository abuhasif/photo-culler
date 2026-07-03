import type { PhotoRecord } from '../types'

export const sharpnessAnalysisVersion = 'sharpness-v2'
export const previewZoomLevels = [1, 1.5, 2, 3, 4, 5]

export function getNextPreviewZoom(currentZoom: number, direction: -1 | 1) {
  const currentIndex = Math.max(previewZoomLevels.indexOf(currentZoom), 0)
  const nextIndex = Math.min(
    Math.max(currentIndex + direction, 0),
    previewZoomLevels.length - 1,
  )

  return previewZoomLevels[nextIndex]
}

export function hasCurrentSharpnessAnalysis(photo: PhotoRecord) {
  return photo.analysisVersion === sharpnessAnalysisVersion
}

export function formatSharpnessStatus(status?: PhotoRecord['sharpnessStatus']) {
  if (status === 'possibly_soft') {
    return 'possibly soft'
  }

  if (status === 'check_sharpness') {
    return 'check sharpness'
  }

  return 'sharp'
}

export function isJpegPhoto(photo: PhotoRecord) {
  return photo.extension === '.jpg' || photo.extension === '.jpeg'
}

export function getPhotoFormatLabel(photo: PhotoRecord) {
  return photo.isRaw ? 'RAW preview' : photo.extension.slice(1).toUpperCase()
}
