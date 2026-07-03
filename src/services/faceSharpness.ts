import type { FaceBox } from '../types'

export const faceSharpnessVersion = 'face-sharpness-v1'

const previewSize = 192
const tileGridSize = 8
const minTileContrast = 10
const topTileRatio = 0.18
const minTopTileCount = 4
const softFaceThreshold = 70
const maxNormalizedScore = 200

const normalizationPivots = {
  laplacian: 600,
  tenengrad: 12000,
  brenner: 1800,
}

interface SharpnessResult {
  finalSharpnessScore: number
  laplacianScore: number
  tenengradScore: number
  brennerScore: number
  globalSharpnessScore: number
  centerSharpnessScore: number
  tileSharpnessScore: number
  analyzedTileCount: number
}

interface Stats {
  count: number
  mean: number
  m2: number
}

function average(values: number[]) {
  if (values.length === 0) {
    return 0
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

function rounded(value: number) {
  if (!Number.isFinite(value)) {
    return 0
  }

  return Math.round(value)
}

function createStats(): Stats {
  return {
    count: 0,
    mean: 0,
    m2: 0,
  }
}

function addSample(stats: Stats, value: number) {
  stats.count += 1
  const delta = value - stats.mean
  stats.mean += delta / stats.count
  stats.m2 += delta * (value - stats.mean)
}

function variance(stats: Stats) {
  if (stats.count === 0) {
    return 0
  }

  return stats.m2 / stats.count
}

function standardDeviation(stats: Stats) {
  return Math.sqrt(variance(stats))
}

function calculateRegionBounds(
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
  padding = 0,
) {
  return {
    startX: Math.max(padding, Math.floor(region.x)),
    startY: Math.max(padding, Math.floor(region.y)),
    endX: Math.min(width - padding, Math.ceil(region.x + region.width)),
    endY: Math.min(height - padding, Math.ceil(region.y + region.height)),
  }
}

function calculateRegionContrast(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region)
  const stats = createStats()

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      addSample(stats, data[y * width + x])
    }
  }

  return standardDeviation(stats)
}

function calculateLaplacianVariance(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region, 1)
  const stats = createStats()

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const index = y * width + x
      const laplacian =
        data[index] * 4 -
        data[index - width] -
        data[index + width] -
        data[index - 1] -
        data[index + 1]

      addSample(stats, laplacian)
    }
  }

  return variance(stats)
}

function calculateTenengradScore(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region, 1)
  let sum = 0
  let count = 0

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const topIndex = (y - 1) * width + x
      const middleIndex = y * width + x
      const bottomIndex = (y + 1) * width + x
      const topLeft = data[topIndex - 1]
      const top = data[topIndex]
      const topRight = data[topIndex + 1]
      const left = data[middleIndex - 1]
      const right = data[middleIndex + 1]
      const bottomLeft = data[bottomIndex - 1]
      const bottom = data[bottomIndex]
      const bottomRight = data[bottomIndex + 1]
      const gx = -topLeft + topRight - 2 * left + 2 * right - bottomLeft + bottomRight
      const gy = -topLeft - 2 * top - topRight + bottomLeft + 2 * bottom + bottomRight

      sum += gx * gx + gy * gy
      count += 1
    }
  }

  return count > 0 ? sum / count : 0
}

function calculateBrennerScore(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region)
  let sum = 0
  let count = 0

  for (let y = startY; y < endY - 2; y += 1) {
    for (let x = startX; x < endX - 2; x += 1) {
      const index = y * width + x
      const horizontal = data[index + 2] - data[index]
      const vertical = data[index + width * 2] - data[index]

      sum += horizontal * horizontal + vertical * vertical
      count += 1
    }
  }

  return count > 0 ? sum / count : 0
}

function normalizeMetric(rawScore: number, pivot: number) {
  if (!Number.isFinite(rawScore) || rawScore <= 0) {
    return 0
  }

  return clamp((Math.log1p(rawScore) / Math.log1p(pivot)) * 100, 0, maxNormalizedScore)
}

function calculateRegionSharpness(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  region: { x: number; y: number; width: number; height: number },
) {
  const contrast = calculateRegionContrast(data, width, height, region)
  const laplacianScore = normalizeMetric(
    calculateLaplacianVariance(data, width, height, region),
    normalizationPivots.laplacian,
  )
  const tenengradScore = normalizeMetric(
    calculateTenengradScore(data, width, height, region),
    normalizationPivots.tenengrad,
  )
  const brennerScore = normalizeMetric(
    calculateBrennerScore(data, width, height, region),
    normalizationPivots.brenner,
  )

  return {
    contrast,
    laplacianScore,
    tenengradScore,
    brennerScore,
    combinedScore: average([laplacianScore, tenengradScore, brennerScore]),
  }
}

