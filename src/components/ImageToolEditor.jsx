import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, Info, RotateCcw, Trash2 } from 'lucide-react';
import {
  CONVERT_IMAGE_FORMATS,
  RESIZE_UNITS,
  compressImage,
  convertImage,
  filterOrWatermarkImage,
  imageToPdf,
  loadImageFromFile,
  resizeImage,
  transformImage,
  unitToPixels,
} from '../utils/imageProcessor';
import ManualBgCanvas from './ManualBgCanvas';

const OTHER_EXPORT_FORMATS = [
  { id: 'pdf', label: 'PDF (.pdf)', ext: 'pdf' },
  { id: 'docx', label: 'Word (.doc)', ext: 'doc' },
  { id: 'html', label: 'HTML (.html)', ext: 'html' },
  { id: 'svg', label: 'SVG (.svg)', ext: 'svg' },
  { id: 'txt', label: 'Text (.txt)', ext: 'txt' },
  { id: 'base64', label: 'Base64 (.txt)', ext: 'txt' },
  { id: 'json', label: 'JSON (.json)', ext: 'json' },
  { id: 'md', label: 'Markdown (.md)', ext: 'md' },
  { id: 'csv', label: 'CSV (.csv)', ext: 'csv' },
  { id: 'ico', label: 'Icon (.ico)', ext: 'ico' },
];

const FILTER_PRESETS = [
  { id: 'vivid', label: 'Vivid', b: 108, c: 120, s: 145, h: 0, sep: 0, g: 0, inv: 0, bl: 0 },
  { id: 'noir', label: 'Noir', b: 95, c: 135, s: 0, h: 0, sep: 0, g: 100, inv: 0, bl: 0 },
  { id: 'vintage', label: 'Vintage', b: 102, c: 92, s: 80, h: 0, sep: 45, g: 0, inv: 0, bl: 0 },
  { id: 'warm', label: 'Warm', b: 105, c: 104, s: 118, h: -10, sep: 18, g: 0, inv: 0, bl: 0 },
  { id: 'cool', label: 'Cool', b: 102, c: 105, s: 110, h: 18, sep: 0, g: 0, inv: 0, bl: 0 },
  { id: 'fade', label: 'Fade', b: 112, c: 82, s: 75, h: 0, sep: 10, g: 0, inv: 0, bl: 0 },
  { id: 'dramatic', label: 'Dramatic', b: 92, c: 145, s: 115, h: 0, sep: 0, g: 0, inv: 0, bl: 0 },
  { id: 'crisp', label: 'Crisp', b: 104, c: 122, s: 112, h: 0, sep: 0, g: 0, inv: 0, bl: 0 },
  { id: 'soft', label: 'Soft', b: 108, c: 92, s: 95, h: 0, sep: 5, g: 0, inv: 0, bl: 1 },
  { id: 'retro', label: 'Retro', b: 98, c: 110, s: 130, h: 12, sep: 32, g: 0, inv: 0, bl: 0 },
];

function InfoBadge({ text }) {
  return (
    <span className="group/info relative inline-flex items-center">
      <span
        tabIndex={0}
        aria-label={text}
        className="inline-flex h-5 w-5 cursor-help items-center justify-center text-white/50 transition-colors hover:text-white focus:outline-none"
      >
        <Info className="h-3.5 w-3.5" />
      </span>
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-56 -translate-x-1/2 rounded-xl border border-white/20 bg-neutral-900/95 px-3 py-2 text-xs font-normal text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/info:opacity-100 group-focus-within/info:opacity-100">
        {text}
      </span>
    </span>
  );
}

