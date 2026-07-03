const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const { dialog, ipcMain } = require("electron");
const { exiftool } = require("exiftool-vendored");
const { calculateBlurAnalysis } = require("./blur.cjs");
const { getAllImageFiles, moveFileAcrossDevices, uniqueDestination } = require("./file-utils.cjs");
const { mediaUrl } = require("./media-protocol.cjs");
const { getPreviewSource, isRawFile } = require("./raw-preview.cjs");
const { assignSimilarGroups, calculateSimilarityHash } = require("./similarity.cjs");
const { createThumbnail } = require("./thumbnail.cjs");

async function analyzePreview(previewSource) {
  try {
    const [blurAnalysis, similarityHash] = await Promise.all([
      calculateBlurAnalysis(previewSource),
      calculateSimilarityHash(previewSource)
    ]);

    return {
      ...blurAnalysis,
      similarityHash,
      similarGroupId: "",
      similarGroupSize: 1
    };
  } catch (error) {
    console.warn("Could not analyze preview:", previewSource, error.message);
    return {
      analysisVersion: "sharpness-v2",
      blurScore: 0,
      finalSharpnessScore: 0,
      laplacianScore: 0,
      tenengradScore: 0,
      brennerScore: 0,
      globalSharpnessScore: 0,
      centerSharpnessScore: 0,
      tileSharpnessScore: 0,
      globalBlurScore: 0,
      centerBlurScore: 0,
      detailBlurScore: 0,
      analyzedTileCount: 0,
      isBlurry: false,
      sharpnessStatus: "check_sharpness",
      similarityHash: "",
      similarGroupId: "",
      similarGroupSize: 1
    };
  }
}

async function buildPhotoRecord(filePath) {
  const thumbnailPath = await createThumbnail(filePath);
  const previewPath = await getPreviewSource(filePath);
  const analysis = await analyzePreview(previewPath);

  let metadata = {};

  try {
    metadata = await exiftool.read(filePath);
  } catch {
    metadata = {};
  }

  return {
    id: crypto.createHash("sha1").update(filePath).digest("hex"),
    filePath,
    fileName: path.basename(filePath),
    extension: path.extname(filePath).toLowerCase(),
    isRaw: isRawFile(filePath),
    thumbnailUrl: mediaUrl(thumbnailPath),
    originalUrl: mediaUrl(previewPath),
    status: "unrated",
    rating: 0,
    camera:
      metadata.Make && metadata.Model
        ? `${metadata.Make} ${metadata.Model}`
        : "",
    takenAt: metadata.DateTimeOriginal
      ? String(metadata.DateTimeOriginal)
      : "",
    analysisVersion: analysis.analysisVersion,
    blurScore: analysis.blurScore,
    finalSharpnessScore: analysis.finalSharpnessScore,
    laplacianScore: analysis.laplacianScore,
    tenengradScore: analysis.tenengradScore,
    brennerScore: analysis.brennerScore,
    globalSharpnessScore: analysis.globalSharpnessScore,
    centerSharpnessScore: analysis.centerSharpnessScore,
    tileSharpnessScore: analysis.tileSharpnessScore,
    sharpnessStatus: analysis.sharpnessStatus,
    globalBlurScore: analysis.globalBlurScore,
    centerBlurScore: analysis.centerBlurScore,
    detailBlurScore: analysis.detailBlurScore,
    analyzedTileCount: analysis.analyzedTileCount,
    isBlurry: analysis.isBlurry,
    similarityHash: analysis.similarityHash,
    similarGroupId: analysis.similarGroupId,
    similarGroupSize: analysis.similarGroupSize
  };
}

async function selectFolder() {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory"]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return [];
  }

  const folderPath = result.filePaths[0];
  const imageFiles = await getAllImageFiles(folderPath);
  const photos = [];

  for (const filePath of imageFiles) {
    try {
      photos.push(await buildPhotoRecord(filePath));
    } catch (error) {
      console.warn("Skipping file:", filePath, error.message);
    }
  }

  return assignSimilarGroups(photos);
}

async function exportPicked(_event, pickedFilePaths) {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory", "createDirectory"]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { count: 0 };
  }

  const outputFolder = result.filePaths[0];

  for (const filePath of pickedFilePaths) {
    const fileName = path.basename(filePath);
    const destination = path.join(outputFolder, fileName);

    await fs.copyFile(filePath, destination);
  }

  return {
    count: pickedFilePaths.length,
    folder: outputFolder
  };
}

async function moveRejected(_event, rejectedFilePaths) {
  const result = await dialog.showOpenDialog({
    properties: ["openDirectory", "createDirectory"]
  });

  if (result.canceled || result.filePaths.length === 0) {
    return { count: 0, moved: [] };
  }

  const rejectFolder = result.filePaths[0];
  const moved = [];

  for (const filePath of rejectedFilePaths) {
    const destination = await uniqueDestination(rejectFolder, path.basename(filePath));
    await moveFileAcrossDevices(filePath, destination);
    moved.push({ from: filePath, to: destination });
  }

  return {
    count: moved.length,
    folder: rejectFolder,
    moved
  };
}

function registerPhotoIpc() {
  ipcMain.handle("photos:select-folder", selectFolder);
  ipcMain.handle("photos:export-picked", exportPicked);
  ipcMain.handle("photos:move-rejected", moveRejected);
}

module.exports = {
  registerPhotoIpc
};