function calculateSharpnessFromGrayscale(data: Uint8ClampedArray): SharpnessResult {
  const fullRegion = {
    x: 0,
    y: 0,
    width: previewSize,
    height: previewSize,
  }
  const centerRegion = {
    x: previewSize * 0.25,
    y: previewSize * 0.25,
    width: previewSize * 0.5,
    height: previewSize * 0.5,
  }
  const globalSharpness = calculateRegionSharpness(data, previewSize, previewSize, fullRegion)
  const centerSharpness = calculateRegionSharpness(data, previewSize, previewSize, centerRegion)
  const usefulTiles = []

  for (let row = 0; row < tileGridSize; row += 1) {
    for (let column = 0; column < tileGridSize; column += 1) {
      const tileRegion = {
        x: (previewSize / tileGridSize) * column,
        y: (previewSize / tileGridSize) * row,
        width: previewSize / tileGridSize,
        height: previewSize / tileGridSize,
      }
      const tileSharpness = calculateRegionSharpness(data, previewSize, previewSize, tileRegion)

      if (tileSharpness.contrast < minTileContrast) {
        continue
      }

      usefulTiles.push(tileSharpness)
    }
  }

  const sortedTiles = [...usefulTiles].sort((a, b) => b.combinedScore - a.combinedScore)
  const topTileCount = Math.min(
    sortedTiles.length,
    Math.max(minTopTileCount, Math.ceil(sortedTiles.length * topTileRatio)),
  )
  const topTiles = sortedTiles.slice(0, topTileCount)
  const tileSharpnessScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.combinedScore))
      : globalSharpness.combinedScore
  const laplacianScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.laplacianScore))
      : globalSharpness.laplacianScore
  const tenengradScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.tenengradScore))
      : globalSharpness.tenengradScore
  const brennerScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.brennerScore))
      : globalSharpness.brennerScore
  const finalSharpnessScore =
    centerSharpness.combinedScore * 0.4 +
    tileSharpnessScore * 0.45 +
    globalSharpness.combinedScore * 0.15

  return {
    finalSharpnessScore: rounded(finalSharpnessScore),
    laplacianScore: rounded(laplacianScore),
    tenengradScore: rounded(tenengradScore),
    brennerScore: rounded(brennerScore),
    globalSharpnessScore: rounded(globalSharpness.combinedScore),
    centerSharpnessScore: rounded(centerSharpness.combinedScore),
    tileSharpnessScore: rounded(tileSharpnessScore),
    analyzedTileCount: usefulTiles.length,
  }
}

function createFaceCropCanvas(image: HTMLImageElement, face: FaceBox) {
  const imageWidth = image.naturalWidth || image.width
  const imageHeight = image.naturalHeight || image.height
  const padX = face.width * 0.08
  const padY = face.height * 0.08
  const x = clamp(face.x - padX, 0, imageWidth)
  const y = clamp(face.y - padY, 0, imageHeight)
  const right = clamp(face.x + face.width + padX, 0, imageWidth)
  const bottom = clamp(face.y + face.height + padY, 0, imageHeight)
  const cropWidth = Math.max(1, right - x)
  const cropHeight = Math.max(1, bottom - y)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) {
    throw new Error('Could not create a 2D canvas context for face sharpness.')
  }

  canvas.width = previewSize
  canvas.height = previewSize
  context.drawImage(image, x, y, cropWidth, cropHeight, 0, 0, previewSize, previewSize)

  return canvas
}

function getGrayscaleData(canvas: HTMLCanvasElement) {
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) {
    throw new Error('Could not read face crop canvas for sharpness.')
  }

  const imageData = context.getImageData(0, 0, canvas.width, canvas.height)
  const grayscale = new Uint8ClampedArray(canvas.width * canvas.height)

  for (let index = 0; index < grayscale.length; index += 1) {
    const pixelIndex = index * 4
    const red = imageData.data[pixelIndex]
    const green = imageData.data[pixelIndex + 1]
    const blue = imageData.data[pixelIndex + 2]

    grayscale[index] = Math.round(red * 0.299 + green * 0.587 + blue * 0.114)
  }

  return grayscale
}

export function scoreFaceSharpness(
  image: HTMLImageElement,
  faces: FaceBox[],
  globalSharpnessScore: number,
) {
  const scoredFaces = faces.map((face) => {
    const sharpness = calculateSharpnessFromGrayscale(getGrayscaleData(createFaceCropCanvas(image, face)))

    return {
      ...face,
      sharpnessScore: sharpness.finalSharpnessScore,
    }
  })
  const faceScores = scoredFaces.map((face) => face.sharpnessScore)
  const averageFaceSharpnessScore = rounded(average(faceScores))
  const sharpestFaceScore = rounded(Math.max(...faceScores))
  const faceOnlyScore = averageFaceSharpnessScore * 0.7 + sharpestFaceScore * 0.3
  const faceSharpnessScore = rounded(faceOnlyScore * 0.75 + globalSharpnessScore * 0.25)

  return {
    faces: scoredFaces,
    faceSharpnessScore,
    averageFaceSharpnessScore,
    sharpestFaceScore,
    hasSoftFace: faceScores.some((score) => score < softFaceThreshold),
  }
}
