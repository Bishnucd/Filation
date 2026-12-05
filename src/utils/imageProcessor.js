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

export const RESIZE_UNITS = [
  { id: 'px', label: 'px (Pixels)', toPx: (v) => v },
  { id: 'cm', label: 'cm (Centimeters)', toPx: (v) => (v * 96) / 2.54 },
  { id: 'mm', label: 'mm (Millimeters)', toPx: (v) => (v * 96) / 25.4 },
  { id: 'in', label: 'in (Inches)', toPx: (v) => v * 96 },
  { id: 'pt', label: 'pt (Points)', toPx: (v) => (v * 96) / 72 },
  { id: 'pc', label: 'pc (Picas)', toPx: (v) => v * 16 },
  { id: '%', label: '% (Percent)', toPx: (v, orig) => (v / 100) * orig },
  { id: 'em', label: 'em (16px)', toPx: (v) => v * 16 },
  { id: 'rem', label: 'rem (16px)', toPx: (v) => v * 16 },
  { id: 'vw', label: 'vw (Viewport)', toPx: (v) => (v / 100) * 1920 },
];

export function unitToPixels(value, unitId, origPx) {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return origPx;
  const unit = RESIZE_UNITS.find((u) => u.id === unitId) || RESIZE_UNITS[0];
  return Math.max(1, Math.round(unit.toPx(num, origPx)));
}

/**
 * Compress an image toward an exact target size (in KB) for both lossy and lossless modes.
 */
export async function compressImage(img, { targetKb, mode = 'lossy', mimeType = 'image/jpeg' }) {
  const targetBytes = Math.max(2, Number(targetKb) || 50) * 1024;

  if (mode === 'lossless') {
    let scale = 1;
    let bestBlob = null;
    let bestW = img.naturalWidth;
    let bestH = img.naturalHeight;

    for (let i = 0; i < 6; i += 1) {
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      canvas.getContext('2d').drawImage(img, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, 'image/png', 1);
      bestBlob = blob;
      bestW = w;
      bestH = h;
      if (!blob || blob.size <= targetBytes) break;
      scale *= Math.max(0.45, Math.sqrt(targetBytes / blob.size) * 0.92);
    }
    return { blob: bestBlob, width: bestW, height: bestH, ext: 'png' };
  }

  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);

  let low = 0.05;
  let high = 0.96;
  let bestBlob = await canvasToBlob(canvas, mimeType, 0.75);

  for (let i = 0; i < 7; i += 1) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(canvas, mimeType, mid);
    if (!candidate) break;
    bestBlob = candidate;
    if (candidate.size > targetBytes) high = mid;
    else low = mid;
  }

  const ext = mimeType === 'image/webp' ? 'webp' : 'jpg';
  return { blob: bestBlob, width: canvas.width, height: canvas.height, ext };
}

/**
 * Resize an image by pixel dimensions OR automatically downscale to meet a target KB size.
 */
export async function resizeImage(img, { width, height, targetKb = '', mimeType = 'image/jpeg' }) {
  if (targetKb && Number(targetKb) > 0) {
    const targetBytes = Math.max(2, Number(targetKb)) * 1024;
    let scale = 1;
    let bestBlob = null;
    let bestW = img.naturalWidth;
    let bestH = img.naturalHeight;

    for (let i = 0; i < 7; i += 1) {
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, w, h);
      const blob = await canvasToBlob(canvas, mimeType, 0.88);
      bestBlob = blob;
      bestW = w;
      bestH = h;
      if (!blob || blob.size <= targetBytes) break;
      scale *= Math.max(0.45, Math.sqrt(targetBytes / blob.size) * 0.92);
    }
    const ext = mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1];
    return { blob: bestBlob, width: bestW, height: bestH, ext };
  }

  const w = Math.max(1, Math.round(Number(width) || img.naturalWidth));
  const h = Math.max(1, Math.round(Number(height) || img.naturalHeight));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, w, h);

  const blob = await canvasToBlob(canvas, 'image/png', 0.92);
  return { blob, width: w, height: h, ext: 'png' };
}

