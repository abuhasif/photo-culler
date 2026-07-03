const sharp = require("sharp");

const PREVIEW_SIZE = 192;
const TILE_GRID_SIZE = 8;
const MIN_TILE_CONTRAST = 10;
const TOP_TILE_RATIO = 0.18;
const MIN_TOP_TILE_COUNT = 4;
const BLURRY_THRESHOLD = 70;
const SHARP_THRESHOLD = 120;
const MAX_NORMALIZED_SCORE = 200;
const SHARPNESS_ANALYSIS_VERSION = "sharpness-v2";

const NORMALIZATION_PIVOTS = {
  laplacian: 600,
  tenengrad: 12000,
  brenner: 1800
};

function average(values) {
  if (values.length === 0) {
    return 0;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function createStats() {
  return {
    count: 0,
    mean: 0,
    m2: 0
  };
}

function addSample(stats, value) {
  stats.count += 1;
  const delta = value - stats.mean;
  stats.mean += delta / stats.count;
  stats.m2 += delta * (value - stats.mean);
}

function variance(stats) {
  if (stats.count === 0) {
    return 0;
  }

  return stats.m2 / stats.count;
}

function standardDeviation(stats) {
  return Math.sqrt(variance(stats));
}

function calculateRegionBounds(width, height, region, padding = 0) {
  return {
    startX: Math.max(padding, Math.floor(region.x)),
    startY: Math.max(padding, Math.floor(region.y)),
    endX: Math.min(width - padding, Math.ceil(region.x + region.width)),
    endY: Math.min(height - padding, Math.ceil(region.y + region.height))
  };
}

function calculateRegionContrast(data, width, height, region) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region);
  const stats = createStats();

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      addSample(stats, data[y * width + x]);
    }
  }

  return standardDeviation(stats);
}

function calculateLaplacianVariance(data, width, height, region) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region, 1);
  const stats = createStats();

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const index = y * width + x;
      const laplacian =
        data[index] * 4 -
        data[index - width] -
        data[index + width] -
        data[index - 1] -
        data[index + 1];
      addSample(stats, laplacian);
    }
  }

  return variance(stats);
}

function calculateTenengradScore(data, width, height, region) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region, 1);
  let sum = 0;
  let count = 0;

  for (let y = startY; y < endY; y += 1) {
    for (let x = startX; x < endX; x += 1) {
      const topIndex = (y - 1) * width + x;
      const middleIndex = y * width + x;
      const bottomIndex = (y + 1) * width + x;
      const topLeft = data[topIndex - 1];
      const top = data[topIndex];
      const topRight = data[topIndex + 1];
      const left = data[middleIndex - 1];
      const right = data[middleIndex + 1];
      const bottomLeft = data[bottomIndex - 1];
      const bottom = data[bottomIndex];
      const bottomRight = data[bottomIndex + 1];
      const gx = -topLeft + topRight - 2 * left + 2 * right - bottomLeft + bottomRight;
      const gy = -topLeft - 2 * top - topRight + bottomLeft + 2 * bottom + bottomRight;

      sum += gx * gx + gy * gy;
      count += 1;
    }
  }

  return count > 0 ? sum / count : 0;
}

function calculateBrennerScore(data, width, height, region) {
  const { startX, startY, endX, endY } = calculateRegionBounds(width, height, region);
  let sum = 0;
  let count = 0;

  for (let y = startY; y < endY - 2; y += 1) {
    for (let x = startX; x < endX - 2; x += 1) {
      const index = y * width + x;
      const horizontal = data[index + 2] - data[index];
      const vertical = data[index + width * 2] - data[index];

      sum += horizontal * horizontal + vertical * vertical;
      count += 1;
    }
  }

  return count > 0 ? sum / count : 0;
}

function normalizeMetric(rawScore, pivot) {
  if (!Number.isFinite(rawScore) || rawScore <= 0) {
    return 0;
  }

  return clamp(
    (Math.log1p(rawScore) / Math.log1p(pivot)) * 100,
    0,
    MAX_NORMALIZED_SCORE
  );
}

