import {
  FaceDetector,
  FaceLandmarker,
  FilesetResolver,
  type NormalizedLandmark,
} from '@mediapipe/tasks-vision'
import type { FaceBox } from '../types'

export const faceDetectionVersion = 'mediapipe-face-v5'

const wasmBaseUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/wasm'
const faceDetectorModelUrl =
  'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/latest/blaze_face_short_range.tflite'
const faceLandmarkerModelUrl =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task'
const targetFaceCount = 4

type DetectSource = HTMLImageElement | HTMLCanvasElement

interface CropRegion {
  x: number
  y: number
  width: number
  height: number
}

interface CropCanvas {
  canvas: HTMLCanvasElement
  crop: CropRegion
  scaleX: number
  scaleY: number
}

let visionFilesetPromise: ReturnType<typeof FilesetResolver.forVisionTasks> | null = null
let faceDetectorPromise: Promise<FaceDetector> | null = null
let faceLandmarkerPromise: Promise<FaceLandmarker> | null = null

function getVisionFileset() {
  if (!visionFilesetPromise) {
    visionFilesetPromise = FilesetResolver.forVisionTasks(wasmBaseUrl)
  }

  return visionFilesetPromise
}

async function getFaceDetector() {
  if (!faceDetectorPromise) {
    faceDetectorPromise = getVisionFileset().then((visionFileset) =>
      FaceDetector.createFromOptions(visionFileset, {
        baseOptions: {
          modelAssetPath: faceDetectorModelUrl,
        },
        minDetectionConfidence: 0.12,
        minSuppressionThreshold: 0.22,
        runningMode: 'IMAGE',
      }),
    )
  }

  return faceDetectorPromise
}

async function getFaceLandmarker() {
  if (!faceLandmarkerPromise) {
    faceLandmarkerPromise = getVisionFileset().then((visionFileset) =>
      FaceLandmarker.createFromOptions(visionFileset, {
        baseOptions: {
          modelAssetPath: faceLandmarkerModelUrl,
        },
        numFaces: 12,
        minFaceDetectionConfidence: 0.12,
        minFacePresenceConfidence: 0.12,
        minTrackingConfidence: 0.12,
        outputFaceBlendshapes: false,
        outputFacialTransformationMatrixes: false,
        runningMode: 'IMAGE',
      }),
    )
  }

  return faceLandmarkerPromise
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function getSourceSize(source: DetectSource) {
  if (source instanceof HTMLImageElement) {
    return {
      width: source.naturalWidth || source.width,
      height: source.naturalHeight || source.height,
    }
  }

  return {
    width: source.width,
    height: source.height,
  }
}

function overlapRatio(a: FaceBox, b: FaceBox) {
  const left = Math.max(a.x, b.x)
  const top = Math.max(a.y, b.y)
  const right = Math.min(a.x + a.width, b.x + b.width)
  const bottom = Math.min(a.y + a.height, b.y + b.height)
  const width = Math.max(0, right - left)
  const height = Math.max(0, bottom - top)
  const intersection = width * height
  const smallerArea = Math.min(a.width * a.height, b.width * b.height)

  return smallerArea > 0 ? intersection / smallerArea : 0
}

function mergeFaceBoxes(boxes: FaceBox[]) {
  return boxes.reduce<FaceBox[]>((mergedBoxes, box) => {
    const duplicateIndex = mergedBoxes.findIndex((existingBox) => overlapRatio(existingBox, box) > 0.42)

    if (duplicateIndex === -1) {
      return [...mergedBoxes, box]
    }

    if (box.score > mergedBoxes[duplicateIndex].score) {
      return mergedBoxes.map((existingBox, index) => (index === duplicateIndex ? box : existingBox))
    }

    return mergedBoxes
  }, [])
}

function boxFromLandmarks(
  landmarks: NormalizedLandmark[],
  imageWidth: number,
  imageHeight: number,
): FaceBox | null {
  if (landmarks.length === 0) {
    return null
  }

  const xs = landmarks.map((landmark) => landmark.x)
  const ys = landmarks.map((landmark) => landmark.y)
  const minX = clamp(Math.min(...xs), 0, 1)
  const minY = clamp(Math.min(...ys), 0, 1)
  const maxX = clamp(Math.max(...xs), 0, 1)
  const maxY = clamp(Math.max(...ys), 0, 1)
  const width = (maxX - minX) * imageWidth
  const height = (maxY - minY) * imageHeight

  if (width < 16 || height < 16) {
    return null
  }

  const padX = width * 0.18
  const padY = height * 0.24
  const x = clamp(minX * imageWidth - padX, 0, imageWidth)
  const y = clamp(minY * imageHeight - padY, 0, imageHeight)
  const paddedRight = clamp(maxX * imageWidth + padX, 0, imageWidth)
  const paddedBottom = clamp(maxY * imageHeight + padY, 0, imageHeight)

  return {
    x,
    y,
    width: paddedRight - x,
    height: paddedBottom - y,
    score: 0.5,
  }
}

function getCropRegions(imageWidth: number, imageHeight: number): CropRegion[] {
  const lowerY = imageHeight * 0.32
  const lowerHeight = imageHeight * 0.42
  const cropWidth = imageWidth * 0.56
  const cropHeight = imageHeight * 0.46

  return [
    { x: 0, y: lowerY, width: imageWidth, height: lowerHeight },
    { x: imageWidth * 0.04, y: imageHeight * 0.28, width: imageWidth * 0.92, height: imageHeight * 0.48 },
    { x: 0, y: imageHeight * 0.34, width: cropWidth, height: cropHeight },
    { x: imageWidth * 0.22, y: imageHeight * 0.34, width: cropWidth, height: cropHeight },
    { x: imageWidth * 0.44, y: imageHeight * 0.34, width: cropWidth, height: cropHeight },
    { x: 0, y: imageHeight * 0.42, width: cropWidth, height: cropHeight },
    { x: imageWidth * 0.22, y: imageHeight * 0.42, width: cropWidth, height: cropHeight },
    { x: imageWidth * 0.44, y: imageHeight * 0.42, width: cropWidth, height: cropHeight },
  ].map((crop) => ({
    x: clamp(crop.x, 0, imageWidth),
    y: clamp(crop.y, 0, imageHeight),
    width: clamp(crop.width, 1, imageWidth - crop.x),
    height: clamp(crop.height, 1, imageHeight - crop.y),
  }))
}

function createCropCanvas(image: HTMLImageElement, crop: CropRegion): CropCanvas {
  const maxSide = 960
  const scale = clamp(maxSide / Math.max(crop.width, crop.height), 0.8, 2.2)
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })

  if (!context) {
    throw new Error('Could not create a 2D canvas context for face crop detection.')
  }

  canvas.width = Math.max(1, Math.round(crop.width * scale))
  canvas.height = Math.max(1, Math.round(crop.height * scale))
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height)

  return {
    canvas,
    crop,
    scaleX: canvas.width / crop.width,
    scaleY: canvas.height / crop.height,
  }
}

