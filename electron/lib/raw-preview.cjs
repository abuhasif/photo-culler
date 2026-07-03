const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const { app } = require("electron");
const { exiftool } = require("exiftool-vendored");
const { RAW_EXTENSIONS } = require("./image-extensions.cjs");
const { pathExists } = require("./file-utils.cjs");

function isRawFile(filePath) {
  return RAW_EXTENSIONS.includes(path.extname(filePath).toLowerCase());
}

async function extractRawPreview(filePath) {
  const previewsDir = path.join(app.getPath("userData"), "raw-previews");
  await fs.mkdir(previewsDir, { recursive: true });

  const hash = crypto.createHash("sha1").update(filePath).digest("hex");
  const previewPath = path.join(previewsDir, `${hash}.jpg`);

  if (await pathExists(previewPath)) {
    return previewPath;
  }

  try {
    await exiftool.extractPreview(filePath, previewPath);
    return previewPath;
  } catch (error) {
    console.warn("Could not extract RAW preview:", filePath, error.message);
    throw error;
  }
}

async function getPreviewSource(filePath) {
  if (isRawFile(filePath)) {
    return await extractRawPreview(filePath);
  }

  return filePath;
}

module.exports = {
  getPreviewSource,
  isRawFile
};