export default function ImageToolEditor({ tool, files, onResetFile }) {
  const primaryFile = files[0];
  const [sourceInfo, setSourceInfo] = useState(null);
  const [outputInfo, setOutputInfo] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // 1. Convert
  const [targetFormat, setTargetFormat] = useState(CONVERT_IMAGE_FORMATS[0]);
  const [convertSizePreset, setConvertSizePreset] = useState('');
  const [convertCustomKb, setConvertCustomKb] = useState('70');
  // 2. Resize
  const [resizeUnit, setResizeUnit] = useState('px');
  const [resizeW, setResizeW] = useState('');
  const [resizeH, setResizeH] = useState('');
  const [resizeTargetKb, setResizeTargetKb] = useState('');
  // 3. Compress (Lossy + Lossless both support targetKb)
  const [compressMode, setCompressMode] = useState('lossy');
  const [targetKb, setTargetKb] = useState('50');
  // 4. Crop + Inner image frame
  const [cropRatio, setCropRatio] = useState('1:1');
  const [customW, setCustomW] = useState('16');
  const [customH, setCustomH] = useState('10');
  const [innerZoom, setInnerZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  // 5. Rotate & Flip
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  // 6. Remove BG (Manual Erase / Restore + Zoom)
  const [manualMode, setManualMode] = useState('erase');
  const [brushSize, setBrushSize] = useState(25);
  const [bgZoom, setBgZoom] = useState(1);
  const [bgTolerance, setBgTolerance] = useState(38);
  const [undoSignal, setUndoSignal] = useState(0);
  // 7. To Other Format
  const [otherFormat, setOtherFormat] = useState('pdf');
  const [otherTargetKb, setOtherTargetKb] = useState('100');
  // 8. Watermark
  const [watermarkType, setWatermarkType] = useState('corner');
  const [watermarkText, setWatermarkText] = useState('Filation');
  const [removeWatermark, setRemoveWatermark] = useState(false);
  // 9. Filters (20+ options)
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [hue, setHue] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [invert, setInvert] = useState(0);
  const [blur, setBlur] = useState(0);
  const [opacity, setOpacity] = useState(100);

  useEffect(() => {
    if (!primaryFile) return undefined;
    let active = true;
    let loadedUrl = null;

    loadImageFromFile(primaryFile)
      .then(({ img, url }) => {
        loadedUrl = url;
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        setSourceInfo({
          img,
          url,
          width: img.naturalWidth,
          height: img.naturalHeight,
          sizeKb: (primaryFile.size / 1024).toFixed(1),
        });
        setResizeW(String(Math.round(img.naturalWidth * 0.5)));
        setResizeH(String(Math.round(img.naturalHeight * 0.5)));
      })
      .catch(() => {});

    return () => {
      active = false;
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    };
  }, [primaryFile]);

  const runToolForImage = async (img) => {
    if (tool.id === 'img-convert') {
      const targetKb = convertSizePreset === 'custom' ? convertCustomKb : convertSizePreset;
      return convertImage(img, { mimeType: targetFormat.mime, extOverride: targetFormat.ext, targetKb });
    }
    if (tool.id === 'img-resize') {
      const pxW = unitToPixels(resizeW, resizeUnit, img.naturalWidth);
      const pxH = unitToPixels(resizeH, resizeUnit, img.naturalHeight);
      return resizeImage(img, { width: pxW, height: pxH, targetKb: resizeTargetKb });
    }
    if (tool.id === 'img-compress') {
      return compressImage(img, { targetKb, mode: compressMode });
    }
    if (tool.id === 'img-rotate') {
      return transformImage(img, { rotateDeg, flipH, flipV });
    }
    if (tool.id === 'img-crop') {
      return filterOrWatermarkImage(img, { cropRatio, customW, customH, innerZoom, panX, panY });
    }
    if (tool.id === 'img-watermark') {
      return filterOrWatermarkImage(img, { watermarkText, watermarkType, removeWatermark });
    }
    if (tool.id === 'img-filters') {
      return filterOrWatermarkImage(img, { brightness, contrast, saturate, hue, sepia, grayscale, invert, blur, opacity });
    }
    if (tool.id === 'img-to-pdf') {
      if (otherFormat === 'pdf') return imageToPdf(img, otherTargetKb);
      if (otherFormat === 'svg') return convertImage(img, { mimeType: 'image/svg+xml' });
      if (otherFormat === 'ico') return convertImage(img, { mimeType: 'image/x-icon' });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      const dataUrl = canvas.toDataURL('image/png');
      const fmtObj = OTHER_EXPORT_FORMATS.find((f) => f.id === otherFormat) || OTHER_EXPORT_FORMATS[0];
      let content = dataUrl;
      if (otherFormat === 'html' || otherFormat === 'docx') {
        content = `<!DOCTYPE html><html><body><img src="${dataUrl}" alt="${primaryFile.name}" /></body></html>`;
      } else if (otherFormat === 'md') {
        content = `![${primaryFile.name}](${dataUrl})`;
      } else if (otherFormat === 'json') {
        content = JSON.stringify({ file: primaryFile.name, width: img.naturalWidth, height: img.naturalHeight, dataUrl }, null, 2);
      } else if (otherFormat === 'csv') {
        content = `file,width,height\n"${primaryFile.name}",${img.naturalWidth},${img.naturalHeight}`;
      }
      return { blob: new Blob([content], { type: 'text/plain' }), width: img.naturalWidth, height: img.naturalHeight, ext: fmtObj.ext };
    }
    // img-exif: strip all metadata via clean canvas re-encode
    return convertImage(img, { mimeType: 'image/png', extOverride: 'png' });
  };

  useEffect(() => {
    if (!sourceInfo?.img || tool.id === 'img-bg-remove') return;
    let cancelled = false;

    const run = async () => {
      setIsProcessing(true);
      try {
        const res = await runToolForImage(sourceInfo.img);
        if (cancelled || !res?.blob) return;
        const outUrl = URL.createObjectURL(res.blob);
        setOutputInfo((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return {
            url: outUrl,
            blob: res.blob,
            width: res.width,
            height: res.height,
            sizeKb: (res.blob.size / 1024).toFixed(1),
            ext: res.ext,
          };
        });
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sourceInfo,
    tool.id,
    targetFormat,
    convertSizePreset,
    convertCustomKb,
    resizeUnit,
    resizeW,
    resizeH,
    resizeTargetKb,
    compressMode,
    targetKb,
    cropRatio,
    customW,
    customH,
    innerZoom,
    panX,
    panY,
    rotateDeg,
    flipH,
    flipV,
    otherFormat,
    otherTargetKb,
    watermarkType,
    watermarkText,
    removeWatermark,
    brightness,
    contrast,
    saturate,
    hue,
    sepia,
    grayscale,
    invert,
    blur,
    opacity,
  ]);

  const handleDownload = async () => {
    if (!outputInfo?.url) return;
    if (files.length <= 1 || tool.id === 'img-bg-remove') {
      const base = primaryFile.name.replace(/\.[^.]+$/, '');
      const a = document.createElement('a');
      a.href = outputInfo.url;
      a.download = `${base}-${tool.shortName.toLowerCase().replace(/\s+/g, '-')}.${outputInfo.ext}`;
      a.click();
      return;
    }

    // Batch process all selected files
    for (const f of files) {
      try {
        const { img, url } = await loadImageFromFile(f);
        const res = await runToolForImage(img);
        URL.revokeObjectURL(url);
        if (res?.blob) {
          const outUrl = URL.createObjectURL(res.blob);
          const base = f.name.replace(/\.[^.]+$/, '');
          const a = document.createElement('a');
          a.href = outUrl;
          a.download = `${base}-${tool.shortName.toLowerCase().replace(/\s+/g, '-')}.${res.ext}`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(outUrl), 1000);
        }
      } catch {
        // skip unreadable file
      }
    }
  };

  const applyPreset = (p) => {
    setBrightness(p.b);
    setContrast(p.c);
    setSaturate(p.s);
    setHue(p.h);
    setSepia(p.sep);
    setGrayscale(p.g);
    setInvert(p.inv);
    setBlur(p.bl);
  };

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetFile}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          >
            Change File
          </button>
          {files.length > 1 && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
              {files.length} selected
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!outputInfo || isProcessing}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {files.length > 1 ? `Download All (${files.length})` : 'Download'}
        </button>
      </div>

      {/* Center: Before -> After Preview */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4 sm:flex-row sm:gap-8">
        <div className="flex flex-col items-center gap-2">
          {sourceInfo && (
            <img
              src={sourceInfo.url}
              alt="Original"
              className="max-h-40 max-w-[38vw] rounded-xl border border-white/15 object-contain shadow-lg sm:max-h-52 sm:max-w-[260px]"
            />
          )}
          {sourceInfo && (
            <span className="text-xs text-white/70">
              {sourceInfo.width}×{sourceInfo.height} · {sourceInfo.sizeKb} KB
            </span>
          )}
        </div>

        <ArrowRight className="h-6 w-6 shrink-0 rotate-90 text-white/60 sm:rotate-0" />

        <div className="flex flex-col items-center gap-2">
          {tool.id === 'img-bg-remove' && sourceInfo?.img ? (
            <ManualBgCanvas
              img={sourceInfo.img}
              mode={manualMode}
              brushSize={brushSize}
              zoom={bgZoom}
              tolerance={bgTolerance}
              undoSignal={undoSignal}
              onChangeBlob={(blob, w, h) => {
                const url = URL.createObjectURL(blob);
                setOutputInfo((prev) => {
                  if (prev?.url) URL.revokeObjectURL(prev.url);
                  return { url, blob, width: w, height: h, sizeKb: (blob.size / 1024).toFixed(1), ext: 'png' };
                });
              }}
            />
          ) : outputInfo ? (
            ['pdf', 'doc', 'html', 'txt', 'json', 'md', 'csv'].includes(outputInfo.ext) ? (
              <div className="flex h-36 w-48 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/10 p-4 text-center shadow-lg">
                <span className="text-lg font-bold uppercase text-white">{outputInfo.ext} Ready</span>
                <span className="mt-1 text-xs text-white/70">{outputInfo.sizeKb} KB</span>
              </div>
            ) : (
              <img
                src={outputInfo.url}
                alt="Processed"
                className="max-h-40 max-w-[38vw] rounded-xl border border-white/25 object-contain shadow-lg sm:max-h-52 sm:max-w-[260px]"
              />
            )
          ) : (
            <div className="flex h-36 w-48 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs text-white/50">
              Processing…
            </div>
          )}
          {outputInfo && (
            <span className="text-xs font-medium text-white">
              {outputInfo.width}×{outputInfo.height} · {outputInfo.sizeKb} KB
            </span>
          )}
        </div>
      </div>

      {/* Bottom: Compact Simplified Tool Controls */}
      <div className="flex max-h-36 flex-wrap items-center justify-center gap-2 overflow-y-auto rounded-2xl border border-white/15 bg-black/25 px-3.5 py-2.5">
        {tool.id === 'img-convert' && (
          <>
            <InfoBadge text="Select any of the 10 output formats and an optional Target KB size." />
            {CONVERT_IMAGE_FORMATS.map((fmt) => (
              <button
                key={fmt.id}
                type="button"
                onClick={() => setTargetFormat(fmt)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  targetFormat.id === fmt.id ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {fmt.label}
              </button>
            ))}
            <select
              value={convertSizePreset}
              onChange={(e) => setConvertSizePreset(e.target.value)}
              aria-label="Optional target size"
              className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
            >
              <option value="">Target Size: Original</option>
              <option value="15">15 KB</option>
              <option value="30">30 KB</option>
              <option value="50">50 KB</option>
              <option value="70">70 KB</option>
              <option value="100">100 KB</option>
              <option value="200">200 KB</option>
              <option value="500">500 KB</option>
              <option value="custom">Custom KB</option>
            </select>
            {convertSizePreset === 'custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="decimal"
                  value={convertCustomKb}
                  onChange={(e) => setConvertCustomKb(e.target.value)}
                  aria-label="Custom target KB"
                  className="no-spinners w-16 rounded-lg border border-white/20 bg-black/30 px-2 py-1 text-center text-xs text-white outline-none"
                />
                <span className="text-xs text-white/60">KB</span>
              </div>
            )}
          </>
        )}

        {tool.id === 'img-resize' && (
          <>
            <InfoBadge text="Resize by any of 10 measurement units, OR enter a Target KB size." />
            <select
              value={resizeUnit}
              onChange={(e) => setResizeUnit(e.target.value)}
              aria-label="Resize unit"
              className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1.5 text-xs text-white outline-none"
            >
              {RESIZE_UNITS.map((u) => (
                <option key={u.id} value={u.id}>{u.label}</option>
              ))}
            </select>
            <input
              type="text"
              inputMode="decimal"
              value={resizeW}
              onChange={(e) => { setResizeTargetKb(''); setResizeW(e.target.value); }}
              aria-label="Width"
              className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
            />
            <span className="text-xs text-white/50">×</span>
            <input
              type="text"
              inputMode="decimal"
              value={resizeH}
              onChange={(e) => { setResizeTargetKb(''); setResizeH(e.target.value); }}
              aria-label="Height"
              className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
            />
            <span className="px-1 text-[11px] font-bold uppercase text-white/45">OR</span>
            <input
              type="text"
              inputMode="decimal"
              value={resizeTargetKb}
              onChange={(e) => setResizeTargetKb(e.target.value)}
              placeholder="Target KB"
              aria-label="Target KB"
              className="no-spinners w-24 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white placeholder-white/40 outline-none"
            />
          </>
        )}

        {tool.id === 'img-compress' && (
          <>
            <InfoBadge text="Both Lossy and Lossless compress to your exact Target KB size." />
            {['lossy', 'lossless'].map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCompressMode(mode)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${
                  compressMode === mode ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {mode}
              </button>
            ))}
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                value={targetKb}
                onChange={(e) => setTargetKb(e.target.value)}
                aria-label="Target KB"
                className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
              />
              <span className="text-xs text-white/60">KB</span>
            </div>
          </>
        )}

        {tool.id === 'img-crop' && (
          <>
            <InfoBadge text="Choose an aspect ratio or Free custom ratio, then zoom & pan the inner image without distortion." />
            {['1:1', '16:9', '4:3', 'free', 'custom'].map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setCropRatio(ratio)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase ${
                  cropRatio === ratio ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {ratio}
              </button>
            ))}
            {cropRatio === 'custom' && (
              <div className="flex items-center gap-1">
                <input
                  type="text"
                  inputMode="numeric"
                  value={customW}
                  onChange={(e) => setCustomW(e.target.value)}
                  className="no-spinners w-12 rounded-lg border border-white/20 bg-black/30 px-1.5 py-1 text-center text-xs text-white outline-none"
                />
                <span className="text-xs text-white/50">:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={customH}
                  onChange={(e) => setCustomH(e.target.value)}
                  className="no-spinners w-12 rounded-lg border border-white/20 bg-black/30 px-1.5 py-1 text-center text-xs text-white outline-none"
                />
              </div>
            )}
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>Zoom</span>
              <input type="range" min="1" max="2.5" step="0.05" value={innerZoom} onChange={(e) => setInnerZoom(Number(e.target.value))} className="w-16 accent-white" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>X</span>
              <input type="range" min="-50" max="50" value={panX} onChange={(e) => setPanX(Number(e.target.value))} className="w-14 accent-white" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>Y</span>
              <input type="range" min="-50" max="50" value={panY} onChange={(e) => setPanY(Number(e.target.value))} className="w-14 accent-white" />
            </label>
          </>
        )}

        {tool.id === 'img-rotate' && (
          <>
            <InfoBadge text="Drag the angle slider for any exact rotation, or use 90° and Flip controls." />
            <label className="flex items-center gap-2 text-xs text-white/80">
              <span>{rotateDeg}°</span>
              <input
                type="range"
                min="-180"
                max="180"
                value={rotateDeg}
                onChange={(e) => setRotateDeg(Number(e.target.value))}
                className="w-32 accent-white"
              />
            </label>
            <button
              type="button"
              onClick={() => setRotateDeg((d) => ((d + 90 + 180) % 360) - 180)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              90°
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${flipH ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
            >
              Flip H
            </button>
            <button
              type="button"
              onClick={() => setFlipV((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${flipV ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
            >
              Flip V
            </button>
          </>
        )}

        {tool.id === 'img-bg-remove' && (
          <>
            <InfoBadge text="Use Manual Erase or Restore brush directly on the preview, Undo strokes, and Zoom in for precision." />
            <select
              value={manualMode}
              onChange={(e) => setManualMode(e.target.value)}
              aria-label="Manual mode"
              className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1.5 text-xs text-white outline-none"
            >
              <option value="erase">Manual: Erase</option>
              <option value="restore">Manual: Restore</option>
            </select>
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>Brush</span>
              <input type="range" min="5" max="80" value={brushSize} onChange={(e) => setBrushSize(Number(e.target.value))} className="w-16 accent-white" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>Zoom</span>
              <input type="range" min="1" max="3.5" step="0.25" value={bgZoom} onChange={(e) => setBgZoom(Number(e.target.value))} className="w-16 accent-white" />
            </label>
            <label className="flex items-center gap-1.5 text-xs text-white/75">
              <span>Auto</span>
              <input type="range" min="10" max="100" value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-16 accent-white" />
            </label>
            <button
              type="button"
              onClick={() => setUndoSignal((n) => n + 1)}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Undo
            </button>
          </>
        )}

        {tool.id === 'img-to-pdf' && (
          <>
            <InfoBadge text="Export to PDF, Word, HTML, SVG, Base64, JSON, Markdown, CSV, or ICO with Target KB control for PDF." />
            <select
              value={otherFormat}
              onChange={(e) => setOtherFormat(e.target.value)}
              aria-label="Target format"
              className="rounded-lg border border-white/20 bg-neutral-900 px-3 py-1.5 text-xs text-white outline-none"
            >
              {OTHER_EXPORT_FORMATS.map((f) => (
                <option key={f.id} value={f.id}>{f.label}</option>
              ))}
            </select>
            {otherFormat === 'pdf' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={otherTargetKb}
                  onChange={(e) => setOtherTargetKb(e.target.value)}
                  placeholder="Target KB"
                  aria-label="Target KB"
                  className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
                />
                <span className="text-xs text-white/60">KB</span>
              </div>
            )}
          </>
        )}

        {tool.id === 'img-watermark' && (
          <>
            <InfoBadge text="Choose a watermark layout to stamp, or press Delete Watermark to strip watermarks." />
            <select
              value={watermarkType}
              onChange={(e) => { setRemoveWatermark(false); setWatermarkType(e.target.value); }}
              aria-label="Watermark type"
              className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1.5 text-xs text-white outline-none"
            >
              <option value="corner">Corner Stamp</option>
              <option value="tiled">Tiled Grid</option>
              <option value="diagonal">Diagonal Banner</option>
              <option value="center">Center Badge</option>
              <option value="bar">Bottom Bar</option>
            </select>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => { setRemoveWatermark(false); setWatermarkText(e.target.value); }}
              placeholder="Watermark text"
              className="w-36 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white outline-none"
            />
            <button
              type="button"
              onClick={() => setRemoveWatermark((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                removeWatermark ? 'bg-red-500 text-white' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete Watermark
            </button>
          </>
        )}

        {tool.id === 'img-filters' && (
          <div className="flex w-full flex-col gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              <InfoBadge text="20 filter controls & 1-click presets." />
              {[
                { label: 'Bright', val: brightness, set: setBrightness, min: 40, max: 180 },
                { label: 'Contrast', val: contrast, set: setContrast, min: 40, max: 180 },
                { label: 'Saturate', val: saturate, set: setSaturate, min: 0, max: 200 },
                { label: 'Hue', val: hue, set: setHue, min: -180, max: 180 },
                { label: 'Sepia', val: sepia, set: setSepia, min: 0, max: 100 },
                { label: 'Gray', val: grayscale, set: setGrayscale, min: 0, max: 100 },
                { label: 'Invert', val: invert, set: setInvert, min: 0, max: 100 },
                { label: 'Blur', val: blur, set: setBlur, min: 0, max: 8 },
                { label: 'Opacity', val: opacity, set: setOpacity, min: 20, max: 100 },
              ].map((s) => (
                <label key={s.label} className="flex items-center gap-1 text-[11px] text-white/75">
                  <span>{s.label}</span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={s.val}
                    onChange={(e) => s.set(Number(e.target.value))}
                    className="w-14 accent-white"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => applyPreset({ b: 100, c: 100, s: 100, h: 0, sep: 0, g: 0, inv: 0, bl: 0 })}
                className="rounded-lg bg-white/10 px-2 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
              >
                Reset
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {FILTER_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p)}
                  className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/85 hover:bg-white/25"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {tool.id === 'img-exif' && (
          <div className="flex items-center gap-2 text-xs text-white/80">
            <InfoBadge text="All EXIF, GPS location, camera model, and timestamp metadata have been stripped." />
            <span>EXIF, GPS &amp; Camera Metadata Stripped</span>
          </div>
        )}
      </div>
    </div>
  );
}
