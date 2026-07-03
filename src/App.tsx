import { useCallback, useEffect, useMemo, useRef, useState, type WheelEvent } from 'react'
import BottomBar from './components/BottomBar'
import PreviewPanel from './components/PreviewPanel'
import Sidebar from './components/Sidebar'
import StatsBar from './components/StatsBar'
import TopBar from './components/TopBar'
import {
  getNextPreviewZoom,
  hasCurrentSharpnessAnalysis,
  isJpegPhoto,
  previewZoomLevels,
  sharpnessAnalysisVersion,
} from './lib/photoHelpers'
import type { FilterMode, FileTypeFilterMode, SortMode } from './lib/uiTypes'
import { detectFaces, faceDetectionVersion } from './services/faceDetector'
import { faceSharpnessVersion, scoreFaceSharpness } from './services/faceSharpness'
import type { PhotoAPI, PhotoRecord } from './types'
import './App.css'

const projectStorageKey = 'photo-culler-project-state'

type PhotoWindow = Window & { photoAPI?: PhotoAPI }

function getPhotoAPI() {
  return (window as PhotoWindow).photoAPI
}

const statusOrder: Record<PhotoRecord['status'], number> = {
  picked: 0,
  unrated: 1,
  rejected: 2,
}

const webSamplePhoto: PhotoRecord = {
  id: 'web-sample-dsc05415',
  filePath: '/DSC05415.jpg',
  fileName: 'DSC05415.jpg',
  extension: '.jpg',
  isRaw: false,
  thumbnailUrl: '/DSC05415.jpg',
  originalUrl: '/DSC05415.jpg',
  status: 'unrated',
  rating: 0,
  camera: '',
  takenAt: '',
  analysisVersion: sharpnessAnalysisVersion,
  blurScore: 0,
  finalSharpnessScore: 0,
  laplacianScore: 0,
  tenengradScore: 0,
  brennerScore: 0,
  globalSharpnessScore: 0,
  centerSharpnessScore: 0,
  tileSharpnessScore: 0,
  sharpnessStatus: 'check_sharpness',
  globalBlurScore: 0,
  centerBlurScore: 0,
  detailBlurScore: 0,
  analyzedTileCount: 0,
  isBlurry: false,
  similarityHash: '',
  similarGroupId: '',
  similarGroupSize: 1,
}

function sortPhotos(photos: PhotoRecord[], sortMode: SortMode) {
  const sortedPhotos = [...photos]

  if (sortMode === 'rating-desc') {
    return sortedPhotos.sort((a, b) => b.rating - a.rating || a.fileName.localeCompare(b.fileName))
  }

  if (sortMode === 'rating-asc') {
    return sortedPhotos.sort((a, b) => a.rating - b.rating || a.fileName.localeCompare(b.fileName))
  }

  if (sortMode === 'status') {
    return sortedPhotos.sort(
      (a, b) => statusOrder[a.status] - statusOrder[b.status] || b.rating - a.rating,
    )
  }

  if (sortMode === 'blur') {
    return sortedPhotos.sort((a, b) => b.blurScore - a.blurScore || a.fileName.localeCompare(b.fileName))
  }

  if (sortMode === 'similar') {
    return sortedPhotos.sort((a, b) => {
      if (a.similarGroupId && b.similarGroupId) {
        return a.similarGroupId.localeCompare(b.similarGroupId) || a.fileName.localeCompare(b.fileName)
      }

      if (a.similarGroupId) {
        return -1
      }

      if (b.similarGroupId) {
        return 1
      }

      return a.fileName.localeCompare(b.fileName)
    })
  }

  if (sortMode === 'name') {
    return sortedPhotos.sort((a, b) => a.fileName.localeCompare(b.fileName))
  }

  return sortedPhotos
}

