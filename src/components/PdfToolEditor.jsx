import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ArrowRight, Download, GripVertical, Info, PanelLeft, PanelRight, ShieldAlert, Trash2 } from 'lucide-react';
import {
  PDF_COMPRESS_OPTIONS,
  PDF_CONVERT_FORMATS,
  buildOrganizedPdf,
  buildProtectedPdfVault,
  compressPdfFile,
  convertPdfToFormat,
  renderPdfPages,
  watermarkPdfFile,
} from '../utils/pdfProcessor';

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
      className={`flex items-center justify-between gap-3 border-b border-white/10 py-2.5 last:border-b-0 ${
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
        className="w-20 accent-white sm:w-24"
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
        className="no-spinners w-11 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
      />
      {unit && <span className="text-xs text-white/50">{unit}</span>}
    </div>
  );
}

export default function PdfToolEditor({ tool, files, onResetFile }) {
  const [pdfEntries, setPdfEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarSide, setSidebarSide] = useState('right');
  const [outputs, setOutputs] = useState({});

  // Convert
  const [convertFmt, setConvertFmt] = useState(PDF_CONVERT_FORMATS[0]);
  const [convertSizePreset, setConvertSizePreset] = useState('');
  const [convertCustomKb, setConvertCustomKb] = useState('150');

  // Organize (Merge / Split / Reorder / Delete)
  const [orgMode, setOrgMode] = useState('merge'); // 'merge' | 'split'
  const [pageItems, setPageItems] = useState([]);
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [organizedResult, setOrganizedResult] = useState(null);
  const tileRefs = useRef({});
  const prevRectsRef = useRef({});

  // Compress
  const [compressOption, setCompressOption] = useState('pdf-target');
  const [targetKb, setTargetKb] = useState('100');

  // Watermark
  const [wmMode, setWmMode] = useState('add');
  const [wmText, setWmText] = useState('CONFIDENTIAL');
  const [wmSize, setWmSize] = useState(36);
  const [wmOpacity, setWmOpacity] = useState(35);
  const [wmRot, setWmRot] = useState(-30);
  const [wmX, setWmX] = useState(35);
  const [wmY, setWmY] = useState(45);
  const [wmColor, setWmColor] = useState('gray');
  const [wmZone, setWmZone] = useState('center');
  const [wmPreviewPages, setWmPreviewPages] = useState({});

  // Protect / OCR
  const [protectMode, setProtectMode] = useState('protect');
  const [password, setPassword] = useState('1234');
  const [maxAttempts, setMaxAttempts] = useState(3);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [breachAction, setBreachAction] = useState('complete');
  const [confidentialLabel, setConfidentialLabel] = useState('CONFIDENTIAL');
  const [ocrLang, setOcrLang] = useState('eng');
  const [ocrFormat, setOcrFormat] = useState('txt');
  const [ocrPreserveLayout, setOcrPreserveLayout] = useState(true);
  const [ocrCleanNoise, setOcrCleanNoise] = useState(true);

  // Render all uploaded PDFs on mount / file change
  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);

    Promise.all(
      files.map(async (file, idx) => {
        const key = `${file.name}-${file.size}-${idx}`;
        const { bytes, pages } = await renderPdfPages(file, 1.15);
        return { key, file, bytes, pages, sizeKb: (file.size / 1024).toFixed(1) };
      })
    )
      .then((loaded) => {
        if (cancelled) return;
        setPdfEntries(loaded);
        const flatPages = loaded.flatMap((entry) =>
          entry.pages.map((p, pIdx) => ({
            id: `${entry.key}-p${p.pageNumber}`,
            fileKey: entry.key,
            fileName: entry.file.name,
            bytes: entry.bytes,
            pageIndex: pIdx,
            dataUrl: p.dataUrl,
          }))
        );
        setPageItems(flatPages);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [files]);

  // Process Convert, Compress, Watermark, Protect/OCR
  useEffect(() => {
    if (!pdfEntries.length || tool.id === 'pdf-organize') return undefined;
    let cancelled = false;

    const run = async () => {
      const nextOut = {};
      const nextWmPages = {};

      const effectiveConvertKb =
        convertSizePreset === 'custom' ? convertCustomKb : convertSizePreset || '';

      for (const entry of pdfEntries) {
        if (tool.id === 'pdf-convert') {
          nextOut[entry.key] = await convertPdfToFormat(entry.file, entry.pages, convertFmt.id, {
            targetKb: effectiveConvertKb,
          });
        } else if (tool.id === 'pdf-compress') {
          nextOut[entry.key] = await compressPdfFile(entry.file, entry.pages, {
            optionId: compressOption,
            targetKb,
          });
        } else if (tool.id === 'pdf-watermark') {
          const res = await watermarkPdfFile(entry.file, {
            mode: wmMode,
            text: wmText,
            fontSize: wmSize,
            opacity: wmOpacity / 100,
            xPct: wmX,
            yPct: wmY,
            rotation: wmRot,
            zone: wmZone,
            color: wmColor,
          });
          nextOut[entry.key] = res;
          nextWmPages[entry.key] = entry.pages;
        } else if (tool.id === 'pdf-protect') {
          if (protectMode === 'ocr') {
            const rawLines = entry.pages.map((p) => {
              const body = ocrCleanNoise ? p.text.replace(/\s{2,}/g, ' ').trim() : p.text;
              return ocrPreserveLayout ? `--- Page ${p.pageNumber} (${ocrLang.toUpperCase()}) ---\n${body}` : body;
            });
            const joined = rawLines.join('\n\n');
            if (ocrFormat === 'json') {
              const json = JSON.stringify({ language: ocrLang, pages: entry.pages.map((p) => ({ page: p.pageNumber, lines: p.lines })) }, null, 2);
              nextOut[entry.key] = { blob: new Blob([json], { type: 'application/json' }), ext: 'json', previewText: json };
            } else {
              nextOut[entry.key] = { blob: new Blob([joined], { type: 'text/plain' }), ext: ocrFormat, previewText: joined };
            }
          } else {
            nextOut[entry.key] = await buildProtectedPdfVault(entry.file.name, entry.pages, {
              password,
              maxAttempts,
              timerSeconds,
              breachAction,
              label: confidentialLabel,
            });
          }
        }
        if (cancelled) return;
      }

      if (!cancelled) {
        setOutputs(nextOut);
        if (tool.id === 'pdf-watermark') setWmPreviewPages(nextWmPages);
      }
    };

    run();
    return () => {
      cancelled = true;
    };
  }, [
    pdfEntries,
    tool.id,
    convertFmt,
    convertSizePreset,
    convertCustomKb,
    compressOption,
    targetKb,
    wmMode,
    wmText,
    wmSize,
    wmOpacity,
    wmRot,
    wmX,
    wmY,
    wmColor,
    wmZone,
    protectMode,
    password,
    maxAttempts,
    timerSeconds,
    breachAction,
    confidentialLabel,
    ocrLang,
    ocrFormat,
    ocrPreserveLayout,
    ocrCleanNoise,
  ]);

  // Process Merge / Split whenever pageItems or orgMode changes
  useEffect(() => {
    if (tool.id !== 'pdf-organize' || !pageItems.length) {
      setOrganizedResult(null);
      return undefined;
    }
    let cancelled = false;
    buildOrganizedPdf(pageItems, orgMode).then((res) => {
      if (!cancelled) setOrganizedResult(res);
    });
    return () => {
      cancelled = true;
    };
  }, [tool.id, pageItems, orgMode]);

  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    if (!prevRects || !Object.keys(prevRects).length) return;
    pageItems.forEach((item) => {
      const el = tileRefs.current[item.id];
      const oldRect = prevRects[item.id];
      if (!el || !oldRect) return;
      const newRect = el.getBoundingClientRect();
      const dx = oldRect.left - newRect.left;
      const dy = oldRect.top - newRect.top;
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        gsap.fromTo(
          el,
          { x: dx, y: dy },
          { x: 0, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform' }
        );
      }
    });
    prevRectsRef.current = {};
  }, [pageItems]);

  const snapshotTileRects = () => {
    const rects = {};
    pageItems.forEach((it) => {
      const el = tileRefs.current[it.id];
      if (el) rects[it.id] = el.getBoundingClientRect();
    });
    prevRectsRef.current = rects;
  };

  const movePageToPosition = (fromIdx, targetOneBased) => {
    const num = Number(targetOneBased);
    if (!Number.isFinite(num)) return;
    const toIdx = Math.max(0, Math.min(pageItems.length - 1, Math.round(num) - 1));
    if (toIdx === fromIdx) return;
    snapshotTileRects();
    setPageItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  const downloadBlob = (blob, name) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadAll = () => {
    if (tool.id === 'pdf-organize' && organizedResult?.blob) {
      downloadBlob(organizedResult.blob, `filation-${orgMode}.${organizedResult.ext}`);
      return;
    }
    pdfEntries.forEach((entry) => {
      const out = outputs[entry.key];
      if (out?.blob) {
        const base = entry.file.name.replace(/\.[^.]+$/, '');
        downloadBlob(out.blob, `${base}-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${out.ext}`);
      }
    });
  };

  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onResetFile}
          className="rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-medium text-white/75 transition-colors hover:bg-white/15 hover:text-white"
        >
          Change File
        </button>

        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={isLoading || (tool.id === 'pdf-organize' ? !organizedResult : Object.keys(outputs).length === 0)}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {tool.id === 'pdf-organize'
            ? orgMode === 'split'
              ? 'Download Split ZIP'
              : 'Download Merged PDF'
            : pdfEntries.length > 1
              ? `Download All (${pdfEntries.length})`
              : 'Download'}
        </button>
      </div>

      {/* Main Split Workspace */}
      <div
        className={`flex flex-1 flex-col gap-4 overflow-hidden md:flex-row ${
          sidebarSide === 'left' ? 'md:flex-row-reverse' : ''
        }`}
      >
        {/* Left/Center (~63%): Actual PDF Page Previews */}
        <div className="max-h-[44vh] flex-1 space-y-4 overflow-y-auto pr-1 md:max-h-none">
          {isLoading ? (
            <div className="flex h-full items-center justify-center text-sm text-white/65">
              Rendering PDF pages…
            </div>
          ) : tool.id === 'pdf-organize' ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {pageItems.map((item, idx) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    if (el) tileRefs.current[item.id] = el;
                    else delete tileRefs.current[item.id];
                  }}
                  draggable
                  onDragStart={(e) => {
                    setDragIndex(idx);
                    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIndex !== idx) setDragOverIndex(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIndex === idx) setDragOverIndex(null);
                  }}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      movePageToPosition(dragIndex, idx + 1);
                    }
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  onDragEnd={() => {
                    setDragIndex(null);
                    setDragOverIndex(null);
                  }}
                  className={`flex flex-col gap-2 rounded-2xl border p-3 transition-all duration-200 ${
                    dragIndex === idx
                      ? 'scale-[0.97] border-white/40 bg-white/10 opacity-50'
                      : dragOverIndex === idx
                        ? 'scale-[1.02] border-white bg-white/15 ring-2 ring-white/50'
                        : 'border-white/15 bg-black/25 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white/75">
                      <GripVertical className="h-4 w-4 cursor-grab text-white/50" />
                      <span className="truncate max-w-[110px]">{item.fileName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        key={`${item.id}-${idx}`}
                        type="text"
                        inputMode="numeric"
                        defaultValue={idx + 1}
                        onBlur={(e) => movePageToPosition(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') movePageToPosition(idx, e.currentTarget.value);
                        }}
                        aria-label={`Page ${idx + 1} position`}
                        title="Type target page number & press Enter"
                        className="no-spinners w-10 rounded border border-white/25 bg-black/40 px-1 py-0.5 text-center text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setPageItems((prev) => prev.filter((p) => p.id !== item.id))}
                        aria-label={`Delete page ${idx + 1}`}
                        className="rounded p-1 text-red-300/80 hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <img
                    src={item.dataUrl}
                    alt={`Page ${idx + 1}`}
                    className="max-h-56 w-full rounded-lg border border-white/15 bg-white object-contain"
                  />
                </div>
              ))}
            </div>
          ) : (
            pdfEntries.map((entry) => {
              const out = outputs[entry.key];
              const rightPages = tool.id === 'pdf-watermark' ? wmPreviewPages[entry.key] : out?.previewPages;
              return (
                <div
                  key={entry.key}
                  className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-black/25 p-4"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <span className="truncate text-xs font-semibold text-white/85">
                      {entry.file.name} · {entry.pages.length} page(s) · {entry.sizeKb} KB
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (out?.blob) {
                          const base = entry.file.name.replace(/\.[^.]+$/, '');
                          downloadBlob(out.blob, `${base}-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${out.ext}`);
                        }
                      }}
                      disabled={!out?.blob}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>

                  {/* Actual PDF Pages Left -> Converted Output Right */}
                  <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto_1fr]">
                    {/* Left: Rendered PDF Pages */}
                    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/15 bg-black/30 p-2.5">
                      {entry.pages.map((p) => (
                        <img
                          key={p.pageNumber}
                          src={p.dataUrl}
                          alt={`Original Page ${p.pageNumber}`}
                          className="w-full rounded border border-white/10 bg-white object-contain"
                        />
                      ))}
                    </div>

                    <ArrowRight className="mx-auto my-auto h-5 w-5 rotate-90 text-white/60 sm:rotate-0" />

                    {/* Right: Actual Output Preview */}
                    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/25 bg-black/35 p-2.5">
                      {out ? (
                        rightPages?.length ? (
                          rightPages.map((p) => (
                            <div
                              key={p.pageNumber}
                              className="relative overflow-hidden rounded border border-slate-300 bg-white p-2 text-slate-900"
                            >
                              {out.previewKind === 'docx' || out.previewKind === 'html' ? (() => {
                                const pageWPt = p.pageWPt || Math.round((p.width || 744) / 1.25);
                                const pageHPt = p.pageHPt || Math.round((p.height || 1052) / 1.25);
                                const hasCoords = (p.structuredLines || []).some((l) => typeof l.topYPt === 'number');
                                if (!p.structuredLines?.length && !(p.embeddedImages || []).length) {
                                  return (
                                    <img
                                      src={p.dataUrl}
                                      alt={`Converted Page ${p.pageNumber}`}
                                      className="w-full rounded border border-slate-200 object-contain"
                                    />
                                  );
                                }
                                return (
                                  <div
                                    className="relative w-full overflow-hidden bg-white text-slate-900"
                                    style={{
                                      aspectRatio: `${pageWPt} / ${pageHPt}`,
                                      containerType: 'inline-size',
                                    }}
                                  >
                                    {(p.vectorRects || []).map((vr, vIdx) => (
                                      <div
                                        key={`vr-${vIdx}`}
                                        className="pointer-events-none absolute"
                                        style={{
                                          left: `${(vr.xPt / pageWPt) * 100}%`,
                                          top: `${(vr.topYPt / pageHPt) * 100}%`,
                                          width: `${(vr.wPt / pageWPt) * 100}%`,
                                          height: `${(vr.hPt / pageHPt) * 100}%`,
                                          backgroundColor: `#${vr.color || 'e2e8f0'}`,
                                        }}
                                      />
                                    ))}
                                    {(p.vectorLines || []).map((vl, lIdx) => (
                                      <div
                                        key={`vl-${lIdx}`}
                                        className="pointer-events-none absolute"
                                        style={{
                                          left: `${(vl.xPt / pageWPt) * 100}%`,
                                          top: `${(vl.topYPt / pageHPt) * 100}%`,
                                          width: `${(vl.wPt / pageWPt) * 100}%`,
                                          height: `${Math.max(0.15, (vl.hPt / pageHPt) * 100)}%`,
                                          backgroundColor: `#${vl.color || '000000'}`,
                                        }}
                                      />
                                    ))}
                                    {(p.embeddedImages || []).map((em, eIdx) => (
                                      <img
                                        key={`img-${eIdx}`}
                                        src={em.dataUrl}
                                        alt={`Embedded visual ${eIdx + 1}`}
                                        className="pointer-events-none absolute object-contain"
                                        style={{
                                          left: `${((em.xPt || 0) / pageWPt) * 100}%`,
                                          top: `${((em.topYPt || 0) / pageHPt) * 100}%`,
                                          width: `${((em.wPt || em.width) / pageWPt) * 100}%`,
                                          height: `${((em.hPt || em.height) / pageHPt) * 100}%`,
                                        }}
                                      />
                                    ))}
                                    {(p.structuredLines || []).map((line, lIdx) => {
                                      const segs = line.segments?.length
                                        ? line.segments
                                        : [{ xPt: line.leftIndentPt || 0, runs: line.runs || [{ str: line.text, fontSize: line.fontSize, fontFamily: line.fontFamily, isBold: line.isBold }] }];
                                      const topPct = hasCoords
                                        ? `${((line.topYPt || 0) / pageHPt) * 100}%`
                                        : undefined;
                                      return segs.map((seg, sIdx) => (
                                        <div
                                          key={`${lIdx}-${sIdx}`}
                                          className={hasCoords ? 'absolute whitespace-pre leading-none' : 'whitespace-pre-wrap leading-snug'}
                                          style={{
                                            left: hasCoords ? `${((seg.xPt || 0) / pageWPt) * 100}%` : undefined,
                                            top: topPct,
                                            marginLeft: !hasCoords ? `${line.leftIndentPct || 0}%` : undefined,
                                          }}
                                        >
                                          {(seg.runs || []).map((r, rIdx) => (
                                            <span
                                              key={rIdx}
                                              style={{
                                                fontFamily: r.fontFamily || 'Calibri',
                                                fontSize: `${(((r.fontSize || 11) / pageWPt) * 100).toFixed(3)}cqw`,
                                                letterSpacing: r.letterSpacingPt
                                                  ? `${((r.letterSpacingPt / pageWPt) * 100).toFixed(3)}cqw`
                                                  : undefined,
                                                fontWeight: r.isBold ? 700 : 400,
                                                fontStyle: r.isItalic ? 'italic' : 'normal',
                                                color: `#${r.color || '111827'}`,
                                              }}
                                            >
                                              {r.str}
                                            </span>
                                          ))}
                                        </div>
                                      ));
                                    })}
                                  </div>
                                );
                              })() : out.previewKind === 'html' ? (
                                <>
                                  {p.text && (
                                    <pre className="mb-2 whitespace-pre-wrap font-sans text-[11px] leading-snug text-slate-800">
                                      {p.text}
                                    </pre>
                                  )}
                                  <img
                                    src={p.dataUrl}
                                    alt={`Converted Page ${p.pageNumber}`}
                                    className="w-full rounded border border-slate-200 object-contain"
                                  />
                                </>
                              ) : (
                                <div className="relative">
                                  <img
                                    src={p.dataUrl}
                                    alt={`Output Page ${p.pageNumber}`}
                                    className="w-full rounded object-contain"
                                  />
                                  {tool.id === 'pdf-watermark' && wmMode === 'add' && wmText.trim() && (
                                    <span
                                      className="pointer-events-none absolute whitespace-nowrap font-bold select-none"
                                      style={{
                                        left: `${wmX}%`,
                                        top: `${wmY}%`,
                                        fontSize: `${Math.max(10, wmSize * 0.45)}px`,
                                        opacity: wmOpacity / 100,
                                        color: wmColor === 'red' ? '#dc2626' : wmColor === 'blue' ? '#2563eb' : wmColor === 'black' ? '#111827' : wmColor === 'white' ? '#f8fafc' : '#64748b',
                                        transform: `translate(-50%, -50%) rotate(${-wmRot}deg)`,
                                      }}
                                    >
                                      {wmText}
                                    </span>
                                  )}
                                  {tool.id === 'pdf-watermark' && wmMode === 'delete' && (
                                    <div
                                      className="pointer-events-none absolute border border-dashed border-red-400/70 bg-white/90"
                                      style={
                                        wmZone === 'header'
                                          ? { top: 0, left: 0, right: 0, height: '12%' }
                                          : wmZone === 'footer'
                                            ? { bottom: 0, left: 0, right: 0, height: '12%' }
                                            : wmZone === 'bottom-right'
                                              ? { bottom: '2%', right: '2%', width: '34%', height: '14%' }
                                              : wmZone === 'all'
                                                ? { inset: '10%', opacity: 0.7 }
                                                : { top: '38%', left: '20%', width: '60%', height: '24%' }
                                      }
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          ))
                        ) : out.previewText ? (
                          <pre className="whitespace-pre-wrap break-words font-mono text-[11px] text-white/90">
                            {out.previewText}
                          </pre>
                        ) : (
                          <div className="flex h-36 flex-col items-center justify-center text-center">
                            <span className="text-sm font-bold uppercase text-white">.{out.ext} Ready</span>
                            <span className="mt-1 text-xs text-white/70">
                              {(out.blob.size / 1024).toFixed(1)} KB
                            </span>
                          </div>
                        )
                      ) : (
                        <div className="flex h-36 items-center justify-center text-xs text-white/50">
                          Processing…
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right/Left (~37%) Section-Wise Options Sidebar */}
        <aside className="flex max-h-[46vh] w-full shrink-0 flex-col rounded-2xl border border-white/15 bg-black/30 p-4 md:max-h-none md:w-[37%] md:min-w-[310px] md:max-w-[430px] md:p-5">
          <div
            className={`mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 ${
              sidebarSide === 'right' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <InfoBadge text={tool.description} />
              <span className="truncate text-xs font-bold uppercase tracking-wider text-white/90 md:text-sm">
                {tool.shortName} Options
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSidebarSide((s) => (s === 'right' ? 'left' : 'right'))}
              className="hidden shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/75 transition-colors hover:bg-white/15 hover:text-white md:inline-flex"
            >
              {sidebarSide === 'right' ? <PanelLeft className="h-3.5 w-3.5" /> : <PanelRight className="h-3.5 w-3.5" />}
              <span>{sidebarSide === 'right' ? 'Left' : 'Right'}</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto pr-1">
            {tool.id === 'pdf-convert' && (
              <>
                <SidebarSection title="Target Size" side={sidebarSide}>
                  <SettingRow label="Target Size" side={sidebarSide}>
                    <select
                      value={convertSizePreset}
                      onChange={(e) => setConvertSizePreset(e.target.value)}
                      aria-label="Optional target size"
                      className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      <option value="">Original</option>
                      <option value="50">50 KB</option>
                      <option value="100">100 KB</option>
                      <option value="200">200 KB</option>
                      <option value="500">500 KB</option>
                      <option value="1000">1000 KB</option>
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
                        className="no-spinners w-24 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1.5 text-center text-xs text-white outline-none"
                      />
                    </SettingRow>
                  )}
                </SidebarSection>

                <SidebarSection title="Target Format (8 Options)" side={sidebarSide}>
                <div className="my-2 grid grid-cols-2 gap-2.5">
                  {PDF_CONVERT_FORMATS.map((fmt) => {
                    const isFmt = convertFmt.id === fmt.id;
                    return (
                      <div
                        key={fmt.id}
                        onClick={() => setConvertFmt(fmt)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') setConvertFmt(fmt);
                        }}
                        className={`relative flex h-12 cursor-pointer items-center justify-center rounded-xl border text-xs font-bold transition-colors ${
                          isFmt
                            ? 'border-white bg-white text-black'
                            : 'border-white/15 bg-white/10 text-white hover:border-white/35 hover:bg-white/15'
                        }`}
                      >
                        <span>{fmt.label}</span>
                        <div
                          className="group/finfo absolute right-1.5 top-1.5 z-20"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span tabIndex={0} className={`inline-flex cursor-help p-0.5 ${isFmt ? 'text-black/50 hover:text-black' : 'text-white/50 hover:text-white'}`}>
                            <Info className="h-3 w-3" />
                          </span>
                          <div className="pointer-events-none absolute right-0 top-full z-50 mt-1 w-48 rounded-xl border border-white/20 bg-neutral-900/95 p-2.5 text-left text-[11px] font-normal leading-relaxed text-white/90 opacity-0 shadow-2xl backdrop-blur-md transition-opacity duration-150 group-hover/finfo:opacity-100 group-focus-within/info:opacity-100">
                            <p className="font-semibold text-white">{fmt.label}</p>
                            <p className="mt-0.5 text-white/75">{fmt.desc}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SidebarSection>
              </>
            )}

            {tool.id === 'pdf-organize' && (
              <SidebarSection title="Merge or Split" side={sidebarSide}>
                <SettingRow label="Mode" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => setOrgMode('merge')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${orgMode === 'merge' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    Merge PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrgMode('split')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${orgMode === 'split' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    Split Pages
                  </button>
                </SettingRow>
                <SettingRow label="Total Pages" side={sidebarSide}>
                  <span className="text-xs font-semibold text-white">{pageItems.length} pages</span>
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id === 'pdf-compress' && (
              <SidebarSection title="Compression (10 Options)" side={sidebarSide}>
                <SettingRow label="Method" side={sidebarSide}>
                  <select
                    value={compressOption}
                    onChange={(e) => setCompressOption(e.target.value)}
                    aria-label="Compression method"
                    className="max-w-[180px] rounded-lg border border-white/20 bg-neutral-900 px-2 py-1.5 text-xs text-white outline-none"
                  >
                    {PDF_COMPRESS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>{opt.label}</option>
                    ))}
                  </select>
                </SettingRow>
                {compressOption === 'pdf-target' && (
                  <SettingRow label="Target KB" side={sidebarSide}>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={targetKb}
                      onChange={(e) => setTargetKb(e.target.value)}
                      className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-center text-xs text-white outline-none"
                    />
                  </SettingRow>
                )}
              </SidebarSection>
            )}

            {tool.id === 'pdf-watermark' && (
              <SidebarSection title="PDF Watermark" side={sidebarSide}>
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
                    <SettingRow label="Text" side={sidebarSide}>
                      <input
                        type="text"
                        value={wmText}
                        onChange={(e) => setWmText(e.target.value)}
                        className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                      />
                    </SettingRow>
                    <SettingRow label="Color" side={sidebarSide}>
                      <select
                        value={wmColor}
                        onChange={(e) => setWmColor(e.target.value)}
                        className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
                      >
                        <option value="gray">Gray</option>
                        <option value="red">Red</option>
                        <option value="blue">Blue</option>
                        <option value="black">Black</option>
                        <option value="white">White</option>
                      </select>
                    </SettingRow>
                    <SettingRow label="Size" side={sidebarSide}>
                      <SliderControl label="Size" value={wmSize} onChange={setWmSize} min={12} max={96} />
                    </SettingRow>
                    <SettingRow label="Opacity" side={sidebarSide}>
                      <SliderControl label="Opacity" value={wmOpacity} onChange={setWmOpacity} min={5} max={100} unit="%" />
                    </SettingRow>
                    <SettingRow label="Angle" side={sidebarSide}>
                      <SliderControl label="Angle" value={wmRot} onChange={setWmRot} min={-90} max={90} unit="°" />
                    </SettingRow>
                    <SettingRow label="Pos X" side={sidebarSide}>
                      <SliderControl label="Pos X" value={wmX} onChange={setWmX} min={0} max={100} unit="%" />
                    </SettingRow>
                    <SettingRow label="Pos Y" side={sidebarSide}>
                      <SliderControl label="Pos Y" value={wmY} onChange={setWmY} min={0} max={100} unit="%" />
                    </SettingRow>
                  </>
                ) : (
                  <SettingRow label="Remove Zone" side={sidebarSide}>
                    <select
                      value={wmZone}
                      onChange={(e) => setWmZone(e.target.value)}
                      className="rounded-lg border border-white/20 bg-neutral-900 px-2.5 py-1 text-xs text-white outline-none"
                    >
                      <option value="center">Center Overlay</option>
                      <option value="bottom-right">Bottom-Right Stamp</option>
                      <option value="header">Top Header</option>
                      <option value="footer">Bottom Footer</option>
                      <option value="all">All Zones</option>
                    </select>
                  </SettingRow>
                )}
              </SidebarSection>
            )}

            {tool.id === 'pdf-protect' && (
              <SidebarSection title="Security & OCR" side={sidebarSide}>
                <SettingRow label="Mode" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => setProtectMode('protect')}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold ${protectMode === 'protect' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    <ShieldAlert className="h-3 w-3" />
                    Protect
                  </button>
                  <button
                    type="button"
                    onClick={() => setProtectMode('ocr')}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${protectMode === 'ocr' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'}`}
                  >
                    OCR Text
                  </button>
                </SettingRow>

                {protectMode === 'protect' && (
                  <>
                    <SettingRow label="Label" side={sidebarSide}>
                      <input
                        type="text"
                        value={confidentialLabel}
                        onChange={(e) => setConfidentialLabel(e.target.value)}
                        className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                      />
                    </SettingRow>
                    <SettingRow label="Password" side={sidebarSide}>
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                      />
                    </SettingRow>
                    <SettingRow label="Max Attempts" side={sidebarSide}>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={maxAttempts}
                        onChange={(e) => setMaxAttempts(Math.max(1, Number(e.target.value) || 3))}
                        className="no-spinners w-16 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                      />
                    </SettingRow>
                    <SettingRow label="Timer (sec)" side={sidebarSide}>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={timerSeconds}
                        onChange={(e) => setTimerSeconds(Math.max(0, Number(e.target.value) || 0))}
                        className="no-spinners w-16 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                      />
                    </SettingRow>
                    <SettingRow label="On Breach" side={sidebarSide}>
                      <select
                        value={breachAction}
                        onChange={(e) => setBreachAction(e.target.value)}
                        className="rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                      >
                        <option value="complete">Complete Self-Destruct</option>
                        <option value="partial">Partial Redaction</option>
                        <option value="lockout">Permanent Lockout</option>
                      </select>
                    </SettingRow>
                  </>
                )}

                {protectMode === 'ocr' && (
                  <>
                    <SettingRow label="Language" side={sidebarSide}>
                      <select
                        value={ocrLang}
                        onChange={(e) => setOcrLang(e.target.value)}
                        className="rounded-lg border border-white/20 bg-neutral-900 px-2 py-1 text-xs text-white outline-none"
                      >
                        <option value="eng">English (ENG)</option>
                        <option value="spa">Spanish (SPA)</option>
                        <option value="fra">French (FRA)</option>
                        <option value="deu">German (DEU)</option>
                        <option value="hin">Hindi (HIN)</option>
                        <option value="auto">Auto-Detect</option>
                      </select>
                    </SettingRow>
                    <SettingRow label="Output" side={sidebarSide}>
                      {['txt', 'json'].map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setOcrFormat(fmt)}
                          className={`rounded-md px-2.5 py-1 text-xs font-semibold uppercase ${
                            ocrFormat === fmt ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                          }`}
                        >
                          {fmt}
                        </button>
                      ))}
                    </SettingRow>
                    <SettingRow label="Layout" side={sidebarSide}>
                      <button
                        type="button"
                        onClick={() => setOcrPreserveLayout((v) => !v)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                          ocrPreserveLayout ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                        }`}
                      >
                        {ocrPreserveLayout ? 'Preserve Pages' : 'Continuous'}
                      </button>
                    </SettingRow>
                    <SettingRow label="Cleanup" side={sidebarSide}>
                      <button
                        type="button"
                        onClick={() => setOcrCleanNoise((v) => !v)}
                        className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                          ocrCleanNoise ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                        }`}
                      >
                        {ocrCleanNoise ? 'Clean Noise: On' : 'Raw'}
                      </button>
                    </SettingRow>
                  </>
                )}
              </SidebarSection>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
