import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Info, PanelLeft, PanelRight, RotateCcw, Trash2 } from 'lucide-react';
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
      <span className="pointer-events-none absolute right-0 top-full z-50 mt-1.5 w-52 rounded-xl border border-white/20 bg-neutral-900/95 px-3 py-2 text-xs font-normal text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/info:opacity-100 group-focus-within/info:opacity-100">
        {text}
      </span>
    </span>
  );
}

/**
 * Aligns label & control according to sidebar position:
 * - Sidebar on RIGHT -> Text on RIGHT, Controls on LEFT (flex-row-reverse)
 * - Sidebar on LEFT  -> Text on LEFT, Controls on RIGHT (flex-row)
 */
function SettingRow({ label, side, children }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border-b border-white/10 py-2.5 last:border-b-0 ${
        side === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      }`}
    >
      <span className="shrink-0 text-xs font-medium text-white/80">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

function SliderControl({ value, onChange, min, max, step = 1, unit = '', label }) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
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
        aria-label={`${label} value`}
        className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-[11px] text-white outline-none"
      />
      {unit && <span className="text-[11px] text-white/50">{unit}</span>}
    </div>
  );
}

export default function ImageToolEditor({ tool, files, onResetFile }) {
  const [sources, setSources] = useState([]);
  const [outputs, setOutputs] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [sidebarSide, setSidebarSide] = useState('right'); // 'right' | 'left'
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
  const [zoomPercent, setZoomPercent] = useState(0);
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
        setDetectedRegions(detectWatermarkRegions());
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
    <div className="flex h-full flex-col gap-3 overflow-hidden">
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
              {sources.length} selected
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

      {/* Main Split Workspace: ~68% Image Previews + ~32% Switchable Left/Right Options Sidebar */}
      <div
        className={`flex flex-1 flex-col gap-4 overflow-hidden md:flex-row ${
          sidebarSide === 'left' ? 'md:flex-row-reverse' : ''
        }`}
      >
        {/* 68% Images Preview Area */}
        <div className="flex-1 space-y-3 overflow-y-auto pr-1">
          {sources.map((src) => {
            const out = outputs[src.key];
            return (
              <div
                key={src.key}
                className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-white/10 bg-black/20 p-4 sm:flex-row sm:gap-6"
              >
                <div className="flex flex-col items-center gap-1.5">
                  <img
                    src={src.url}
                    alt={src.file.name}
                    className={`${sources.length > 1 ? 'max-h-36 sm:max-h-40' : 'max-h-48 sm:max-h-64'} max-w-[32vw] rounded-xl border border-white/15 object-contain shadow-lg sm:max-w-[230px]`}
                  />
                  <span className="max-w-[200px] truncate text-[11px] text-white/70">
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
                      <div className="flex h-36 w-44 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/10 p-3 text-center shadow-lg">
                        <span className="text-base font-bold uppercase text-white">PDF Ready</span>
                        <span className="mt-1 text-xs text-white/70">{out.sizeKb} KB</span>
                      </div>
                    ) : (
                      <img
                        src={out.url}
                        alt={`${src.file.name} processed`}
                        className={`${sources.length > 1 ? 'max-h-36 sm:max-h-40' : 'max-h-48 sm:max-h-64'} max-w-[32vw] rounded-xl border border-white/25 object-contain shadow-lg sm:max-w-[230px]`}
                      />
                    )
                  ) : (
                    <div className="flex h-36 w-44 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs text-white/50">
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

        {/* ~32% Options Sidebar (Right by default, switchable to Left) */}
        <aside className="flex w-full shrink-0 flex-col rounded-2xl border border-white/15 bg-black/30 p-4 md:w-[33%] md:min-w-[270px] md:max-w-[360px]">
          <div
            className={`mb-2 flex items-center justify-between border-b border-white/10 pb-2.5 ${
              sidebarSide === 'right' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <InfoBadge text={tool.description} />
              <span className="text-xs font-bold uppercase tracking-wider text-white/85">
                {tool.shortName} Options
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSidebarSide((s) => (s === 'right' ? 'left' : 'right'))}
              title={`Move sidebar to ${sidebarSide === 'right' ? 'left' : 'right'}`}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-white/75 transition-colors hover:bg-white/15 hover:text-white"
            >
              {sidebarSide === 'right' ? <PanelLeft className="h-3.5 w-3.5" /> : <PanelRight className="h-3.5 w-3.5" />}
              <span>{sidebarSide === 'right' ? 'Left' : 'Right'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {tool.id === 'img-convert' && (
              <>
                <SettingRow label="Format" side={sidebarSide}>
                  <div className="flex flex-wrap gap-1">
                    {[...CONVERT_IMAGE_FORMATS, { id: 'pdf', label: 'PDF', mime: 'application/pdf', ext: 'pdf' }].map((fmt) => (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => setTargetFormat(fmt)}
                        className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                          targetFormat.id === fmt.id ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                        }`}
                      >
                        {fmt.label}
                      </button>
                    ))}
                  </div>
                </SettingRow>
                <SettingRow label="Target Size" side={sidebarSide}>
                  <select
                    value={convertSizePreset}
                    onChange={(e) => setConvertSizePreset(e.target.value)}
                    aria-label="Optional target size"
                    className="rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                  >
                    <option value="">Original</option>
                    <option value="15">15 KB</option>
                    <option value="30">30 KB</option>
                    <option value="50">50 KB</option>
                    <option value="70">70 KB</option>
                    <option value="100">100 KB</option>
                    <option value="200">200 KB</option>
                    <option value="500">500 KB</option>
                    <option value="custom">Custom KB</option>
                  </select>
                </SettingRow>
                {convertSizePreset === 'custom' && (
                  <SettingRow label="Custom KB" side={sidebarSide}>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={convertCustomKb}
                      onChange={(e) => setConvertCustomKb(e.target.value)}
                      className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                    />
                  </SettingRow>
                )}
              </>
            )}

            {tool.id === 'img-resize' && (
              <>
                <SettingRow label="Unit" side={sidebarSide}>
                  <select
                    value={resizeUnit}
                    onChange={(e) => setResizeUnit(e.target.value)}
                    aria-label="Resize unit"
                    className="rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                  >
                    {RESIZE_UNITS.map((u) => (
                      <option key={u.id} value={u.id}>{u.label}</option>
                    ))}
                  </select>
                </SettingRow>
                <SettingRow label="Width" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={resizeW}
                    onChange={(e) => { setGlobalTargetKb(''); setResizeW(e.target.value); }}
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Height" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={resizeH}
                    onChange={(e) => { setGlobalTargetKb(''); setResizeH(e.target.value); }}
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="OR Target KB" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={globalTargetKb}
                    onChange={(e) => setGlobalTargetKb(e.target.value)}
                    placeholder="Auto"
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white placeholder-white/40 outline-none"
                  />
                </SettingRow>
              </>
            )}

            {tool.id === 'img-edit' && (
              <>
                <SettingRow label="Mode" side={sidebarSide}>
                  {['crop', 'rotate', 'filters'].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setEditTab(tab)}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        editTab === tab ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </SettingRow>

                {editTab === 'crop' && (
                  <>
                    <SettingRow label="Aspect Ratio" side={sidebarSide}>
                      {['1:1', '16:9', '4:3', 'free', 'custom'].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => setCropRatio(ratio)}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold uppercase ${
                            cropRatio === ratio ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </SettingRow>
                    {cropRatio === 'custom' && (
                      <SettingRow label="Custom W:H" side={sidebarSide}>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customW}
                          onChange={(e) => setCustomW(e.target.value)}
                          className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
                        />
                        <span className="text-xs text-white/50">:</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={customH}
                          onChange={(e) => setCustomH(e.target.value)}
                          className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
                        />
                      </SettingRow>
                    )}
                    <SettingRow label="Zoom" side={sidebarSide}>
                      <SliderControl label="Zoom" value={zoomPercent} onChange={setZoomPercent} min={-100} max={100} unit="%" />
                    </SettingRow>
                    <SettingRow label="Pan X" side={sidebarSide}>
                      <SliderControl label="Pan X" value={panX} onChange={setPanX} min={-50} max={50} />
                    </SettingRow>
                    <SettingRow label="Pan Y" side={sidebarSide}>
                      <SliderControl label="Pan Y" value={panY} onChange={setPanY} min={-50} max={50} />
                    </SettingRow>
                  </>
                )}

                {editTab === 'rotate' && (
                  <>
                    <SettingRow label="Angle" side={sidebarSide}>
                      <SliderControl label="Angle" value={rotateDeg} onChange={setRotateDeg} min={-180} max={180} unit="°" />
                    </SettingRow>
                    <SettingRow label="Quick Turn" side={sidebarSide}>
                      <button
                        type="button"
                        onClick={() => setRotateDeg((d) => ((d + 90 + 180) % 360) - 180)}
                        className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                      >
                        90°
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipH((v) => !v)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${flipH ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                      >
                        Flip H
                      </button>
                      <button
                        type="button"
                        onClick={() => setFlipV((v) => !v)}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${flipV ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                      >
                        Flip V
                      </button>
                    </SettingRow>
                  </>
                )}

                {editTab === 'filters' && (
                  <>
                    <SettingRow label="Presets" side={sidebarSide}>
                      <div className="flex flex-wrap gap-1">
                        {FILTER_PRESETS.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => applyPreset(p)}
                            className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/85 hover:bg-white/25"
                          >
                            {p.label}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() => applyPreset({ b: 100, c: 100, s: 100, h: 0, sep: 0, g: 0, inv: 0, bl: 0 })}
                          className="rounded bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-white/30"
                        >
                          Reset
                        </button>
                      </div>
                    </SettingRow>
                    {[
                      { label: 'Brightness', val: brightness, set: setBrightness, min: 40, max: 180 },
                      { label: 'Contrast', val: contrast, set: setContrast, min: 40, max: 180 },
                      { label: 'Saturation', val: saturate, set: setSaturate, min: 0, max: 200 },
                      { label: 'Hue', val: hue, set: setHue, min: -180, max: 180 },
                      { label: 'Sepia', val: sepia, set: setSepia, min: 0, max: 100 },
                      { label: 'Grayscale', val: grayscale, set: setGrayscale, min: 0, max: 100 },
                      { label: 'Invert', val: invert, set: setInvert, min: 0, max: 100 },
                      { label: 'Blur', val: blur, set: setBlur, min: 0, max: 8 },
                      { label: 'Opacity', val: opacity, set: setOpacity, min: 20, max: 100 },
                    ].map((s) => (
                      <SettingRow key={s.label} label={s.label} side={sidebarSide}>
                        <SliderControl label={s.label} value={s.val} onChange={s.set} min={s.min} max={s.max} />
                      </SettingRow>
                    ))}
                  </>
                )}

                <SettingRow label="Target KB" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={globalTargetKb}
                    onChange={(e) => setGlobalTargetKb(e.target.value)}
                    placeholder="Auto"
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white placeholder-white/40 outline-none"
                  />
                </SettingRow>
              </>
            )}

            {tool.id === 'img-bg-remove' && (
              <>
                <SettingRow label="Manual" side={sidebarSide}>
                  <select
                    value={manualMode}
                    onChange={(e) => setManualMode(e.target.value)}
                    aria-label="Manual mode"
                    className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
                  >
                    <option value="erase">Erase</option>
                    <option value="restore">Restore</option>
                  </select>
                </SettingRow>
                <SettingRow label="Brush Size" side={sidebarSide}>
                  <SliderControl label="Brush" value={brushSize} onChange={setBrushSize} min={5} max={80} />
                </SettingRow>
                <SettingRow label="Zoom" side={sidebarSide}>
                  <SliderControl label="Zoom" value={bgZoom} onChange={setBgZoom} min={1} max={3.5} step={0.25} unit="x" />
                </SettingRow>
                <SettingRow label="Auto Level" side={sidebarSide}>
                  <SliderControl label="Auto" value={bgTolerance} onChange={setBgTolerance} min={10} max={100} />
                </SettingRow>
                <SettingRow label="History" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => setUndoSignal((n) => n + 1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Undo
                  </button>
                </SettingRow>
              </>
            )}

            {tool.id === 'img-watermark' && (
              <>
                <SettingRow label="Action" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => setWmMode('add')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${wmMode === 'add' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setWmMode('delete')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${wmMode === 'delete' ? 'bg-red-500 text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </SettingRow>

                {wmMode === 'add' ? (
                  <>
                    <SettingRow label="Style" side={sidebarSide}>
                      <select
                        value={watermarkType}
                        onChange={(e) => setWatermarkType(e.target.value)}
                        aria-label="Watermark type"
                        className="rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                      >
                        <option value="corner">Corner Stamp</option>
                        <option value="tiled">Tiled Grid</option>
                        <option value="diagonal">Diagonal Banner</option>
                        <option value="center">Center Badge</option>
                        <option value="bar">Bottom Bar</option>
                      </select>
                    </SettingRow>
                    <SettingRow label="Text" side={sidebarSide}>
                      <input
                        type="text"
                        value={watermarkText}
                        onChange={(e) => setWatermarkText(e.target.value)}
                        placeholder="Watermark text"
                        className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                      />
                    </SettingRow>
                  </>
                ) : (
                  <SettingRow label="Detected" side={sidebarSide}>
                    <select
                      value={selectedRegionId}
                      onChange={(e) => setSelectedRegionId(e.target.value)}
                      aria-label="Detected watermarks"
                      className="max-w-[165px] rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                    >
                      {detectedRegions.map((r) => (
                        <option key={r.id} value={r.id}>{r.label}</option>
                      ))}
                    </select>
                  </SettingRow>
                )}

                <SettingRow label="Target KB" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={globalTargetKb}
                    onChange={(e) => setGlobalTargetKb(e.target.value)}
                    placeholder="Auto"
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white placeholder-white/40 outline-none"
                  />
                </SettingRow>
                <SettingRow label="EXIF Data" side={sidebarSide}>
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[11px] text-white/80">
                    Cleared
                  </span>
                </SettingRow>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
