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

const createDefaultSettings = (w = 800, h = 600) => ({
  globalTargetKb: '',
  targetFormat: CONVERT_IMAGE_FORMATS[0],
  convertSizePreset: '',
  convertCustomKb: '70',
  resizeUnit: 'px',
  resizeW: String(Math.round(w * 0.5)),
  resizeH: String(Math.round(h * 0.5)),
  editTab: 'crop',
  cropRatio: '1:1',
  customW: '16',
  customH: '10',
  zoomPercent: 0,
  panX: 0,
  panY: 0,
  rotateDeg: 0,
  flipH: false,
  flipV: false,
  brightness: 100,
  contrast: 100,
  saturate: 100,
  hue: 0,
  sepia: 0,
  grayscale: 0,
  invert: 0,
  blur: 0,
  opacity: 100,
  manualMode: 'erase',
  brushSize: 25,
  bgZoom: 1,
  bgTolerance: 38,
  wmMode: 'add',
  watermarkType: 'corner',
  watermarkText: 'Filation',
  selectedRegionId: 'bottom-right',
});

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

function SidebarSection({ title, side, children }) {
  return (
    <div className="mb-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 last:mb-0">
      <div
        className={`mb-1 border-b border-white/10 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-white/55 ${
          side === 'right' ? 'text-right' : 'text-left'
        }`}
      >
        {title}
      </div>
      {children}
    </div>
  );
}

