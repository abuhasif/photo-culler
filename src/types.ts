export type PhotoStatus = 'unrated' | 'picked' | 'rejected'
export type SharpnessStatus = 'possibly_soft' | 'check_sharpness' | 'sharp'
export type FaceDetectionStatus = 'pending' | 'complete' | 'failed'

export interface FaceBox {
  x: number
  y: number
  width: number
  height: number
  score: number
  sharpnessScore?: number
}

export interface PhotoRecord {
  id: string
  filePath: string
  fileName: string
  extension: string
  isRaw: boolean
  thumbnailUrl: string
  originalUrl: string
  status: PhotoStatus
  rating: number
  camera: string
  takenAt: string
  analysisVersion?: 'sharpness-v2'
  blurScore: number
  finalSharpnessScore: number
  laplacianScore: number
  tenengradScore: number
  brennerScore: number
  globalSharpnessScore: number
  centerSharpnessScore: number
  tileSharpnessScore: number
  sharpnessStatus: SharpnessStatus
  globalBlurScore: number
  centerBlurScore: number
  detailBlurScore: number
  analyzedTileCount: number
  isBlurry: boolean
  faces?: FaceBox[]
  faceCount?: number
  hasFace?: boolean
  faceDetectionStatus?: FaceDetectionStatus
  faceDetectionVersion?: 'mediapipe-face-v5'
  faceSharpnessScore?: number
  averageFaceSharpnessScore?: number
  sharpestFaceScore?: number
  hasSoftFace?: boolean
  faceSharpnessVersion?: 'face-sharpness-v1'
  similarityHash: string
  similarGroupId: string
  similarGroupSize: number
}

export interface ExportResult {
  count: number
  folder?: string
}

export interface MoveRejectedResult {
  count: number
  folder?: string
  moved: Array<{ from: string; to: string }>
}

export interface PhotoAPI {
  selectFolder: () => Promise<PhotoRecord[]>
  exportPicked: (pickedFilePaths: string[]) => Promise<ExportResult>
  moveRejected: (rejectedFilePaths: string[]) => Promise<MoveRejectedResult>
}
