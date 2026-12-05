import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Info, RotateCcw, Trash2 } from 'lucide-react';
import {
  CONVERT_IMAGE_FORMATS,
  RESIZE_UNITS,
  applyWatermarkOrClean,
  convertImage,
  detectWatermarkRegions,
  editImagePipeline,
  imageToPdf,
  loadImageFromFile,
  resizeImage,
  unitToPixels,
} from '../utils/imageProcessor';
import ManualBgCanvas from './ManualBgCanvas';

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

function SliderWithInput({ label, value, onChange, min, max, step = 1, unit = '' }) {
  return (
    <div className="flex items-center gap-1.5 text-[11px] text-white/80">
      <span className="shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-20 accent-white"
      />
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => {
          const v = e.target.value;
          if (v === '' || v === '-') return;
          const n = Number(v);
          if (Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
        }}
        aria-label={label}
        className="no-spinners w-11 rounded border border-white/20 bg-black/30 px-1 py-0.5 text-center text-[11px] text-white outline-none"
      />
      {unit && <span className="text-white/50">{unit}</span>}
    </div>
  );
}

function TargetKbControl({ value, onChange }) {
  return (
    <div className="flex items-center gap-1 rounded-lg border border-white/15 bg-black/25 px-2 py-1">
      <span className="text-[11px] text-white/60">Target</span>
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Auto"
        aria-label="Target size KB"
        className="no-spinners w-14 bg-transparent text-center text-xs text-white placeholder-white/40 outline-none"
      />
      <span className="text-[11px] text-white/60">KB</span>
    </div>
  );
}

