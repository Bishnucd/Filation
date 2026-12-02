import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, Info } from 'lucide-react';
import {
  compressImage,
  convertImage,
  filterOrWatermarkImage,
  imageToPdf,
  loadImageFromFile,
  removeBackgroundSimple,
  resizeImage,
  transformImage,
} from '../utils/imageProcessor';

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
      <span className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-52 -translate-x-1/2 rounded-xl border border-white/20 bg-neutral-900/95 px-3 py-2 text-xs font-normal text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/info:opacity-100 group-focus-within/info:opacity-100">
        {text}
      </span>
    </span>
  );
}

export default function ImageToolEditor({ tool, file, onResetFile }) {
  const [sourceInfo, setSourceInfo] = useState(null);
  const [outputInfo, setOutputInfo] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);

  // Tool control states
  const [targetFormat, setTargetFormat] = useState('image/jpeg');
  const [resizeW, setResizeW] = useState('');
  const [resizeH, setResizeH] = useState('');
  const [compressMode, setCompressMode] = useState('lossy');
  const [targetKb, setTargetKb] = useState('50');
  const [cropRatio, setCropRatio] = useState('1:1');
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [watermarkText, setWatermarkText] = useState('Filation');
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [grayscale, setGrayscale] = useState(0);

  useEffect(() => {
    let active = true;
    let loadedUrl = null;

    loadImageFromFile(file)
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
          sizeKb: (file.size / 1024).toFixed(1),
        });
        setResizeW(String(Math.round(img.naturalWidth * 0.5)));
        setResizeH(String(Math.round(img.naturalHeight * 0.5)));
      })
      .catch(() => {});

    return () => {
      active = false;
      if (loadedUrl) URL.revokeObjectURL(loadedUrl);
    };
  }, [file]);

  useEffect(() => {
    if (!sourceInfo?.img) return;
    let cancelled = false;
    let outUrl = null;

    const run = async () => {
      setIsProcessing(true);
      try {
        let res;
        if (tool.id === 'img-convert') {
          res = await convertImage(sourceInfo.img, { mimeType: targetFormat });
        } else if (tool.id === 'img-resize') {
          res = await resizeImage(sourceInfo.img, { width: resizeW, height: resizeH });
        } else if (tool.id === 'img-compress') {
          res = await compressImage(sourceInfo.img, { targetKb, mode: compressMode });
        } else if (tool.id === 'img-rotate') {
          res = await transformImage(sourceInfo.img, { rotateDeg, flipH, flipV });
        } else if (tool.id === 'img-crop') {
          res = await filterOrWatermarkImage(sourceInfo.img, { cropRatio });
        } else if (tool.id === 'img-watermark') {
          res = await filterOrWatermarkImage(sourceInfo.img, { watermarkText });
        } else if (tool.id === 'img-filters') {
          res = await filterOrWatermarkImage(sourceInfo.img, { brightness, contrast, grayscale });
        } else if (tool.id === 'img-bg-remove') {
          res = await removeBackgroundSimple(sourceInfo.img);
        } else if (tool.id === 'img-to-pdf') {
          res = await imageToPdf(sourceInfo.img);
        } else {
          // Strip EXIF / clean re-encode
          res = await convertImage(sourceInfo.img, { mimeType: 'image/png' });
        }

        if (cancelled || !res?.blob) return;
        outUrl = URL.createObjectURL(res.blob);
        setOutputInfo((prev) => {
          if (prev?.url) URL.revokeObjectURL(prev.url);
          return {
            url: outUrl,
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
  }, [
    sourceInfo,
    tool.id,
    targetFormat,
    resizeW,
    resizeH,
    compressMode,
    targetKb,
    cropRatio,
    rotateDeg,
    flipH,
    flipV,
    watermarkText,
    brightness,
    contrast,
    grayscale,
  ]);

  const handleDownload = () => {
    if (!outputInfo?.url) return;
    const base = file.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = outputInfo.url;
    a.download = `${base}-${tool.shortName.toLowerCase().replace(/\s+/g, '-')}.${outputInfo.ext}`;
    a.click();
  };

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      {/* Top Action Bar: Replace & Download */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onResetFile}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/15 hover:text-white"
        >
          Change File
        </button>

        <button
          type="button"
          onClick={handleDownload}
          disabled={!outputInfo || isProcessing}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Download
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
          {outputInfo ? (
            outputInfo.ext === 'pdf' ? (
              <div className="flex h-36 w-48 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/10 p-4 text-center shadow-lg">
                <span className="text-lg font-bold text-white">PDF Ready</span>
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

      {/* Bottom: Simplified Tool Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
        {tool.id === 'img-convert' && (
          <>
            <InfoBadge text="Select the output image format to convert into." />
            {[
              { mime: 'image/jpeg', label: 'JPG' },
              { mime: 'image/png', label: 'PNG' },
              { mime: 'image/webp', label: 'WebP' },
              { mime: 'image/avif', label: 'AVIF' },
              { mime: 'image/gif', label: 'GIF' },
              { mime: 'image/bmp', label: 'BMP' },
              { mime: 'image/x-icon', label: 'ICO' },
              { mime: 'image/svg+xml', label: 'SVG' },
            ].map(({ mime, label }) => (
              <button
                key={mime}
                type="button"
                onClick={() => setTargetFormat(mime)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  targetFormat === mime ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {label}
              </button>
            ))}
          </>
        )}

        {tool.id === 'img-resize' && (
          <>
            <InfoBadge text="Enter exact target width and height in pixels." />
            <input
              type="number"
              min="1"
              value={resizeW}
              onChange={(e) => setResizeW(e.target.value)}
              aria-label="Width"
              className="w-24 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-center text-xs text-white outline-none"
            />
            <span className="text-xs text-white/50">×</span>
            <input
              type="number"
              min="1"
              value={resizeH}
              onChange={(e) => setResizeH(e.target.value)}
              aria-label="Height"
              className="w-24 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-center text-xs text-white outline-none"
            />
          </>
        )}

        {tool.id === 'img-compress' && (
          <>
            <InfoBadge text="Lossy targets your exact KB size; Lossless keeps full pixel fidelity as PNG." />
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
            {compressMode === 'lossy' && (
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="2"
                  value={targetKb}
                  onChange={(e) => setTargetKb(e.target.value)}
                  aria-label="Target KB"
                  className="w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
                />
                <span className="text-xs text-white/60">KB</span>
              </div>
            )}
          </>
        )}

        {tool.id === 'img-crop' && (
          <>
            <InfoBadge text="Choose an aspect ratio to center-crop your image." />
            {['1:1', '16:9', '4:3', 'free'].map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setCropRatio(ratio)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase transition-colors ${
                  cropRatio === ratio ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                }`}
              >
                {ratio}
              </button>
            ))}
          </>
        )}

        {tool.id === 'img-rotate' && (
          <>
            <InfoBadge text="Rotate by 90° steps or flip horizontally/vertically." />
            <button
              type="button"
              onClick={() => setRotateDeg((d) => (d + 90) % 360)}
              className="rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              Rotate 90°
            </button>
            <button
              type="button"
              onClick={() => setFlipH((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                flipH ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Flip H
            </button>
            <button
              type="button"
              onClick={() => setFlipV((v) => !v)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                flipV ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              Flip V
            </button>
          </>
        )}

        {tool.id === 'img-watermark' && (
          <>
            <InfoBadge text="Type watermark text to stamp onto the bottom-right corner." />
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => setWatermarkText(e.target.value)}
              placeholder="Watermark text"
              className="w-48 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white outline-none"
            />
          </>
        )}

        {tool.id === 'img-filters' && (
          <>
            <InfoBadge text="Adjust brightness, contrast, or toggle grayscale." />
            <label className="flex items-center gap-2 text-xs text-white/75">
              <span>Bright</span>
              <input
                type="range"
                min="40"
                max="180"
                value={brightness}
                onChange={(e) => setBrightness(Number(e.target.value))}
                className="w-20 accent-white"
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-white/75">
              <span>Contrast</span>
              <input
                type="range"
                min="40"
                max="180"
                value={contrast}
                onChange={(e) => setContrast(Number(e.target.value))}
                className="w-20 accent-white"
              />
            </label>
            <button
              type="button"
              onClick={() => setGrayscale((g) => (g === 0 ? 100 : 0))}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                grayscale ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              B&W
            </button>
          </>
        )}

        {!['img-convert', 'img-resize', 'img-compress', 'img-crop', 'img-rotate', 'img-watermark', 'img-filters'].includes(tool.id) && (
          <InfoBadge text={`${tool.description} Ready to download cleaned output.`} />
        )}
      </div>
    </div>
  );
}
