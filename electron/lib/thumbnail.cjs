const path = require("path");
const fs = require("fs/promises");
const crypto = require("crypto");
const { app } = require("electron");
const sharp = require("sharp");
const { pathExists } = require("./file-utils.cjs");
const { getPreviewSource } = require("./raw-preview.cjs");

async function createThumbnail(filePath) {
  const thumbsDir = path.join(app.getPath("userData"), "thumbnails");
  await fs.mkdir(thumbsDir, { recursive: true });

  const hash = crypto.createHash("sha1").update(filePath).digest("hex");
  const thumbPath = path.join(thumbsDir, `${hash}.jpg`);

  if (await pathExists(thumbPath)) {
    return thumbPath;
  }

  const previewSource = await getPreviewSource(filePath);

  await sharp(previewSource)
    .rotate()
    .resize({
      width: 360,
      height: 360,
      fit: "inside"
    })
    .jpeg({ quality: 82 })
    .toFile(thumbPath);

  return thumbPath;
}

module.exports = {
  createThumbnail
};