export default function ImageToolEditor({ tool, files, onResetFile }) {
  const [sources, setSources] = useState([]);
  const [outputs, setOutputs] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const outputsRef = useRef({});

  // Global optional Target Size (KB)
  const [globalTargetKb, setGlobalTargetKb] = useState('');

  // 1. Convert (10 image formats + PDF)
  const [targetFormat, setTargetFormat] = useState(CONVERT_IMAGE_FORMATS[0]);
  const [convertSizePreset, setConvertSizePreset] = useState('');
  const [convertCustomKb, setConvertCustomKb] = useState('70');

  // 2. Resize
  const [resizeUnit, setResizeUnit] = useState('px');
  const [resizeW, setResizeW] = useState('');
  const [resizeH, setResizeH] = useState('');

  // 3. Edit (3 tabs: Crop, Rotate, Filters)
  const [editTab, setEditTab] = useState('crop');
  const [cropRatio, setCropRatio] = useState('1:1');
  const [customW, setCustomW] = useState('16');
  const [customH, setCustomH] = useState('10');
  const [zoomPercent, setZoomPercent] = useState(0); // Centered at 0 (-100..+100)
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [brightness, setBrightness] = useState(100);
  const [contrast, setContrast] = useState(100);
  const [saturate, setSaturate] = useState(100);
  const [hue, setHue] = useState(0);
  const [sepia, setSepia] = useState(0);
  const [grayscale, setGrayscale] = useState(0);
  const [invert, setInvert] = useState(0);
  const [blur, setBlur] = useState(0);
  const [opacity, setOpacity] = useState(100);

  // 4. Remove BG
  const [manualMode, setManualMode] = useState('erase');
  const [brushSize, setBrushSize] = useState(25);
  const [bgZoom, setBgZoom] = useState(1);
  const [bgTolerance, setBgTolerance] = useState(38);
  const [undoSignal, setUndoSignal] = useState(0);

  // 5. Watermark & EXIF
  const [wmMode, setWmMode] = useState('add');
  const [watermarkType, setWatermarkType] = useState('corner');
  const [watermarkText, setWatermarkText] = useState('Filation');
  const [detectedRegions, setDetectedRegions] = useState([]);
  const [selectedRegionId, setSelectedRegionId] = useState('bottom-right');

  useEffect(() => {
    let active = true;
    const loadedUrls = [];

    Promise.all(
      files.map(async (file, idx) => {
        try {
          const { img, url } = await loadImageFromFile(file);
          loadedUrls.push(url);
          return {
            key: `${file.name}-${file.size}-${idx}`,
            file,
            img,
            url,
            width: img.naturalWidth,
            height: img.naturalHeight,
            sizeKb: (file.size / 1024).toFixed(1),
          };
        } catch {
          return null;
        }
      })
    ).then((items) => {
      if (!active) {
        loadedUrls.forEach((u) => URL.revokeObjectURL(u));
        return;
      }
      const valid = items.filter(Boolean);
      setSources(valid);
      if (valid[0]) {
        setResizeW(String(Math.round(valid[0].width * 0.5)));
        setResizeH(String(Math.round(valid[0].height * 0.5)));
        setDetectedRegions(detectWatermarkRegions(valid[0].img));
      }
    });

    return () => {
      active = false;
      loadedUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [files]);

  useEffect(() => {
    return () => {
      Object.values(outputsRef.current).forEach((o) => {
        if (o?.url) URL.revokeObjectURL(o.url);
      });
    };
  }, []);

  const runToolForImage = async (img) => {
    if (tool.id === 'img-convert') {
      const targetKb = convertSizePreset === 'custom' ? convertCustomKb : convertSizePreset;
      if (targetFormat.id === 'pdf') return imageToPdf(img, targetKb);
      return convertImage(img, { mimeType: targetFormat.mime, extOverride: targetFormat.ext, targetKb });
    }
    if (tool.id === 'img-resize') {
      const pxW = unitToPixels(resizeW, resizeUnit, img.naturalWidth);
      const pxH = unitToPixels(resizeH, resizeUnit, img.naturalHeight);
      return resizeImage(img, { width: pxW, height: pxH, targetKb: globalTargetKb });
    }
    if (tool.id === 'img-edit') {
      return editImagePipeline(img, {
        rotateDeg,
        flipH,
        flipV,
        cropRatio,
        customW,
        customH,
        zoomPercent,
        panX,
        panY,
        brightness,
        contrast,
        saturate,
        hue,
        sepia,
        grayscale,
        invert,
        blur,
        opacity,
        targetKb: globalTargetKb,
      });
    }
    if (tool.id === 'img-watermark') {
      return applyWatermarkOrClean(img, {
        mode: wmMode,
        watermarkText,
        watermarkType,
        selectedRegionId,
        targetKb: globalTargetKb,
      });
    }
    return convertImage(img, { mimeType: 'image/png', extOverride: 'png', targetKb: globalTargetKb });
  };

  useEffect(() => {
    if (!sources.length || tool.id === 'img-bg-remove') return;
    let cancelled = false;

    const runAll = async () => {
      setIsProcessing(true);
      try {
        const nextMap = {};
        for (const src of sources) {
          const res = await runToolForImage(src.img);
          if (cancelled) return;
          if (res?.blob) {
            nextMap[src.key] = {
              url: URL.createObjectURL(res.blob),
              blob: res.blob,
              width: res.width,
              height: res.height,
              sizeKb: (res.blob.size / 1024).toFixed(1),
              ext: res.ext,
            };
          }
        }
        if (cancelled) {
          Object.values(nextMap).forEach((o) => URL.revokeObjectURL(o.url));
          return;
        }
        Object.values(outputsRef.current).forEach((o) => {
          if (o?.url) URL.revokeObjectURL(o.url);
        });
        outputsRef.current = nextMap;
        setOutputs(nextMap);
      } finally {
        if (!cancelled) setIsProcessing(false);
      }
    };

    runAll();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    sources,
    tool.id,
    globalTargetKb,
    targetFormat,
    convertSizePreset,
    convertCustomKb,
    resizeUnit,
    resizeW,
    resizeH,
    cropRatio,
    customW,
    customH,
    zoomPercent,
    panX,
    panY,
    rotateDeg,
    flipH,
    flipV,
    brightness,
    contrast,
    saturate,
    hue,
    sepia,
    grayscale,
    invert,
    blur,
    opacity,
    wmMode,
    watermarkType,
    watermarkText,
    selectedRegionId,
  ]);

  const downloadOne = (src, out) => {
    if (!out?.url) return;
    const base = src.file.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = out.url;
    a.download = `${base}-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${out.ext}`;
    a.click();
  };

  const handleDownloadAll = () => {
    sources.forEach((src) => {
      const out = outputs[src.key];
      if (out) downloadOne(src, out);
    });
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

  const readyCount = Object.keys(outputs).length;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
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
          {sources.length > 1 && (
            <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-semibold text-white">
              {sources.length} images selected
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={readyCount === 0 || isProcessing}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {sources.length > 1 ? `Download All (${sources.length})` : 'Download'}
        </button>
      </div>

      {/* Center: Every Selected Image with its Own Individual Download Button */}
      <div className="flex-1 space-y-4 overflow-y-auto pr-1">
        {sources.map((src) => {
          const out = outputs[src.key];
          return (
            <div
              key={src.key}
              className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-3 sm:flex-row sm:gap-7"
            >
              <div className="flex flex-col items-center gap-1.5">
                <img
                  src={src.url}
                  alt={src.file.name}
                  className={`${sources.length > 1 ? 'max-h-32 sm:max-h-36' : 'max-h-40 sm:max-h-52'} max-w-[34vw] rounded-xl border border-white/15 object-contain shadow-lg sm:max-w-[230px]`}
                />
                <span className="max-w-[210px] truncate text-[11px] text-white/70">
                  {src.file.name} · {src.width}×{src.height} · {src.sizeKb} KB
                </span>
              </div>

              <ArrowRight className="h-5 w-5 shrink-0 rotate-90 text-white/60 sm:rotate-0" />

              <div className="flex flex-col items-center gap-1.5">
                {tool.id === 'img-bg-remove' ? (
                  <ManualBgCanvas
                    img={src.img}
                    mode={manualMode}
                    brushSize={brushSize}
                    zoom={bgZoom}
                    tolerance={bgTolerance}
                    undoSignal={undoSignal}
                    onChangeBlob={(blob, w, h) => {
                      const url = URL.createObjectURL(blob);
                      setOutputs((prev) => {
                        if (prev[src.key]?.url) URL.revokeObjectURL(prev[src.key].url);
                        const next = {
                          ...prev,
                          [src.key]: { url, blob, width: w, height: h, sizeKb: (blob.size / 1024).toFixed(1), ext: 'png' },
                        };
                        outputsRef.current = next;
                        return next;
                      });
                    }}
                  />
                ) : out ? (
                  out.ext === 'pdf' ? (
                    <div className="flex h-32 w-44 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/10 p-3 text-center shadow-lg">
                      <span className="text-base font-bold uppercase text-white">PDF Ready</span>
                      <span className="mt-1 text-xs text-white/70">{out.sizeKb} KB</span>
                    </div>
                  ) : (
                    <img
                      src={out.url}
                      alt={`${src.file.name} processed`}
                      className={`${sources.length > 1 ? 'max-h-32 sm:max-h-36' : 'max-h-40 sm:max-h-52'} max-w-[34vw] rounded-xl border border-white/25 object-contain shadow-lg sm:max-w-[230px]`}
                    />
                  )
                ) : (
                  <div className="flex h-32 w-44 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs text-white/50">
                    Processing…
                  </div>
                )}

                {out && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-white">
                      {out.width}×{out.height} · {out.sizeKb} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => downloadOne(src, out)}
                      aria-label={`Download ${src.file.name}`}
                      className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white transition-colors hover:bg-white/30"
                    >
                      <Download className="h-3 w-3" />
                      Save
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom: Compact Simplified Tool Controls */}
      <div className="flex max-h-44 flex-wrap items-center justify-center gap-2 overflow-y-auto rounded-2xl border border-white/15 bg-black/25 px-3.5 py-2.5">
        {tool.id === 'img-convert' && (
          <>
            <InfoBadge text="Select any of the 10 image formats or PDF, plus an optional Target KB size." />
            {[...CONVERT_IMAGE_FORMATS, { id: 'pdf', label: 'PDF', mime: 'application/pdf', ext: 'pdf' }].map((fmt) => (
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
              onChange={(e) => { setGlobalTargetKb(''); setResizeW(e.target.value); }}
              aria-label="Width"
              className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
            />
            <span className="text-xs text-white/50">×</span>
            <input
              type="text"
              inputMode="decimal"
              value={resizeH}
              onChange={(e) => { setGlobalTargetKb(''); setResizeH(e.target.value); }}
              aria-label="Height"
              className="no-spinners w-20 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-center text-xs text-white outline-none"
            />
            <span className="px-1 text-[11px] font-bold uppercase text-white/45">OR</span>
            <TargetKbControl value={globalTargetKb} onChange={setGlobalTargetKb} />
          </>
        )}

        {tool.id === 'img-edit' && (
          <div className="flex w-full flex-col gap-2">
            {/* Edit Studio Tabs + Target KB */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <InfoBadge text="Switch between Crop, Rotate, and Filters — all combined with optional Target KB." />
              {['crop', 'rotate', 'filters'].map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setEditTab(tab)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold capitalize transition-colors ${
                    editTab === tab ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                  }`}
                >
                  {tab}
                </button>
              ))}
              <TargetKbControl value={globalTargetKb} onChange={setGlobalTargetKb} />
            </div>

            {editTab === 'crop' && (
              <div className="flex flex-wrap items-center justify-center gap-2">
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
                      className="no-spinners w-10 rounded border border-white/20 bg-black/30 px-1 py-0.5 text-center text-xs text-white outline-none"
                    />
                    <span className="text-xs text-white/50">:</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={customH}
                      onChange={(e) => setCustomH(e.target.value)}
                      className="no-spinners w-10 rounded border border-white/20 bg-black/30 px-1 py-0.5 text-center text-xs text-white outline-none"
                    />
                  </div>
                )}
                <SliderWithInput label="Zoom" value={zoomPercent} onChange={setZoomPercent} min={-100} max={100} unit="%" />
                <SliderWithInput label="Pan X" value={panX} onChange={setPanX} min={-50} max={50} />
                <SliderWithInput label="Pan Y" value={panY} onChange={setPanY} min={-50} max={50} />
              </div>
            )}

            {editTab === 'rotate' && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <SliderWithInput label="Angle" value={rotateDeg} onChange={setRotateDeg} min={-180} max={180} unit="°" />
                <button
                  type="button"
                  onClick={() => setRotateDeg((d) => ((d + 90 + 180) % 360) - 180)}
                  className="rounded-lg bg-white/10 px-3 py-1 text-xs font-semibold text-white hover:bg-white/20"
                >
                  90°
                </button>
                <button
                  type="button"
                  onClick={() => setFlipH((v) => !v)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${flipH ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  Flip H
                </button>
                <button
                  type="button"
                  onClick={() => setFlipV((v) => !v)}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${flipV ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                >
                  Flip V
                </button>
              </div>
            )}

            {editTab === 'filters' && (
              <div className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <SliderWithInput label="Bright" value={brightness} onChange={setBrightness} min={40} max={180} />
                  <SliderWithInput label="Contrast" value={contrast} onChange={setContrast} min={40} max={180} />
                  <SliderWithInput label="Saturate" value={saturate} onChange={setSaturate} min={0} max={200} />
                  <SliderWithInput label="Hue" value={hue} onChange={setHue} min={-180} max={180} />
                  <SliderWithInput label="Sepia" value={sepia} onChange={setSepia} min={0} max={100} />
                  <SliderWithInput label="Gray" value={grayscale} onChange={setGrayscale} min={0} max={100} />
                  <SliderWithInput label="Invert" value={invert} onChange={setInvert} min={0} max={100} />
                  <SliderWithInput label="Blur" value={blur} onChange={setBlur} min={0} max={8} />
                  <SliderWithInput label="Opacity" value={opacity} onChange={setOpacity} min={20} max={100} />
                  <button
                    type="button"
                    onClick={() => applyPreset({ b: 100, c: 100, s: 100, h: 0, sep: 0, g: 0, inv: 0, bl: 0 })}
                    className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/20"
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
                      className="rounded-lg bg-white/10 px-2 py-0.5 text-[11px] font-medium text-white/85 hover:bg-white/25"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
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
            <SliderWithInput label="Brush" value={brushSize} onChange={setBrushSize} min={5} max={80} />
            <SliderWithInput label="Zoom" value={bgZoom} onChange={setBgZoom} min={1} max={3.5} step={0.25} unit="x" />
            <SliderWithInput label="Auto" value={bgTolerance} onChange={setBgTolerance} min={10} max={100} />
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

        {tool.id === 'img-watermark' && (
          <>
            <InfoBadge text="Add a watermark or select a detected watermark zone to delete — all EXIF/GPS metadata is stripped automatically." />
            <button
              type="button"
              onClick={() => setWmMode('add')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${wmMode === 'add' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
            >
              Add
            </button>
            <button
              type="button"
              onClick={() => setWmMode('delete')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${wmMode === 'delete' ? 'bg-red-500 text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
            >
              <Trash2 className="h-3 w-3" />
              Delete Watermark
            </button>

            {wmMode === 'add' ? (
              <>
                <select
                  value={watermarkType}
                  onChange={(e) => setWatermarkType(e.target.value)}
                  aria-label="Watermark type"
                  className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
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
                  onChange={(e) => setWatermarkText(e.target.value)}
                  placeholder="Watermark text"
                  className="w-32 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1 text-xs text-white outline-none"
                />
              </>
            ) : (
              <select
                value={selectedRegionId}
                onChange={(e) => setSelectedRegionId(e.target.value)}
                aria-label="Detected watermarks"
                className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
              >
                {detectedRegions.map((r) => (
                  <option key={r.id} value={r.id}>{r.label}</option>
                ))}
              </select>
            )}

            <TargetKbControl value={globalTargetKb} onChange={setGlobalTargetKb} />
            <span className="rounded-md bg-white/10 px-2 py-1 text-[11px] text-white/75">
              EXIF Cleared
            </span>
          </>
        )}
      </div>
    </div>
  );
}