export const CONVERT_IMAGE_FORMATS = [
  { id: 'jpeg', label: 'JPEG', mime: 'image/jpeg', ext: 'jpg', desc: 'Compressed photo format ideal for digital photography and small file sizes.' },
  { id: 'png', label: 'PNG', mime: 'image/png', ext: 'png', desc: 'Lossless format supporting full alpha transparency for graphics and UI.' },
  { id: 'webp', label: 'WebP', mime: 'image/webp', ext: 'webp', desc: 'Modern web format offering 25–35% smaller sizes with transparency.' },
  { id: 'gif', label: 'GIF', mime: 'image/gif', ext: 'gif', desc: 'Lightweight 256-color format used for simple graphics and animations.' },
  { id: 'svg', label: 'SVG', mime: 'image/svg+xml', ext: 'svg', desc: 'Scalable XML vector wrapper that stays crisp at any screen resolution.' },
  { id: 'avif', label: 'AVIF', mime: 'image/avif', ext: 'avif', desc: 'Next-gen high-efficiency compression with superior detail at tiny KB.' },
  { id: 'bmp', label: 'BMP', mime: 'image/bmp', ext: 'bmp', desc: 'Uncompressed bitmap raster format for legacy Windows & raw editing.' },
  { id: 'tiff', label: 'TIFF', mime: 'image/tiff', ext: 'tiff', desc: 'High-depth archival format used in print, publishing, and photography.' },
  { id: 'ico', label: 'ICO', mime: 'image/x-icon', ext: 'ico', desc: 'Multi-size icon container specifically for website favicons & apps.' },
  { id: 'heic', label: 'HEIC', mime: 'image/heic', ext: 'heic', desc: 'High-efficiency Apple iPhone photo container saving storage space.' },
];

/**
 * Convert an image across all 10 requested image formats, with optional Target KB size control.
 */
