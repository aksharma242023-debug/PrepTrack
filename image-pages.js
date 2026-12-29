"use strict";

function imagePage(file) {
  return { file, turn: 0, crop: [0, 0, 1, 1], enhance: true, text: "", done: false };
}

function resetReading(page) {
  page.done = false;
  page.text = "";
  page.uncertain = [];
  page.error = "";
  page.thumb = "";
}

function turnPage(page, direction) {
  const [x, y, w, h] = page.crop;
  page.crop = direction > 0 ? [1 - y - h, x, h, w] : [y, 1 - x - w, h, w];
  page.turn = (page.turn + direction + 4) % 4;
  resetReading(page);
}

function splitSpread(page) {
  const [x, y, w, h] = page.crop;
  return [x, x + w / 2].map(left => {
    const part = { ...page, crop: [left, y, w / 2, h] };
    resetReading(part);
    return part;
  });
}

// Estimate the paper colour from a blurred copy. Lift shadows without
// converting faint punctuation to pure white or forcing a black/white cutoff.
function enhanceCanvas(canvas) {
  const { width, height } = canvas;
  const context = canvas.getContext("2d");
  const pixels = context.getImageData(0, 0, width, height);
  const background = document.createElement("canvas");
  background.width = Math.ceil(width / 20);
  background.height = Math.ceil(height / 20);
  const small = background.getContext("2d");
  small.imageSmoothingQuality = "high";
  small.drawImage(canvas, 0, 0, background.width, background.height);
  context.drawImage(background, 0, 0, width, height);
  background.width = background.height = 0;
  const light = context.getImageData(0, 0, width, height).data;
  const data = pixels.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = (data[i] + 2 * data[i + 1] + data[i + 2]) / 4;
    const paper = (light[i] + 2 * light[i + 1] + light[i + 2]) / 4;
    const value = 245 + 1.2 * (gray - Math.max(140, paper));
    data[i] = data[i + 1] = data[i + 2] = value;
  }
  context.putImageData(pixels, 0, 0);
}

async function pageCanvas(page, limit, enhance = false) {
  // Browser decoding applies EXIF orientation before manual quarter turns.
  const bitmap = await createImageBitmap(page.file, { imageOrientation: "from-image" });
  try {
    const sideways = page.turn % 2;
    const width = sideways ? bitmap.height : bitmap.width;
    const height = sideways ? bitmap.width : bitmap.height;
    const [x, y, w, h] = page.crop;
    const scale = Math.min(limit / Math.max(width * w, height * h), limit >= 2000 ? 1.5 : 1);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * w * scale));
    canvas.height = Math.max(1, Math.round(height * h * scale));
    const context = canvas.getContext("2d", { willReadFrequently: enhance });
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.save();
    context.imageSmoothingQuality = "high";
    context.scale(scale, scale);
    context.translate(width * (0.5 - x), height * (0.5 - y));
    context.rotate(page.turn * Math.PI / 2);
    context.drawImage(bitmap, -bitmap.width / 2, -bitmap.height / 2);
    context.restore();
    if (enhance) enhanceCanvas(canvas);
    return canvas;
  } finally {
    bitmap.close();
  }
}

async function scanPdfPage(page) {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: Math.min(3, 2600 / Math.max(base.width, base.height)) });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    const file = await new Promise(resolve => canvas.toBlob(resolve));
    if (!file) throw new Error("Unable to render PDF page.");
    return imagePage(file);
  } finally {
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}
