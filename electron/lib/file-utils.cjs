const path = require("path");
const fs = require("fs/promises");
const { IMAGE_EXTENSIONS } = require("./image-extensions.cjs");

async function pathExists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function getAllImageFiles(folderPath) {
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    const fullPath = path.join(folderPath, entry.name);

    if (entry.isDirectory()) {
      const nested = await getAllImageFiles(fullPath);
      files.push(...nested);
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();

    if (IMAGE_EXTENSIONS.includes(ext)) {
      files.push(fullPath);
    }
  }

  return files;
}

async function moveFileAcrossDevices(source, destination) {
  try {
    await fs.rename(source, destination);
  } catch (error) {
    if (error.code !== "EXDEV") {
      throw error;
    }

    await fs.copyFile(source, destination);
    await fs.unlink(source);
  }
}

async function uniqueDestination(folderPath, fileName) {
  const parsed = path.parse(fileName);
  let destination = path.join(folderPath, fileName);
  let counter = 1;

  while (await pathExists(destination)) {
    destination = path.join(folderPath, `${parsed.name}-${counter}${parsed.ext}`);
    counter += 1;
  }

  return destination;
}

module.exports = {
  getAllImageFiles,
  moveFileAcrossDevices,
  pathExists,
  uniqueDestination
};
