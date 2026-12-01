/**
 * Client-side HTML5 Canvas image processing helpers for Filation Image tools.
 */

export function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load image'));
    };
    img.src = url;
  });
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compress an image toward an exact target size (in KB) using binary search on quality (lossy)
 * or lossless PNG/WebP export.
 */
export async function compressImage(img, { targetKb, mode = 'lossy', mimeType = 'image/jpeg' }) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  if (mode === 'lossless') {
    const blob = await canvasToBlob(canvas, 'image/png', 1);
    return { blob, width: canvas.width, height: canvas.height, ext: 'png' };
  }

  const targetBytes = Math.max(2, Number(targetKb) || 50) * 1024;
  let low = 0.05;
  let high = 0.96;
  let bestBlob = await canvasToBlob(canvas, mimeType, 0.75);

  for (let i = 0; i < 7; i += 1) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(canvas, mimeType, mid);
    if (!candidate) break;
    bestBlob = candidate;
    if (candidate.size > targetBytes) {
      high = mid;
    } else {
      low = mid;
    }
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return { blob: bestBlob, width: canvas.width, height: canvas.height, ext };
}

/**
 * Resize an image to target width/height.
 */
export async function resizeImage(img, { width, height, mimeType = 'image/png' }) {
  const w = Math.max(1, Math.round(Number(width) || img.naturalWidth));
  const h = Math.max(1, Math.round(Number(height) || img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await canvasToBlob(canvas, mimeType, 0.92);
  const ext = mimeType.split('/')[1] === 'jpeg' ? 'jpg' : mimeType.split('/')[1];
  return { blob, width: w, height: h, ext };
}

/**
 * Convert an image to another format (PNG, JPG, WebP).
 */
export async function convertImage(img, { mimeType = 'image/jpeg' }) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (mimeType === 'image/jpeg') {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.drawImage(img, 0, 0);

  const blob = await canvasToBlob(canvas, mimeType, 0.92);
  const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
  return { blob, width: canvas.width, height: canvas.height, ext };
}

/**
 * Rotate or flip an image.
 */
export async function transformImage(img, { rotateDeg = 0, flipH = false, flipV = false }) {
  const rad = (rotateDeg * Math.PI) / 180;
  const swap = rotateDeg % 180 !== 0;
  const w = swap ? img.naturalHeight : img.naturalWidth;
  const h = swap ? img.naturalWidth : img.naturalHeight;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.translate(w / 2, h / 2);
  ctx.rotate(rad);
  ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: w, height: h, ext: 'png' };
}

/**
 * Apply basic color/filter adjustments or watermark or strip EXIF.
 */
export async function filterOrWatermarkImage(
  img,
  { brightness = 100, contrast = 100, grayscale = 0, watermarkText = '', cropRatio = 'free' }
) {
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (cropRatio !== 'free') {
    const [rw, rh] = cropRatio.split(':').map(Number);
    const targetRatio = rw / rh;
    const currentRatio = sw / sh;
    if (currentRatio > targetRatio) {
      sw = Math.round(sh * targetRatio);
      sx = Math.round((img.naturalWidth - sw) / 2);
    } else {
      sh = Math.round(sw / targetRatio);
      sy = Math.round((img.naturalHeight - sh) / 2);
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) grayscale(${grayscale}%)`;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  ctx.filter = 'none';

  if (watermarkText.trim()) {
    const fontSize = Math.max(18, Math.round(sw * 0.045));
    ctx.font = `600 ${fontSize}px sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.textAlign = 'right';
    ctx.fillText(watermarkText.trim(), sw - fontSize * 0.6, sh - fontSize * 0.6);
  }

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: sw, height: sh, ext: 'png' };
}
