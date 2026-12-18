import fs from 'node:fs';
import { PNG } from 'pngjs';

export function inspectImage(filePath) {
  const png = PNG.sync.read(fs.readFileSync(filePath));
  const histogram = new Set();
  let luminanceSum = 0;
  let luminanceSquared = 0;
  let nearBlack = 0;
  let sampled = 0;

  const step = Math.max(1, Math.floor(Math.sqrt((png.width * png.height) / 180000)));
  for (let y = 0; y < png.height; y += step) {
    for (let x = 0; x < png.width; x += step) {
      const index = (png.width * y + x) * 4;
      const red = png.data[index];
      const green = png.data[index + 1];
      const blue = png.data[index + 2];
      const alpha = png.data[index + 3];
      const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;
      histogram.add(`${red >> 4}:${green >> 4}:${blue >> 4}`);
      luminanceSum += luminance;
      luminanceSquared += luminance * luminance;
      if (alpha > 8 && luminance < 7) nearBlack++;
      sampled++;
    }
  }

  const mean = luminanceSum / Math.max(1, sampled);
  const variance = Math.max(0, luminanceSquared / Math.max(1, sampled) - mean * mean);
  const blackRatio = nearBlack / Math.max(1, sampled);
  const result = {
    width: png.width,
    height: png.height,
    uniqueColorBuckets: histogram.size,
    meanLuminance: Number(mean.toFixed(2)),
    luminanceVariance: Number(variance.toFixed(2)),
    nearBlackRatio: Number(blackRatio.toFixed(4))
  };

  const problems = [];
  if (png.width < 640 || png.height < 400) problems.push('Screenshot resolution is too small.');
  if (histogram.size < 24) problems.push('Image has too little color variation and may be blank.');
  if (variance < 90) problems.push('Image luminance variance is too low.');
  if (blackRatio > 0.985) problems.push('Image is almost entirely black.');
  return { ...result, passed: problems.length === 0, problems };
}

export function compareImages(actualPath, baselinePath, tolerance = 30) {
  const actual = PNG.sync.read(fs.readFileSync(actualPath));
  const baseline = PNG.sync.read(fs.readFileSync(baselinePath));
  if (actual.width !== baseline.width || actual.height !== baseline.height) {
    return {
      passed: false,
      changedPixelRatio: 1,
      meanAbsoluteDifference: 255,
      reason: 'Image dimensions changed.'
    };
  }

  let changed = 0;
  let absoluteDifference = 0;
  const pixels = actual.width * actual.height;
  for (let i = 0; i < actual.data.length; i += 4) {
    const difference = Math.max(
      Math.abs(actual.data[i] - baseline.data[i]),
      Math.abs(actual.data[i + 1] - baseline.data[i + 1]),
      Math.abs(actual.data[i + 2] - baseline.data[i + 2])
    );
    absoluteDifference += difference;
    if (difference > tolerance) changed++;
  }

  const changedPixelRatio = changed / pixels;
  const meanAbsoluteDifference = absoluteDifference / (pixels * 3);
  return {
    passed: changedPixelRatio <= 0.38,
    changedPixelRatio: Number(changedPixelRatio.toFixed(4)),
    meanAbsoluteDifference: Number(meanAbsoluteDifference.toFixed(2)),
    tolerance,
    reason: changedPixelRatio <= 0.38 ? null : 'Pixel difference is above the 38% regression threshold.'
  };
}