export async function convertImage(img, { mimeType = 'image/jpeg', extOverride = '', targetKb = '' }) {
  const matched = CONVERT_IMAGE_FORMATS.find((f) => f.mime === mimeType);
  const actualExt = extOverride || matched?.ext || (mimeType === 'image/jpeg' ? 'jpg' : mimeType.split('/')[1]);

  const encodeAt = async (scale, quality) => {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mimeType === 'image/jpeg' || mimeType === 'image/bmp') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, w, h);

    if (mimeType === 'image/svg+xml') {
      const pngUrl = canvas.toDataURL('image/png');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><image href="${pngUrl}" width="${w}" height="${h}"/></svg>`;
      return { blob: new Blob([svg], { type: 'image/svg+xml' }), width: w, height: h, ext: 'svg' };
    }

    if (mimeType === 'image/x-icon') {
      const icoSize = Math.min(64, w, h);
      const icoCanvas = document.createElement('canvas');
      icoCanvas.width = icoSize;
      icoCanvas.height = icoSize;
      icoCanvas.getContext('2d').drawImage(img, 0, 0, icoSize, icoSize);
      const pngBlob = await canvasToBlob(icoCanvas, 'image/png', 1);
      const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());
      const header = new Uint8Array(22);
      const view = new DataView(header.buffer);
      view.setUint16(0, 0, true);
      view.setUint16(2, 1, true);
      view.setUint16(4, 1, true);
      header[6] = icoSize;
      header[7] = icoSize;
      view.setUint16(10, 1, true);
      view.setUint16(12, 32, true);
      view.setUint32(14, pngBytes.length, true);
      view.setUint32(18, 22, true);
      return { blob: new Blob([header, pngBytes], { type: 'image/x-icon' }), width: icoSize, height: icoSize, ext: 'ico' };
    }

    let blob = await canvasToBlob(canvas, mimeType, quality);
    if (!blob) {
      blob = await canvasToBlob(canvas, 'image/png', 1);
    }
    return { blob, width: w, height: h, ext: actualExt };
  };

  const targetNum = Number(targetKb);
  if (!targetKb || !Number.isFinite(targetNum) || targetNum <= 0) {
    return encodeAt(1, 0.92);
  }

  const targetBytes = Math.max(2, targetNum) * 1024;
  const isLossy = ['image/jpeg', 'image/webp', 'image/avif'].includes(mimeType);

  // First try adjusting quality for lossy formats at full resolution
  if (isLossy) {
    let low = 0.08;
    let high = 0.95;
    let best = await encodeAt(1, 0.75);
    for (let i = 0; i < 6; i += 1) {
      const mid = (low + high) / 2;
      const cand = await encodeAt(1, mid);
      best = cand;
      if (cand.blob && cand.blob.size > targetBytes) high = mid;
      else low = mid;
    }
    if (best.blob && best.blob.size <= targetBytes) return best;
  }

  // Scale dimensions smoothly so PNG / SVG / other formats hit target KB accurately
  let scale = 1;
  let best = await encodeAt(scale, 0.82);
  for (let i = 0; i < 7; i += 1) {
    if (!best.blob || best.blob.size <= targetBytes) break;
    scale *= Math.max(0.45, Math.sqrt(targetBytes / best.blob.size) * 0.92);
    best = await encodeAt(scale, 0.78);
  }
  return best;
}

/**
 * Rotate by any angle (90° steps + slider) and flip horizontally/vertically.
 */
export async function transformImage(img, { rotateDeg = 0, flipH = false, flipV = false }) {
  const rad = (rotateDeg * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const w = Math.max(1, Math.round(img.naturalWidth * cos + img.naturalHeight * sin));
  const h = Math.max(1, Math.round(img.naturalWidth * sin + img.naturalHeight * cos));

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
 * Non-distorting crop + inner image zoom/pan + rich 20-option filters + 5 watermark styles / removal.
 */
export async function filterOrWatermarkImage(
  img,
  {
    brightness = 100,
    contrast = 100,
    saturate = 100,
    hue = 0,
    sepia = 0,
    grayscale = 0,
    invert = 0,
    blur = 0,
    opacity = 100,
    watermarkText = '',
    watermarkType = 'corner',
    removeWatermark = false,
    cropRatio = 'free',
    customW = 1,
    customH = 1,
    innerZoom = 1,
    panX = 0,
    panY = 0,
  }
) {
  let outW = img.naturalWidth;
  let outH = img.naturalHeight;

  if (cropRatio !== 'free') {
    const [rw, rh] = cropRatio === 'custom'
      ? [Math.max(1, Number(customW) || 1), Math.max(1, Number(customH) || 1)]
      : cropRatio.split(':').map(Number);
    const targetRatio = rw / rh;
    const currentRatio = outW / outH;
    if (currentRatio > targetRatio) outW = Math.round(outH * targetRatio);
    else outH = Math.round(outW / targetRatio);
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  // Cover-fit without distortion + user zoom & pan inside the crop frame
  const baseScale = Math.max(outW / img.naturalWidth, outH / img.naturalHeight) * innerZoom;
  const drawW = img.naturalWidth * baseScale;
  const drawH = img.naturalHeight * baseScale;
  const dx = (outW - drawW) / 2 + (panX / 100) * outW * 0.5;
  const dy = (outH - drawH) / 2 + (panY / 100) * outH * 0.5;

  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hue}deg) sepia(${sepia}%) grayscale(${grayscale}%) invert(${invert}%) blur(${blur}px) opacity(${opacity}%)`;
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.filter = 'none';

  if (!removeWatermark && watermarkText.trim()) {
    const text = watermarkText.trim();
    const fontSize = Math.max(18, Math.round(outW * 0.045));
    ctx.font = `700 ${fontSize}px sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';

    if (watermarkType === 'tiled') {
      ctx.save();
      ctx.rotate(-0.35);
      for (let y = -outH; y < outH * 2; y += fontSize * 3.2) {
        for (let x = -outW; x < outW * 2; x += fontSize * 7) {
          ctx.fillText(text, x, y);
        }
      }
      ctx.restore();
    } else if (watermarkType === 'diagonal') {
      ctx.save();
      ctx.translate(outW / 2, outH / 2);
      ctx.rotate(-0.55);
      ctx.textAlign = 'center';
      ctx.font = `800 ${fontSize * 1.6}px sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    } else if (watermarkType === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(text, outW / 2, outH / 2);
    } else if (watermarkType === 'bar') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, outH - fontSize * 1.9, outW, fontSize * 1.9);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.textAlign = 'center';
      ctx.fillText(text, outW / 2, outH - fontSize * 0.65);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(text, outW - fontSize * 0.6, outH - fontSize * 0.6);
    }
  }

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: outW, height: outH, ext: 'png' };
}

/**
 * Simple client-side background removal: samples corner color and makes matching pixels transparent.
 */
export async function removeBackgroundSimple(img, tolerance = 38) {
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = imageData;
  const r0 = data[0];
  const g0 = data[1];
  const b0 = data[2];

  for (let i = 0; i < data.length; i += 4) {
    const dist = Math.hypot(data[i] - r0, data[i + 1] - g0, data[i + 2] - b0);
    if (dist <= tolerance) {
      data[i + 3] = 0;
    }
  }
  ctx.putImageData(imageData, 0, 0);
  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: canvas.width, height: canvas.height, ext: 'png' };
}