function SettingRow({ label, side, children }) {
  return (
    <div
      className={`flex items-center justify-between gap-3 border-b border-white/10 py-3 last:border-b-0 ${
        side === 'right' ? 'flex-row-reverse text-right' : 'flex-row text-left'
      }`}
    >
      <span className="shrink-0 text-xs font-medium text-white/85 md:text-sm">{label}</span>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}

function SliderControl({ value, onChange, min, max, step = 1, unit = '', label }) {
  return (
    <div className="flex items-center gap-2">
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        className="w-24 accent-white sm:w-28"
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
        className="no-spinners w-12 rounded-md border border-white/20 bg-black/35 px-1.5 py-1 text-center text-xs text-white outline-none"
      />
      {unit && <span className="text-xs text-white/50">{unit}</span>}
    </div>
  );
}

export default function ImageToolEditor({ tool, files, onResetFile }) {
  const [sources, setSources] = useState([]);
  const [outputs, setOutputs] = useState({});
  const [isProcessing, setIsProcessing] = useState(false);
  const [sidebarSide, setSidebarSide] = useState('right');
  const [applyToAll, setApplyToAll] = useState(true);
  const [activeKey, setActiveKey] = useState(null);
  const [settingsByKey, setSettingsByKey] = useState({});
  const [detectedRegions, setDetectedRegions] = useState([]);
  const [undoSignal, setUndoSignal] = useState(0);
  const outputsRef = useRef({});

  // Load all selected files & initialize per-image settings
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
      setActiveKey(valid[0]?.key || null);
      setDetectedRegions(detectWatermarkRegions());
      setSettingsByKey((prev) => {
        const next = {};
        valid.forEach((v) => {
          next[v.key] = prev[v.key] || createDefaultSettings(v.width, v.height);
        });
        return next;
      });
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

  const currentSettings = settingsByKey[activeKey] || settingsByKey[sources[0]?.key] || createDefaultSettings();

  const updateSettings = (patch) => {
    setSettingsByKey((prev) => {
      const next = { ...prev };
      if (applyToAll || sources.length <= 1) {
        sources.forEach((s) => {
          next[s.key] = { ...(next[s.key] || createDefaultSettings(s.width, s.height)), ...patch };
        });
      } else if (activeKey) {
        next[activeKey] = { ...(next[activeKey] || createDefaultSettings()), ...patch };
      }
      return next;
    });
  };

  const runToolForImage = async (img, s) => {
    if (tool.id === 'img-convert') {
      const targetKb = s.convertSizePreset === 'custom' ? s.convertCustomKb : s.convertSizePreset;
      if (s.targetFormat.id === 'pdf') return imageToPdf(img, targetKb);
      return convertImage(img, { mimeType: s.targetFormat.mime, extOverride: s.targetFormat.ext, targetKb });
    }
    if (tool.id === 'img-resize') {
      const pxW = unitToPixels(s.resizeW, s.resizeUnit, img.naturalWidth);
      const pxH = unitToPixels(s.resizeH, s.resizeUnit, img.naturalHeight);
      return resizeImage(img, { width: pxW, height: pxH, targetKb: s.globalTargetKb });
    }
    if (tool.id === 'img-edit') {
      return editImagePipeline(img, { ...s, targetKb: s.globalTargetKb });
    }
    if (tool.id === 'img-watermark') {
      return applyWatermarkOrClean(img, {
        mode: s.wmMode,
        watermarkText: s.watermarkText,
        watermarkType: s.watermarkType,
        selectedRegionId: s.selectedRegionId,
        targetKb: s.globalTargetKb,
      });
    }
    return convertImage(img, { mimeType: 'image/png', extOverride: 'png', targetKb: s.globalTargetKb });
  };

  useEffect(() => {
    if (!sources.length || tool.id === 'img-bg-remove') return;
    let cancelled = false;

    const runAll = async () => {
      setIsProcessing(true);
      try {
        const nextMap = {};
        for (const src of sources) {
          const s = settingsByKey[src.key] || createDefaultSettings(src.width, src.height);
          const res = await runToolForImage(src.img, s);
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
  }, [sources, settingsByKey, tool.id]);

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
    updateSettings({
      brightness: p.b,
      contrast: p.c,
      saturate: p.s,
      hue: p.h,
      sepia: p.sep,
      grayscale: p.g,
      invert: p.inv,
      blur: p.bl,
    });
  };

  const readyCount = Object.keys(outputs).length;
  const activeSource = sources.find((s) => s.key === activeKey) || sources[0];

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetFile}
            className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/15 hover:text-white"
          >
            Change File
          </button>
          {sources.length > 1 && (
            <button
              type="button"
              onClick={() => setApplyToAll((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                applyToAll
                  ? 'border-white bg-white text-black'
                  : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {applyToAll ? `Select All (${sources.length})` : 'Individual Mode'}
            </button>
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

      {/* Adaptive Split Workspace: Stacked on Smartphone, ~63% Previews + ~37% Sectioned Sidebar on Laptop/Desktop */}
      <div
        className={`flex flex-1 flex-col gap-4 overflow-hidden md:flex-row ${
          sidebarSide === 'left' ? 'md:flex-row-reverse' : ''
        }`}
      >
        {/* Image Previews Area */}
        <div className="max-h-[44vh] flex-1 space-y-3 overflow-y-auto pr-1 md:max-h-none">
          {sources.map((src) => {
            const out = outputs[src.key];
            const isFocused = !applyToAll && activeKey === src.key;
            const rowSettings = settingsByKey[src.key] || currentSettings;
            return (
              <div
                key={src.key}
                onClick={() => {
                  if (sources.length > 1) {
                    setApplyToAll(false);
                    setActiveKey(src.key);
                  }
                }}
                className={`flex flex-col items-center justify-between gap-4 rounded-2xl border p-4 transition-colors sm:flex-row sm:gap-5 ${
                  sources.length > 1 ? 'cursor-pointer' : ''
                } ${
                  isFocused
                    ? 'border-white bg-white/10 ring-1 ring-white/40'
                    : 'border-white/15 bg-black/20 hover:border-white/30'
                }`}
              >
                <div className="flex flex-1 flex-col items-center justify-center gap-4 sm:flex-row sm:gap-6">
                  <div className="flex flex-col items-center gap-1.5">
                    <img
                      src={src.url}
                      alt={src.file.name}
                      className={`${sources.length > 1 ? 'max-h-32 sm:max-h-36' : 'max-h-48 sm:max-h-60'} max-w-[30vw] rounded-xl border border-white/15 object-contain shadow-lg sm:max-w-[210px]`}
                    />
                    <span className="max-w-[190px] truncate text-[11px] text-white/70">
                      {src.file.name} · {src.width}×{src.height} · {src.sizeKb} KB
                    </span>
                  </div>

                  <ArrowRight className="h-5 w-5 shrink-0 rotate-90 text-white/60 sm:rotate-0" />

                  <div className="flex flex-col items-center gap-1.5">
                    {tool.id === 'img-bg-remove' ? (
                      <ManualBgCanvas
                        img={src.img}
                        mode={rowSettings.manualMode}
                        brushSize={rowSettings.brushSize}
                        zoom={rowSettings.bgZoom}
                        tolerance={rowSettings.bgTolerance}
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
                        <div className="flex h-32 w-40 flex-col items-center justify-center rounded-xl border border-white/25 bg-white/10 p-3 text-center shadow-lg">
                          <span className="text-base font-bold uppercase text-white">PDF Ready</span>
                          <span className="mt-1 text-xs text-white/70">{out.sizeKb} KB</span>
                        </div>
                      ) : (
                        <img
                          src={out.url}
                          alt={`${src.file.name} processed`}
                          className={`${sources.length > 1 ? 'max-h-32 sm:max-h-36' : 'max-h-48 sm:max-h-60'} max-w-[30vw] rounded-xl border border-white/25 object-contain shadow-lg sm:max-w-[210px]`}
                        />
                      )
                    ) : (
                      <div className="flex h-32 w-40 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-xs text-white/50">
                        Processing…
                      </div>
                    )}

                    {out && (
                      <span className="text-[11px] font-medium text-white">
                        {out.width}×{out.height} · {out.sizeKb} KB · .{out.ext}
                      </span>
                    )}
                  </div>
                </div>

                {/* Individual Download Button on the Right — identical style to Download All */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (out) downloadOne(src, out);
                  }}
                  disabled={!out || isProcessing}
                  aria-label={`Download ${src.file.name}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            );
          })}
        </div>

        {/* Adaptive Section-Wise Options Sidebar (Right by default on Laptop/Desktop, stacked below on Smartphone) */}
        <aside className="flex max-h-[46vh] w-full shrink-0 flex-col rounded-2xl border border-white/15 bg-black/30 p-4 md:max-h-none md:w-[37%] md:min-w-[310px] md:max-w-[430px] md:p-5">
          <div
            className={`mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 ${
              sidebarSide === 'right' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <InfoBadge text={tool.description} />
              <span className="truncate text-xs font-bold uppercase tracking-wider text-white/90 md:text-sm">
                {applyToAll || sources.length <= 1 ? `${tool.shortName} Options` : activeSource?.file.name}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSidebarSide((s) => (s === 'right' ? 'left' : 'right'))}
              title={`Move sidebar to ${sidebarSide === 'right' ? 'left' : 'right'}`}
              className="hidden shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/75 transition-colors hover:bg-white/15 hover:text-white md:inline-flex"
            >
              {sidebarSide === 'right' ? <PanelLeft className="h-3.5 w-3.5" /> : <PanelRight className="h-3.5 w-3.5" />}
              <span>{sidebarSide === 'right' ? 'Left' : 'Right'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {tool.id === 'img-convert' && (
              <>
                <SidebarSection title="Output Format" side={sidebarSide}>
                  {/* 5 Rows x 2 Columns Larger Format Grid */}
                  <div className="my-2 grid grid-cols-2 gap-2.5">
                    {CONVERT_IMAGE_FORMATS.map((fmt) => {
                      const isFmt = currentSettings.targetFormat.id === fmt.id;
                      return (
                        <div
                          key={fmt.id}
                          onClick={() => updateSettings({ targetFormat: fmt })}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') updateSettings({ targetFormat: fmt });
                          }}
                          className={`relative flex h-14 cursor-pointer items-center justify-center rounded-xl border text-xs font-bold transition-colors md:text-sm ${
                            isFmt
                              ? 'border-white bg-white text-black'
                              : 'border-white/15 bg-white/10 text-white hover:border-white/35 hover:bg-white/15'
                          }`}
                        >
                          <span>{fmt.label}</span>
                          <div
                            className="group/finfo absolute right-2 top-2 z-20"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <span
                              tabIndex={0}
                              aria-label={`About ${fmt.label}`}
                              className={`inline-flex cursor-help p-0.5 ${isFmt ? 'text-black/50 hover:text-black' : 'text-white/50 hover:text-white'}`}
                            >
                              <Info className="h-3.5 w-3.5" />
                            </span>
                            <div className="pointer-events-none absolute right-0 top-full z-50 mt-1 w-48 rounded-xl border border-white/20 bg-neutral-900/95 p-2.5 text-left text-[11px] font-normal leading-relaxed text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/finfo:opacity-100 group-focus-within/finfo:opacity-100">
                              <p className="font-semibold text-white">{fmt.label} (.{fmt.ext})</p>
                              <p className="mt-0.5 text-white/75">{fmt.desc}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </SidebarSection>

                <SidebarSection title="Document & Size" side={sidebarSide}>
                  <SettingRow label="Export PDF" side={sidebarSide}>
                    <button
                      type="button"
                      onClick={() =>
                        updateSettings({
                          targetFormat: { id: 'pdf', label: 'PDF', mime: 'application/pdf', ext: 'pdf' },
                        })
                      }
                      className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
                        currentSettings.targetFormat.id === 'pdf'
                          ? 'bg-white text-black'
                          : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      PDF Document
                    </button>
                  </SettingRow>

                  <SettingRow label="Target Size" side={sidebarSide}>
                    <select
                      value={currentSettings.convertSizePreset}
                      onChange={(e) => updateSettings({ convertSizePreset: e.target.value })}
                      aria-label="Optional target size"
                      className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1.5 text-xs text-white outline-none"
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

                  {currentSettings.convertSizePreset === 'custom' && (
                    <SettingRow label="Custom KB" side={sidebarSide}>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={currentSettings.convertCustomKb}
                        onChange={(e) => updateSettings({ convertCustomKb: e.target.value })}
                        className="no-spinners w-24 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1.5 text-center text-xs text-white outline-none"
                      />
                    </SettingRow>
                  )}
                </SidebarSection>
              </>
            )}

            {tool.id === 'img-resize' && (
              <>
                <SettingRow label="Unit" side={sidebarSide}>
                  <select
                    value={currentSettings.resizeUnit}
                    onChange={(e) => updateSettings({ resizeUnit: e.target.value })}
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
                    value={currentSettings.resizeW}
                    onChange={(e) => updateSettings({ globalTargetKb: '', resizeW: e.target.value })}
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Height" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentSettings.resizeH}
                    onChange={(e) => updateSettings({ globalTargetKb: '', resizeH: e.target.value })}
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="OR Target KB" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentSettings.globalTargetKb}
                    onChange={(e) => updateSettings({ globalTargetKb: e.target.value })}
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
                      onClick={() => updateSettings({ editTab: tab })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        currentSettings.editTab === tab ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </SettingRow>

                {currentSettings.editTab === 'crop' && (
                  <>
                    <SettingRow label="Aspect Ratio" side={sidebarSide}>
                      {['1:1', '16:9', '4:3', 'free', 'custom'].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          onClick={() => updateSettings({ cropRatio: ratio })}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold uppercase ${
                            currentSettings.cropRatio === ratio ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                          }`}
                        >
                          {ratio}
                        </button>
                      ))}
                    </SettingRow>
                    {currentSettings.cropRatio === 'custom' && (
                      <SettingRow label="Custom W:H" side={sidebarSide}>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={currentSettings.customW}
                          onChange={(e) => updateSettings({ customW: e.target.value })}
                          className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
                        />
                        <span className="text-xs text-white/50">:</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={currentSettings.customH}
                          onChange={(e) => updateSettings({ customH: e.target.value })}
                          className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
                        />
                      </SettingRow>
                    )}
                    <SettingRow label="Zoom" side={sidebarSide}>
                      <SliderControl label="Zoom" value={currentSettings.zoomPercent} onChange={(v) => updateSettings({ zoomPercent: v })} min={-100} max={100} unit="%" />
                    </SettingRow>
                    <SettingRow label="Pan X" side={sidebarSide}>
                      <SliderControl label="Pan X" value={currentSettings.panX} onChange={(v) => updateSettings({ panX: v })} min={-50} max={50} />
                    </SettingRow>
                    <SettingRow label="Pan Y" side={sidebarSide}>
                      <SliderControl label="Pan Y" value={currentSettings.panY} onChange={(v) => updateSettings({ panY: v })} min={-50} max={50} />
                    </SettingRow>
                  </>
                )}

                {currentSettings.editTab === 'rotate' && (
                  <>
                    <SettingRow label="Angle" side={sidebarSide}>
                      <SliderControl label="Angle" value={currentSettings.rotateDeg} onChange={(v) => updateSettings({ rotateDeg: v })} min={-180} max={180} unit="°" />
                    </SettingRow>
                    <SettingRow label="Quick Turn" side={sidebarSide}>
                      <button
                        type="button"
                        onClick={() => updateSettings({ rotateDeg: ((currentSettings.rotateDeg + 90 + 180) % 360) - 180 })}
                        className="rounded-md bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-white/20"
                      >
                        90°
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSettings({ flipH: !currentSettings.flipH })}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${currentSettings.flipH ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                      >
                        Flip H
                      </button>
                      <button
                        type="button"
                        onClick={() => updateSettings({ flipV: !currentSettings.flipV })}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${currentSettings.flipV ? 'bg-white text-black' : 'bg-white/10 text-white hover:bg-white/20'}`}
                      >
                        Flip V
                      </button>
                    </SettingRow>
                  </>
                )}

                {currentSettings.editTab === 'filters' && (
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
                      { label: 'Brightness', key: 'brightness', min: 40, max: 180 },
                      { label: 'Contrast', key: 'contrast', min: 40, max: 180 },
                      { label: 'Saturation', key: 'saturate', min: 0, max: 200 },
                      { label: 'Hue', key: 'hue', min: -180, max: 180 },
                      { label: 'Sepia', key: 'sepia', min: 0, max: 100 },
                      { label: 'Grayscale', key: 'grayscale', min: 0, max: 100 },
                      { label: 'Invert', key: 'invert', min: 0, max: 100 },
                      { label: 'Blur', key: 'blur', min: 0, max: 8 },
                      { label: 'Opacity', key: 'opacity', min: 20, max: 100 },
                    ].map((s) => (
                      <SettingRow key={s.label} label={s.label} side={sidebarSide}>
                        <SliderControl
                          label={s.label}
                          value={currentSettings[s.key]}
                          onChange={(v) => updateSettings({ [s.key]: v })}
                          min={s.min}
                          max={s.max}
                        />
                      </SettingRow>
                    ))}
                  </>
                )}

                <SettingRow label="Target KB" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentSettings.globalTargetKb}
                    onChange={(e) => updateSettings({ globalTargetKb: e.target.value })}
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
                    value={currentSettings.manualMode}
                    onChange={(e) => updateSettings({ manualMode: e.target.value })}
                    aria-label="Manual mode"
                    className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
                  >
                    <option value="erase">Erase</option>
                    <option value="restore">Restore</option>
                  </select>
                </SettingRow>
                <SettingRow label="Brush Size" side={sidebarSide}>
                  <SliderControl label="Brush" value={currentSettings.brushSize} onChange={(v) => updateSettings({ brushSize: v })} min={5} max={80} />
                </SettingRow>
                <SettingRow label="Zoom" side={sidebarSide}>
                  <SliderControl label="Zoom" value={currentSettings.bgZoom} onChange={(v) => updateSettings({ bgZoom: v })} min={1} max={3.5} step={0.25} unit="x" />
                </SettingRow>
                <SettingRow label="Auto Level" side={sidebarSide}>
                  <SliderControl label="Auto" value={currentSettings.bgTolerance} onChange={(v) => updateSettings({ bgTolerance: v })} min={10} max={100} />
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
                    onClick={() => updateSettings({ wmMode: 'add' })}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${currentSettings.wmMode === 'add' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ wmMode: 'delete' })}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${currentSettings.wmMode === 'delete' ? 'bg-red-500 text-white' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </SettingRow>

                {currentSettings.wmMode === 'add' ? (
                  <>
                    <SettingRow label="Style" side={sidebarSide}>
                      <select
                        value={currentSettings.watermarkType}
                        onChange={(e) => updateSettings({ watermarkType: e.target.value })}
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
                        value={currentSettings.watermarkText}
                        onChange={(e) => updateSettings({ watermarkText: e.target.value })}
                        placeholder="Watermark text"
                        className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                      />
                    </SettingRow>
                  </>
                ) : (
                  <SettingRow label="Detected" side={sidebarSide}>
                    <select
                      value={currentSettings.selectedRegionId}
                      onChange={(e) => updateSettings({ selectedRegionId: e.target.value })}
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
                    value={currentSettings.globalTargetKb}
                    onChange={(e) => updateSettings({ globalTargetKb: e.target.value })}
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
