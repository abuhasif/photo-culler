const sharp = require("sharp");

function hammingDistance(left, right) {
  if (!left || !right || left.length !== right.length) {
    return Number.POSITIVE_INFINITY;
  }

  let distance = 0;

  for (let index = 0; index < left.length; index += 1) {
    if (left[index] !== right[index]) {
      distance += 1;
    }
  }

  return distance;
}

async function calculateSimilarityHash(previewSource) {
  const data = await sharp(previewSource)
    .rotate()
    .greyscale()
    .resize({ width: 8, height: 8, fit: "fill" })
    .raw()
    .toBuffer();

  const average = data.reduce((sum, value) => sum + value, 0) / data.length;
  return Array.from(data, (value) => (value >= average ? "1" : "0")).join("");
}

function assignSimilarGroups(photos) {
  const visited = new Set();
  let groupNumber = 1;

  for (const photo of photos) {
    if (visited.has(photo.id) || !photo.similarityHash) {
      continue;
    }

    const group = photos.filter((candidate) => {
      if (!candidate.similarityHash) {
        return false;
      }

      return hammingDistance(photo.similarityHash, candidate.similarityHash) <= 8;
    });

    if (group.length < 2) {
      visited.add(photo.id);
      continue;
    }

    const groupId = `G${groupNumber}`;
    groupNumber += 1;

    for (const groupPhoto of group) {
      visited.add(groupPhoto.id);
      groupPhoto.similarGroupId = groupId;
      groupPhoto.similarGroupSize = group.length;
    }
  }

  return photos;
}

module.exports = {
  assignSimilarGroups,
  calculateSimilarityHash
};