function mapCropBox(faceBox: FaceBox, cropCanvas: CropCanvas): FaceBox {
  return {
    x: cropCanvas.crop.x + faceBox.x / cropCanvas.scaleX,
    y: cropCanvas.crop.y + faceBox.y / cropCanvas.scaleY,
    width: faceBox.width / cropCanvas.scaleX,
    height: faceBox.height / cropCanvas.scaleY,
    score: faceBox.score * 0.95,
  }
}

async function detectFaceBoxes(source: DetectSource) {
  const faceDetector = await getFaceDetector()
  const result = faceDetector.detect(source)

  return result.detections.flatMap((detection) => {
    if (!detection.boundingBox) {
      return []
    }

    return {
      x: detection.boundingBox.originX,
      y: detection.boundingBox.originY,
      width: detection.boundingBox.width,
      height: detection.boundingBox.height,
      score: detection.categories[0]?.score ?? 0,
    }
  })
}

async function detectLandmarkBoxes(source: DetectSource) {
  const faceLandmarker = await getFaceLandmarker()
  const result = faceLandmarker.detect(source)
  const { width, height } = getSourceSize(source)

  return result.faceLandmarks.flatMap((landmarks) => {
    const faceBox = boxFromLandmarks(landmarks, width, height)
    return faceBox ? [faceBox] : []
  })
}

async function detectCropBoxes(image: HTMLImageElement, useLandmarks: boolean) {
  const { width, height } = getSourceSize(image)
  const cropBoxes: FaceBox[] = []

  for (const crop of getCropRegions(width, height)) {
    const cropCanvas = createCropCanvas(image, crop)
    const boxes = useLandmarks
      ? await detectLandmarkBoxes(cropCanvas.canvas)
      : await detectFaceBoxes(cropCanvas.canvas)

    cropBoxes.push(...boxes.map((box) => mapCropBox(box, cropCanvas)))
  }

  return cropBoxes
}

export async function detectFaces(image: HTMLImageElement): Promise<FaceBox[]> {
  let boxes: FaceBox[] = []

  try {
    boxes = mergeFaceBoxes(await detectFaceBoxes(image))
  } catch (error) {
    console.warn('Full-image FaceDetector pass failed.', error)
  }

  if (boxes.length < targetFaceCount) {
    try {
      boxes = mergeFaceBoxes([...boxes, ...(await detectLandmarkBoxes(image))])
    } catch (error) {
      console.warn('Full-image FaceLandmarker pass failed.', error)
    }
  }

  if (boxes.length < targetFaceCount) {
    try {
      boxes = mergeFaceBoxes([...boxes, ...(await detectCropBoxes(image, false))])
    } catch (error) {
      console.warn('Cropped FaceDetector pass failed.', error)
    }
  }

  if (boxes.length < targetFaceCount) {
    try {
      boxes = mergeFaceBoxes([...boxes, ...(await detectCropBoxes(image, true))])
    } catch (error) {
      console.warn('Cropped FaceLandmarker pass failed.', error)
    }
  }

  return boxes
}