function App() {
  const [photos, setPhotos] = useState<PhotoRecord[]>(() =>
    getPhotoAPI() ? [] : [webSamplePhoto],
  )
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filter, setFilter] = useState<FilterMode>('all')
  const [fileTypeFilter, setFileTypeFilter] = useState<FileTypeFilterMode>('both')
  const [sortMode, setSortMode] = useState<SortMode>('import')
  const [compareMode, setCompareMode] = useState(false)
  const [previewZoomById, setPreviewZoomById] = useState<Record<string, number>>({})
  const [isImporting, setIsImporting] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isMovingRejects, setIsMovingRejects] = useState(false)
  const faceDetectionInFlight = useRef(new Set<string>())
  const [message, setMessage] = useState(() =>
    getPhotoAPI()
      ? 'Import a folder to start culling.'
      : 'Web preview loaded from public/DSC05415.jpg.',
  )

  const visiblePhotos = useMemo(() => {
    const filteredPhotos = photos.filter((photo) => {
      if (fileTypeFilter === 'jpeg' && !isJpegPhoto(photo)) {
        return false
      }

      if (fileTypeFilter === 'raw' && !photo.isRaw) {
        return false
      }

      if (filter === 'all') {
        return true
      }

      if (filter === 'blurry') {
        return photo.isBlurry
      }

      if (filter === 'similar') {
        return Boolean(photo.similarGroupId)
      }

      return photo.status === filter
    })

    return sortPhotos(filteredPhotos, sortMode)
  }, [fileTypeFilter, filter, photos, sortMode])

  const activeSelectedId = visiblePhotos.some((photo) => photo.id === selectedId)
    ? selectedId
    : visiblePhotos[0]?.id ?? null

  const selectedPhoto = useMemo(() => {
    return visiblePhotos.find((photo) => photo.id === activeSelectedId) ?? null
  }, [activeSelectedId, visiblePhotos])

  const selectedIndex = selectedPhoto
    ? visiblePhotos.findIndex((photo) => photo.id === selectedPhoto.id)
    : -1

  const comparePhoto = useMemo(() => {
    if (!selectedPhoto || visiblePhotos.length < 2) {
      return null
    }

    return visiblePhotos[selectedIndex + 1] ?? visiblePhotos[selectedIndex - 1] ?? null
  }, [selectedIndex, selectedPhoto, visiblePhotos])

  const compareIndex = comparePhoto
    ? visiblePhotos.findIndex((photo) => photo.id === comparePhoto.id)
    : -1

  const getPreviewZoom = useCallback(
    (photoId: string) => previewZoomById[photoId] ?? previewZoomLevels[0],
    [previewZoomById],
  )

  const changePreviewZoom = useCallback((photoId: string, direction: -1 | 1) => {
    setPreviewZoomById((currentZooms) => {
      const currentZoom = currentZooms[photoId] ?? previewZoomLevels[0]

      return {
        ...currentZooms,
        [photoId]: getNextPreviewZoom(currentZoom, direction),
      }
    })
  }, [])

  const resetPreviewZoom = useCallback((photoId: string) => {
    setPreviewZoomById((currentZooms) => ({
      ...currentZooms,
      [photoId]: previewZoomLevels[0],
    }))
  }, [])

  const handlePreviewWheel = useCallback(
    (event: WheelEvent<HTMLDivElement>, photoId: string) => {
      if (!event.ctrlKey) {
        return
      }

      event.preventDefault()
      event.stopPropagation()

      const stage = event.currentTarget
      const currentZoom = getPreviewZoom(photoId)
      const nextZoom = getNextPreviewZoom(currentZoom, event.deltaY < 0 ? 1 : -1)

      if (nextZoom === currentZoom) {
        return
      }

      const bounds = stage.getBoundingClientRect()
      const pointerX = event.clientX - bounds.left
      const pointerY = event.clientY - bounds.top
      const contentX = stage.scrollLeft + pointerX
      const contentY = stage.scrollTop + pointerY
      const zoomRatio = nextZoom / currentZoom

      setPreviewZoomById((currentZooms) => ({
        ...currentZooms,
        [photoId]: nextZoom,
      }))

      window.requestAnimationFrame(() => {
        stage.scrollLeft = contentX * zoomRatio - pointerX
        stage.scrollTop = contentY * zoomRatio - pointerY
      })
    },
    [getPreviewZoom],
  )

  const pickedCount = photos.filter((photo) => photo.status === 'picked').length
  const rejectedCount = photos.filter((photo) => photo.status === 'rejected').length
  const unratedCount = photos.filter((photo) => photo.status === 'unrated').length
  const blurryCount = photos.filter((photo) => photo.isBlurry).length
  const similarGroupCount = new Set(
    photos.map((photo) => photo.similarGroupId).filter((groupId) => groupId.length > 0),
  ).size

  const goToIndex = useCallback(
    (index: number) => {
      if (visiblePhotos.length === 0) {
        return
      }

      const nextIndex = Math.min(Math.max(index, 0), visiblePhotos.length - 1)
      setSelectedId(visiblePhotos[nextIndex].id)
    },
    [visiblePhotos],
  )

  const goNext = useCallback(() => {
    goToIndex(selectedIndex + 1)
  }, [goToIndex, selectedIndex])

  const goPrevious = useCallback(() => {
    goToIndex(selectedIndex - 1)
  }, [goToIndex, selectedIndex])

  const updatePhoto = useCallback((id: string, changes: Partial<PhotoRecord>) => {
    setPhotos((currentPhotos) =>
      currentPhotos.map((photo) =>
        photo.id === id ? { ...photo, ...changes } : photo,
      ),
    )
  }, [])

  const handleSelectedImageLoad = useCallback(
    async (photoId: string, image: HTMLImageElement) => {
      const photo = photos.find((item) => item.id === photoId)
      const hasCurrentFaceDetection =
        photo?.faces !== undefined && photo.faceDetectionVersion === faceDetectionVersion
      const hasCurrentFaceSharpness = photo?.faceSharpnessVersion === faceSharpnessVersion

      if (
        !photo ||
        (hasCurrentFaceDetection && hasCurrentFaceSharpness) ||
        faceDetectionInFlight.current.has(photoId)
      ) {
        return
      }

      faceDetectionInFlight.current.add(photoId)
      updatePhoto(photoId, {
        faceDetectionStatus: 'pending',
      })

      try {
        const faces = hasCurrentFaceDetection ? photo.faces ?? [] : await detectFaces(image)
        const faceSharpness =
          faces.length > 0
            ? scoreFaceSharpness(image, faces, photo.blurScore)
            : {
                faces,
                faceSharpnessScore: undefined,
                averageFaceSharpnessScore: undefined,
                sharpestFaceScore: undefined,
                hasSoftFace: false,
              }

        updatePhoto(photoId, {
          faces: faceSharpness.faces,
          faceCount: faceSharpness.faces.length,
          hasFace: faceSharpness.faces.length > 0,
          faceDetectionStatus: 'complete',
          faceDetectionVersion,
          faceSharpnessScore: faceSharpness.faceSharpnessScore,
          averageFaceSharpnessScore: faceSharpness.averageFaceSharpnessScore,
          sharpestFaceScore: faceSharpness.sharpestFaceScore,
          hasSoftFace: faceSharpness.hasSoftFace,
          faceSharpnessVersion,
        })
      } catch (error) {
        console.warn('Face detection failed.', error)
        updatePhoto(photoId, {
          faceDetectionStatus: 'failed',
        })
      } finally {
        faceDetectionInFlight.current.delete(photoId)
      }
    },
    [photos, updatePhoto],
  )

  const setRating = useCallback(
    (rating: number) => {
      if (!selectedPhoto) {
        return
      }

      updatePhoto(selectedPhoto.id, { rating })
    },
    [selectedPhoto, updatePhoto],
  )

  const rejectPhoto = useCallback(() => {
    if (!selectedPhoto) {
      return
    }

    updatePhoto(selectedPhoto.id, { status: 'rejected' })
    goNext()
  }, [goNext, selectedPhoto, updatePhoto])

  const likePhoto = useCallback(() => {
    if (!selectedPhoto) {
      return
    }

    updatePhoto(selectedPhoto.id, { status: 'picked', rating: 3 })
    goNext()
  }, [goNext, selectedPhoto, updatePhoto])

  const starPhoto = useCallback(() => {
    if (!selectedPhoto) {
      return
    }

    updatePhoto(selectedPhoto.id, { status: 'picked', rating: 5 })
    goNext()
  }, [goNext, selectedPhoto, updatePhoto])

  const resetPhoto = useCallback(() => {
    if (!selectedPhoto) {
      return
    }

    updatePhoto(selectedPhoto.id, { status: 'unrated', rating: 0 })
  }, [selectedPhoto, updatePhoto])

  const saveProject = () => {
    localStorage.setItem(
      projectStorageKey,
      JSON.stringify({
        photos,
        selectedId: activeSelectedId ?? null,
        filter,
        fileTypeFilter,
        sortMode,
      }),
    )
    setMessage(`Saved project state for ${photos.length} photos.`)
  }

  const loadProject = () => {
    const savedProject = localStorage.getItem(projectStorageKey)

    if (!savedProject) {
      setMessage('No saved project state found.')
      return
    }

    try {
      const parsedProject = JSON.parse(savedProject) as {
        photos?: PhotoRecord[]
        selectedId?: string | null
        filter?: FilterMode
        fileTypeFilter?: FileTypeFilterMode
        sortMode?: SortMode
      }

      if (!Array.isArray(parsedProject.photos)) {
        setMessage('Saved project state is invalid.')
        return
      }

      const hasStaleSharpness = parsedProject.photos.some(
        (photo) => !hasCurrentSharpnessAnalysis(photo),
      )

      setPhotos(parsedProject.photos)
      setSelectedId(parsedProject.selectedId ?? parsedProject.photos[0]?.id ?? null)
      setFilter(parsedProject.filter ?? 'all')
      setFileTypeFilter(parsedProject.fileTypeFilter ?? 'both')
      setSortMode(parsedProject.sortMode ?? 'import')
      setMessage(
        hasStaleSharpness
          ? `Loaded ${parsedProject.photos.length} photos with old blur analysis. Import the folder again to refresh sharpness scores.`
          : `Loaded project state for ${parsedProject.photos.length} photos.`,
      )
    } catch {
      setMessage('Could not load saved project state.')
    }
  }

  const importFolder = async () => {
    const photoAPI = getPhotoAPI()

    if (!photoAPI) {
      setPhotos([webSamplePhoto])
      setSelectedId(webSamplePhoto.id)
      setFilter('all')
      setFileTypeFilter('both')
      setSortMode('import')
      setMessage('Web preview loaded from public/DSC05415.jpg.')
      return
    }

    setIsImporting(true)
    setMessage('Reading folder and building previews...')

    try {
      const importedPhotos = await photoAPI.selectFolder()
      setPhotos(importedPhotos)
      setSelectedId(importedPhotos[0]?.id ?? null)
      setFilter('all')
      setFileTypeFilter('both')
      setSortMode('import')
      setMessage(
        importedPhotos.length > 0
          ? `Imported ${importedPhotos.length} photos.`
          : 'No supported photos were found.',
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import failed.')
    } finally {
      setIsImporting(false)
    }
  }

  const exportPicked = async () => {
    const photoAPI = getPhotoAPI()

    if (!photoAPI) {
      setMessage('Export is available in the Electron app.')
      return
    }

    const pickedFilePaths = photos
      .filter((photo) => photo.status === 'picked')
      .map((photo) => photo.filePath)

    if (pickedFilePaths.length === 0) {
      setMessage('No picked photos to export.')
      return
    }

    setIsExporting(true)
    setMessage('Choose an export folder...')

    try {
      const result = await photoAPI.exportPicked(pickedFilePaths)
      setMessage(
        result.count > 0
          ? `Exported ${result.count} originals to ${result.folder}.`
          : 'Export cancelled.',
      )
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Export failed.')
    } finally {
      setIsExporting(false)
    }
  }

  const moveRejected = async () => {
    const photoAPI = getPhotoAPI()

    if (!photoAPI) {
      setMessage('Moving rejected files is available in the Electron app.')
      return
    }

    const rejectedFilePaths = photos
      .filter((photo) => photo.status === 'rejected')
      .map((photo) => photo.filePath)

    if (rejectedFilePaths.length === 0) {
      setMessage('No rejected photos to move.')
      return
    }

    setIsMovingRejects(true)
    setMessage('Choose a reject folder...')

    try {
      const result = await photoAPI.moveRejected(rejectedFilePaths)

      if (result.count === 0) {
        setMessage('Move rejected cancelled.')
        return
      }

      const movedPaths = new Set(result.moved.map((item) => item.from))
      setPhotos((currentPhotos) => currentPhotos.filter((photo) => !movedPaths.has(photo.filePath)))
      setSelectedId(null)
      setFilter('all')
      setMessage(`Moved ${result.count} rejected originals to ${result.folder}.`)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Move rejected failed.')
    } finally {
      setIsMovingRejects(false)
    }
  }

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null

      if (target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.tagName === 'SELECT') {
        return
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        goPrevious()
        return
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault()
        goNext()
        return
      }

      if (event.key.toLowerCase() === 'p') {
        event.preventDefault()
        likePhoto()
        return
      }

      if (event.key.toLowerCase() === 'x') {
        event.preventDefault()
        rejectPhoto()
        return
      }

      if (event.key === '0') {
        event.preventDefault()
        setRating(0)
        return
      }

      if (/^[1-5]$/.test(event.key)) {
        event.preventDefault()
        setRating(Number(event.key))
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [goNext, goPrevious, likePhoto, rejectPhoto, setRating])

  return (
    <main className="app-shell">
      <TopBar />

      <StatsBar
        totalCount={photos.length}
        pickedCount={pickedCount}
        rejectedCount={rejectedCount}
        unratedCount={unratedCount}
        blurryCount={blurryCount}
        similarGroupCount={similarGroupCount}
        sortMode={sortMode}
        compareMode={compareMode}
        canCompare={visiblePhotos.length >= 2}
        canSave={photos.length > 0}
        canExportPicked={pickedCount > 0}
        canMoveRejected={rejectedCount > 0}
        isImporting={isImporting}
        isExporting={isExporting}
        isMovingRejects={isMovingRejects}
        onSortModeChange={setSortMode}
        onSaveProject={saveProject}
        onLoadProject={loadProject}
        onToggleCompareMode={() => setCompareMode((currentValue) => !currentValue)}
        onImportFolder={importFolder}
        onExportPicked={exportPicked}
        onMoveRejected={moveRejected}
      />

      <section className="workspace">
        <Sidebar
          photos={visiblePhotos}
          activePhotoId={activeSelectedId}
          filter={filter}
          fileTypeFilter={fileTypeFilter}
          onFilterChange={setFilter}
          onFileTypeFilterChange={setFileTypeFilter}
          onSelectPhoto={setSelectedId}
        />

        <PreviewPanel
          selectedPhoto={selectedPhoto}
          comparePhoto={compareMode ? comparePhoto : null}
          selectedIndex={selectedIndex}
          compareIndex={compareIndex}
          visiblePhotoCount={visiblePhotos.length}
          zoomLevels={previewZoomLevels}
          emptyMessage={message}
          getPreviewZoom={getPreviewZoom}
          onPreviewWheel={handlePreviewWheel}
          onZoomChange={changePreviewZoom}
          onZoomReset={resetPreviewZoom}
          onSelectedImageLoad={handleSelectedImageLoad}
          onRejectPhoto={rejectPhoto}
          onStarPhoto={starPhoto}
          onLikePhoto={likePhoto}
          onResetPhoto={resetPhoto}
          onSetRating={setRating}
        />
      </section>

      <BottomBar message={message} />
    </main>
  )
}

export default App