function calculateRegionSharpness(data, width, height, region) {
  const contrast = calculateRegionContrast(data, width, height, region);
  const rawLaplacianScore = calculateLaplacianVariance(data, width, height, region);
  const rawTenengradScore = calculateTenengradScore(data, width, height, region);
  const rawBrennerScore = calculateBrennerScore(data, width, height, region);
  const laplacianScore = normalizeMetric(rawLaplacianScore, NORMALIZATION_PIVOTS.laplacian);
  const tenengradScore = normalizeMetric(rawTenengradScore, NORMALIZATION_PIVOTS.tenengrad);
  const brennerScore = normalizeMetric(rawBrennerScore, NORMALIZATION_PIVOTS.brenner);

  return {
    contrast,
    laplacianScore,
    tenengradScore,
    brennerScore,
    combinedScore: average([laplacianScore, tenengradScore, brennerScore])
  };
}

function rounded(value) {
  if (!Number.isFinite(value)) {
    return 0;
  }

  return Math.round(value);
}

function getSharpnessStatus(finalSharpnessScore) {
  if (finalSharpnessScore < BLURRY_THRESHOLD) {
    return "possibly_soft";
  }

  if (finalSharpnessScore < SHARP_THRESHOLD) {
    return "check_sharpness";
  }

  return "sharp";
}

async function calculateBlurAnalysis(previewSource) {
  const { data, info } = await sharp(previewSource)
    .rotate()
    .greyscale()
    .resize({ width: PREVIEW_SIZE, height: PREVIEW_SIZE, fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });

  const fullRegion = {
    x: 0,
    y: 0,
    width: info.width,
    height: info.height
  };
  const centerRegion = {
    x: info.width * 0.25,
    y: info.height * 0.25,
    width: info.width * 0.5,
    height: info.height * 0.5
  };
  const globalSharpness = calculateRegionSharpness(data, info.width, info.height, fullRegion);
  const centerSharpness = calculateRegionSharpness(data, info.width, info.height, centerRegion);
  const usefulTiles = [];

  for (let row = 0; row < TILE_GRID_SIZE; row += 1) {
    for (let column = 0; column < TILE_GRID_SIZE; column += 1) {
      const tileRegion = {
        x: (info.width / TILE_GRID_SIZE) * column,
        y: (info.height / TILE_GRID_SIZE) * row,
        width: info.width / TILE_GRID_SIZE,
        height: info.height / TILE_GRID_SIZE
      };
      const tileSharpness = calculateRegionSharpness(data, info.width, info.height, tileRegion);

      if (tileSharpness.contrast < MIN_TILE_CONTRAST) {
        continue;
      }

      usefulTiles.push(tileSharpness);
    }
  }

  const sortedTiles = [...usefulTiles].sort((a, b) => b.combinedScore - a.combinedScore);
  const topTileCount = Math.min(
    sortedTiles.length,
    Math.max(MIN_TOP_TILE_COUNT, Math.ceil(sortedTiles.length * TOP_TILE_RATIO))
  );
  const topTiles = sortedTiles.slice(0, topTileCount);
  const tileSharpnessScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.combinedScore))
      : globalSharpness.combinedScore;
  const laplacianScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.laplacianScore))
      : globalSharpness.laplacianScore;
  const tenengradScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.tenengradScore))
      : globalSharpness.tenengradScore;
  const brennerScore =
    topTiles.length > 0
      ? average(topTiles.map((tile) => tile.brennerScore))
      : globalSharpness.brennerScore;
  const finalSharpnessScore =
    centerSharpness.combinedScore * 0.4 +
    tileSharpnessScore * 0.45 +
    globalSharpness.combinedScore * 0.15;
  const blurScore = rounded(finalSharpnessScore);

  return {
    analysisVersion: SHARPNESS_ANALYSIS_VERSION,
    blurScore,
    finalSharpnessScore: blurScore,
    laplacianScore: rounded(laplacianScore),
    tenengradScore: rounded(tenengradScore),
    brennerScore: rounded(brennerScore),
    globalSharpnessScore: rounded(globalSharpness.combinedScore),
    centerSharpnessScore: rounded(centerSharpness.combinedScore),
    tileSharpnessScore: rounded(tileSharpnessScore),
    isBlurry: blurScore < BLURRY_THRESHOLD,
    sharpnessStatus: getSharpnessStatus(blurScore),
    globalBlurScore: rounded(globalSharpness.combinedScore),
    centerBlurScore: rounded(centerSharpness.combinedScore),
    detailBlurScore: rounded(tileSharpnessScore),
    analyzedTileCount: usefulTiles.length
  };
}

module.exports = {
  calculateBlurAnalysis
};