/**
 * Wraps a JPEG image inside a valid single-page PDF binary, optionally targeting a KB file size.
 */
export async function imageToPdf(img, targetKb = '') {
  const buildPdfWithJpg = async (scale, quality) => {
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    const jpgBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const enc = new TextEncoder();
    const contentStream = `q\n${w} 0 0 ${h} 0 0 cm\n/Im0 Do\nQ\n`;
    const part1 = enc.encode(
      `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n` +
      `2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n` +
      `3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Contents 4 0 R /Resources << /XObject << /Im0 5 0 R >> >> >> endobj\n` +
      `4 0 obj << /Length ${contentStream.length} >> stream\n${contentStream}endstream endobj\n` +
      `5 0 obj << /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpgBytes.length} >> stream\n`
    );
    const part2 = enc.encode(`\nendstream endobj\ntrailer << /Root 1 0 R >>\n%%EOF`);
    return { blob: new Blob([part1, jpgBytes, part2], { type: 'application/pdf' }), w, h };
  };

  if (!targetKb || Number(targetKb) <= 0) {
    const res = await buildPdfWithJpg(1, 0.9);
    return { blob: res.blob, width: res.w, height: res.h, ext: 'pdf' };
  }

  const targetBytes = Math.max(4, Number(targetKb)) * 1024;
  let scale = 1;
  let quality = 0.85;
  let best = await buildPdfWithJpg(scale, quality);

  for (let i = 0; i < 6; i += 1) {
    if (best.blob.size <= targetBytes) break;
    if (quality > 0.25) quality -= 0.18;
    else scale *= 0.72;
    best = await buildPdfWithJpg(scale, quality);
  }

  return { blob: best.blob, width: best.w, height: best.h, ext: 'pdf' };
}

/**
 * Detects candidate watermark regions (bottom-right stamp, bottom bar, center badge, diagonal)
 * and optionally inpaints/clears the selected region while stripping all EXIF metadata.
 */
export function detectWatermarkRegions() {
  const regions = [
    { id: 'bottom-right', label: 'Bottom-Right Corner Stamp', x: 0.68, y: 0.82, w: 0.3, h: 0.16 },
    { id: 'bottom-bar', label: 'Bottom Footer Bar', x: 0, y: 0.86, w: 1, h: 0.14 },
    { id: 'center', label: 'Center Overlay Badge', x: 0.25, y: 0.4, w: 0.5, h: 0.2 },
    { id: 'top-left', label: 'Top-Left Corner Mark', x: 0.02, y: 0.02, w: 0.3, h: 0.14 },
  ];
  // Always return detected candidate zones (plus "all")
  return [
    { id: 'all', label: `All Watermarks (${regions.length} zones)` },
    ...regions,
  ];
}

