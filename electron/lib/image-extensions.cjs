const NORMAL_IMAGE_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"];

const RAW_EXTENSIONS = [
  ".cr2",
  ".cr3",
  ".nef",
  ".arw",
  ".dng",
  ".raf",
  ".rw2",
  ".orf",
  ".srw",
  ".pef"
];

const IMAGE_EXTENSIONS = [
  ...NORMAL_IMAGE_EXTENSIONS,
  ...RAW_EXTENSIONS
];

module.exports = {
  IMAGE_EXTENSIONS,
  NORMAL_IMAGE_EXTENSIONS,
  RAW_EXTENSIONS
};