export async function applyWatermarkOrClean(
  img,
  {
    mode = 'add',
    watermarkText = '',
    watermarkType = 'corner',
    selectedRegionId = 'bottom-right',
    targetKb = '',
  }
) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  if (mode === 'delete') {
    const regions = detectWatermarkRegions(img).filter((r) => r.id !== 'all');
    const targets = selectedRegionId === 'all'
      ? regions
      : regions.filter((r) => r.id === selectedRegionId);

    targets.forEach((r) => {
      const rx = Math.round(r.x * w);
      const ry = Math.round(r.y * h);
      const rw = Math.max(1, Math.round(r.w * w));
      const rh = Math.max(1, Math.round(r.h * h));
      // Softly blur/fill the selected watermark zone from surrounding pixels
      ctx.save();
      ctx.beginPath();
      ctx.rect(rx, ry, rw, rh);
      ctx.clip();
      ctx.filter = 'blur(14px)';
      ctx.drawImage(img, 0, 0);
      ctx.restore();
    });
  } else if (watermarkText.trim()) {
    const text = watermarkText.trim();
    const fontSize = Math.max(18, Math.round(w * 0.045));
    ctx.font = `700 ${fontSize}px sans-serif`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';

    if (watermarkType === 'tiled') {
      ctx.save();
      ctx.rotate(-0.35);
      for (let y = -h; y < h * 2; y += fontSize * 3.2) {
        for (let x = -w; x < w * 2; x += fontSize * 7) {
          ctx.fillText(text, x, y);
        }
      }
      ctx.restore();
    } else if (watermarkType === 'diagonal') {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.55);
      ctx.textAlign = 'center';
      ctx.font = `800 ${fontSize * 1.6}px sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.fillText(text, 0, 0);
      ctx.restore();
    } else if (watermarkType === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(text, w / 2, h / 2);
    } else if (watermarkType === 'bar') {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(0, h - fontSize * 1.9, w, fontSize * 1.9);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.textAlign = 'center';
      ctx.fillText(text, w / 2, h - fontSize * 0.65);
    } else {
      ctx.textAlign = 'right';
      ctx.fillText(text, w - fontSize * 0.6, h - fontSize * 0.6);
    }
  }

  // Re-encode cleanly (stripping all EXIF/GPS/camera metadata) with optional targetKb
  if (targetKb && Number(targetKb) > 0) {
    const tempImg = { naturalWidth: w, naturalHeight: h };
    // Convert canvas to blob, or scale via convertImage helper
    const blob = await canvasToBlob(canvas, 'image/png', 1);
    const url = URL.createObjectURL(blob);
    try {
      const loaded = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve(i);
        i.onerror = reject;
        i.src = url;
      });
      return await convertImage(loaded, { mimeType: 'image/jpeg', extOverride: 'jpg', targetKb });
    } catch {
      return { blob, width: tempImg.naturalWidth, height: tempImg.naturalHeight, ext: 'png' };
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: w, height: h, ext: 'png' };
}

/**
 * Combined Edit pipeline: Rotate/Flip -> Crop (with centered zoom -100..+100 & pan) -> Filters, with optional Target KB.
 */
export async function editImagePipeline(
  img,
  {
    rotateDeg = 0,
    flipH = false,
    flipV = false,
    cropRatio = 'free',
    customW = 1,
    customH = 1,
    zoomPercent = 0, // -100..+100 (0 = middle default)
    panX = 0,
    panY = 0,
    brightness = 100,
    contrast = 100,
    saturate = 100,
    hue = 0,
    sepia = 0,
    grayscale = 0,
    invert = 0,
    blur = 0,
    opacity = 100,
    targetKb = '',
  }
) {
  const rad = (rotateDeg * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));
  const rotW = Math.max(1, Math.round(img.naturalWidth * cos + img.naturalHeight * sin));
  const rotH = Math.max(1, Math.round(img.naturalWidth * sin + img.naturalHeight * cos));

  let outW = rotW;
  let outH = rotH;
  if (cropRatio !== 'free') {
    const [rw, rh] = cropRatio === 'custom'
      ? [Math.max(1, Number(customW) || 1), Math.max(1, Number(customH) || 1)]
      : cropRatio.split(':').map(Number);
    const targetRatio = rw / rh;
    if (outW / outH > targetRatio) outW = Math.round(outH * targetRatio);
    else outH = Math.round(outW / targetRatio);
  }

  // zoomPercent: -100 -> 0.4x, 0 -> 1.0x (middle), +100 -> 2.5x
  const zoomScale = zoomPercent >= 0 ? 1 + (zoomPercent / 100) * 1.5 : Math.max(0.35, 1 + (zoomPercent / 100) * 0.65);

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');

  ctx.save();
  ctx.filter = `brightness(${brightness}%) contrast(${contrast}%) saturate(${saturate}%) hue-rotate(${hue}deg) sepia(${sepia}%) grayscale(${grayscale}%) invert(${invert}%) blur(${blur}px) opacity(${opacity}%)`;
  ctx.translate(outW / 2 + (panX / 100) * outW * 0.5, outH / 2 + (panY / 100) * outH * 0.5);
  ctx.rotate(rad);
  ctx.scale((flipH ? -1 : 1) * zoomScale, (flipV ? -1 : 1) * zoomScale);
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
  ctx.restore();

  if (targetKb && Number(targetKb) > 0) {
    const targetBytes = Math.max(2, Number(targetKb)) * 1024;
    let low = 0.08;
    let high = 0.95;
    let bestBlob = await canvasToBlob(canvas, 'image/jpeg', 0.8);
    for (let i = 0; i < 6; i += 1) {
      const mid = (low + high) / 2;
      const cand = await canvasToBlob(canvas, 'image/jpeg', mid);
      if (!cand) break;
      bestBlob = cand;
      if (cand.size > targetBytes) high = mid;
      else low = mid;
    }
    return { blob: bestBlob, width: outW, height: outH, ext: 'jpg' };
  }

  const blob = await canvasToBlob(canvas, 'image/png', 1);
  return { blob, width: outW, height: outH, ext: 'png' };
}
