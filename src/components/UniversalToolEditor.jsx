import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import JSZip from 'jszip';
import { ArrowRight, Download, FileText, GripVertical, Info, PanelLeft, PanelRight, Trash2 } from 'lucide-react';
import {
  processDataTool,
  processSpreadsheetTool,
  processTextTool,
  processWebTool,
} from '../utils/textDataProcessor';
import {
  buildSimplePdfBlob,
  inspectBinaryFile,
  processDocumentPackageTool,
  processFontTool,
} from '../utils/docFontProcessor';

const FORMAT_OPTIONS_BY_TOOL = {
  'txt-convert': [
    { id: 'txt', label: 'TXT', desc: 'Universal plain text file readable on any OS.' },
    { id: 'md', label: 'MD', desc: 'Markdown formatted text for docs and READMEs.' },
    { id: 'rtf', label: 'RTF', desc: 'Rich Text Format compatible with Word & WordPad.' },
    { id: 'log', label: 'LOG', desc: 'Standard plain-text log file format.' },
    { id: 'html', label: 'HTML', desc: 'Web-ready HTML document wrapper.' },
    { id: 'pdf', label: 'PDF', desc: 'Printable fixed-layout PDF document.' },
  ],
  'web-convert': [
    { id: 'md', label: 'Markdown', desc: 'Clean readable Markdown extracted from HTML.' },
    { id: 'txt', label: 'Plain Text', desc: 'Readable text with all HTML tags stripped.' },
    { id: 'base64', label: 'Base64', desc: 'Data URI encoded payload for inline embedding.' },
    { id: 'pdf', label: 'PDF', desc: 'Printable PDF document export.' },
  ],
  'data-convert': [
    { id: 'json', label: 'JSON', desc: 'Lightweight structured data for APIs & web apps.' },
    { id: 'xml', label: 'XML', desc: 'Tag-based hierarchical data interchange format.' },
    { id: 'yaml', label: 'YAML', desc: 'Human-readable config & pipeline format.' },
    { id: 'toml', label: 'TOML', desc: 'Clean key-value configuration format.' },
    { id: 'csv', label: 'CSV', desc: 'Comma-separated tabular spreadsheet format.' },
    { id: 'sql', label: 'SQL', desc: 'Ready-to-run SQL INSERT statements.' },
  ],
  'sheet-convert': [
    { id: 'csv', label: 'CSV', desc: 'Universal comma-separated spreadsheet format.' },
    { id: 'tsv', label: 'TSV', desc: 'Tab-separated values for clean data import.' },
    { id: 'xlsx', label: 'XLSX', desc: 'Modern Microsoft Excel workbook extension.' },
    { id: 'ods', label: 'ODS', desc: 'OpenDocument Spreadsheet format.' },
    { id: 'json', label: 'JSON', desc: 'Structured JSON array of row objects.' },
    { id: 'pdf', label: 'PDF', desc: 'Printable PDF table export.' },
  ],
  'font-convert': [
    { id: 'woff2', label: 'WOFF2', desc: 'Ultra-compressed modern web font standard.' },
    { id: 'woff', label: 'WOFF', desc: 'Widely supported compressed web font.' },
    { id: 'ttf', label: 'TTF', desc: 'TrueType desktop & mobile font format.' },
    { id: 'otf', label: 'OTF', desc: 'OpenType font with advanced typography.' },
    { id: 'eot', label: 'EOT', desc: 'Legacy Embedded OpenType web font.' },
    { id: 'css', label: '@font-face', desc: 'CSS stylesheet rule for embedding the font.' },
  ],
  'ebook-convert': [
    { id: 'epub', label: 'EPUB', desc: 'Open reflowable e-book standard.' },
    { id: 'mobi', label: 'MOBI', desc: 'Classic Kindle e-reader format.' },
    { id: 'azw3', label: 'AZW3', desc: 'Modern Kindle KF8 format.' },
    { id: 'fb2', label: 'FB2', desc: 'FictionBook XML e-book format.' },
    { id: 'txt', label: 'TXT', desc: 'Clean extracted plain text.' },
    { id: 'pdf', label: 'PDF', desc: 'Printable fixed-layout PDF book.' },
  ],
  'ppt-convert': [
    { id: 'pptx', label: 'PPTX', desc: 'Modern PowerPoint OpenXML presentation.' },
    { id: 'ppt', label: 'PPT', desc: 'Legacy PowerPoint binary format.' },
    { id: 'odp', label: 'ODP', desc: 'OpenDocument Presentation format.' },
    { id: 'key', label: 'KEY', desc: 'Apple Keynote presentation format.' },
    { id: 'txt', label: 'Notes TXT', desc: 'Extracted slide text & notes.' },
    { id: 'pdf', label: 'PDF', desc: 'Fixed-layout PDF slide deck.' },
  ],
  'doc-convert': [
    { id: 'docx', label: 'DOCX', desc: 'Modern Microsoft Word OpenXML format.' },
    { id: 'doc', label: 'DOC', desc: 'Legacy Word binary document.' },
    { id: 'odt', label: 'ODT', desc: 'OpenDocument Text format.' },
    { id: 'rtf', label: 'RTF', desc: 'Cross-platform Rich Text Format.' },
    { id: 'txt', label: 'TXT', desc: 'Clean extracted plain text.' },
    { id: 'pdf', label: 'PDF', desc: 'Print-ready PDF document.' },
  ],
  'pdf-convert': [
    { id: 'docx', label: 'Word', desc: 'Editable Word document format.' },
    { id: 'txt', label: 'TXT', desc: 'Extracted plain text from PDF.' },
    { id: 'html', label: 'HTML', desc: 'Web-friendly HTML document.' },
    { id: 'pdf', label: 'PDF', desc: 'Clean re-packaged PDF document.' },
  ],
};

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

function parseTablePreviewRows(text, maxRows = 12) {
  if (!text) return [];
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, maxRows);
  if (!lines.length) return [];
  const first = lines[0];
  const delim = first.includes('\t') ? '\t' : first.includes(';') ? ';' : first.includes('|') ? '|' : ',';
  return lines.map((line) => line.split(delim).map((cell) => cell.trim().replace(/^"|"$/g, '')));
}

function parseJsonTableRows(jsonText, maxRows = 12) {
  try {
    const data = JSON.parse(jsonText);
    if (!Array.isArray(data) || !data.length) return [];
    const keys = Object.keys(data[0]).slice(0, 6);
    const rows = [keys];
    data.slice(0, maxRows - 1).forEach((obj) => {
      rows.push(keys.map((k) => String(obj?.[k] ?? '')));
    });
    return rows;
  } catch {
    return [];
  }
}

function ExcelGrid({ rows }) {
  const maxCols = Math.min(6, Math.max(...rows.map((r) => r.length), 1));
  return (
    <div className="overflow-x-auto rounded border border-slate-300 bg-white text-slate-900">
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr className="bg-slate-200/80 text-slate-600">
            <th className="w-7 border-b border-r border-slate-300 px-1 py-0.5 text-center font-semibold">#</th>
            {Array.from({ length: maxCols }).map((_, cIdx) => (
              <th key={cIdx} className="border-b border-r border-slate-300 px-1.5 py-0.5 text-center font-semibold last:border-r-0">
                {String.fromCharCode(65 + cIdx)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rIdx) => (
            <tr key={rIdx} className={rIdx === 0 ? 'bg-emerald-50/70 font-bold' : 'border-t border-slate-200 hover:bg-slate-50'}>
              <td className="border-r border-slate-300 bg-slate-100 px-1 py-1 text-center font-semibold text-slate-500">
                {rIdx + 1}
              </td>
              {Array.from({ length: maxCols }).map((_, cIdx) => (
                <td key={cIdx} className="max-w-[110px] truncate border-r border-slate-200 px-1.5 py-1 last:border-r-0">
                  {row[cIdx] || '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StructuredPageCard({ page }) {
  const isSlide = page.kind === 'pptx';
  return (
    <div
      className={`space-y-2 rounded border border-slate-300 bg-white p-3 text-slate-900 shadow-sm ${
        isSlide ? 'flex aspect-video flex-col justify-between bg-gradient-to-br from-white to-slate-50' : ''
      }`}
    >
      <div className="flex items-center justify-between border-b border-slate-200 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
        <span>{page.title || (page.kind === 'pptx' ? `Slide ${page.pageNumber}` : `Page ${page.pageNumber}`)}</span>
        {page.kind && <span>{page.kind}</span>}
      </div>
      {(page.blocks || []).map((b, bIdx) =>
        b.type === 'table' ? (
          <div key={bIdx} className="overflow-x-auto">
            <table className="w-full border-collapse border border-slate-300 text-[10px]">
              <tbody>
                {(b.rows || []).map((row, rIdx) => (
                  <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-100 font-bold' : 'border-t border-slate-200'}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="border-r border-slate-300 px-1.5 py-1 last:border-r-0">
                        {cell || '—'}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p
            key={bIdx}
            className={b.type === 'heading' ? 'pt-1 text-[13px] font-bold leading-snug text-slate-900' : 'text-[11px] leading-relaxed text-slate-800'}
          >
            {(b.runs || [{ text: b.text }]).map((r, rIdx) => (
              <span
                key={rIdx}
                style={{
                  fontWeight: r.bold ? 700 : 400,
                  fontStyle: r.italic ? 'italic' : 'normal',
                  color: r.color ? `#${r.color}` : '#111827',
                }}
              >
                {r.text}
              </span>
            ))}
          </p>
        )
      )}
      {(!page.blocks || !page.blocks.length) && (
        <p className="text-[11px] text-slate-500">{page.text || 'Empty page'}</p>
      )}
    </div>
  );
}

const createDefaultSettings = (toolId) => {
  const formats = FORMAT_OPTIONS_BY_TOOL[toolId];
  return {
    targetExt: formats?.[0]?.id || 'txt',
    convertSizePreset: '',
    convertCustomKb: '100',
    targetKb: '100',
    caseMode: 'none',
    eol: 'lf',
    cleanWhitespace: false,
    findPattern: '',
    replaceText: '',
    dedup: true,
    sortOrder: 'none',
    lineLimit: 50,
    splitMode: 'split',
    minify: false,
    outDelim: 'semi',
    wmMode: 'add',
    watermark: 'CONFIDENTIAL',
    fontSize: 26,
    sampleText: 'The quick brown fox jumps over the lazy dog.',
    metaTitle: '',
    metaAuthor: '',
  };
};

const TEXT_CATEGORIES = new Set(['text', 'web', 'data', 'spreadsheets']);

export default function UniversalToolEditor({ category, tool, files, onResetFile }) {
  const [entries, setEntries] = useState([]);
  const [outputs, setOutputs] = useState({});
  const [sidebarSide, setSidebarSide] = useState('right');
  const [applyToAll, setApplyToAll] = useState(true);
  const [activeKey, setActiveKey] = useState(null);
  const [settingsByKey, setSettingsByKey] = useState({});
  const [fontFamilyLoaded, setFontFamilyLoaded] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [splitPageItems, setSplitPageItems] = useState([]);
  const [mergedOutput, setMergedOutput] = useState(null);
  const tileRefs = useRef({});
  const prevRectsRef = useRef({});

  useLayoutEffect(() => {
    const prevRects = prevRectsRef.current;
    if (!prevRects || !Object.keys(prevRects).length) return;
    splitPageItems.forEach((item) => {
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
  }, [splitPageItems]);

  const snapshotTileRects = () => {
    const rects = {};
    splitPageItems.forEach((it) => {
      const el = tileRefs.current[it.id];
      if (el) rects[it.id] = el.getBoundingClientRect();
    });
    prevRectsRef.current = rects;
  };

  const moveEntryToPosition = (fromIdx, targetNumStr) => {
    const num = parseInt(targetNumStr, 10);
    if (!Number.isFinite(num) || num < 1 || num > splitPageItems.length) return;
    const toIdx = num - 1;
    if (fromIdx === toIdx) return;
    snapshotTileRects();
    setSplitPageItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next;
    });
  };

  useEffect(() => {
    const items = files.map((file, idx) => ({
      key: `${file.name}-${file.size}-${idx}`,
      file,
    }));
    setEntries(items);
    setActiveKey(items[0]?.key || null);
    setSettingsByKey((prev) => {
      const next = {};
      items.forEach((it) => {
        next[it.key] = prev[it.key] || createDefaultSettings(tool.id);
      });
      return next;
    });
  }, [files, tool.id]);

  const currentSettings = settingsByKey[activeKey] || settingsByKey[entries[0]?.key] || createDefaultSettings(tool.id);

  const updateSettings = (patch) => {
    setSettingsByKey((prev) => {
      const next = { ...prev };
      if (applyToAll || entries.length <= 1) {
        entries.forEach((e) => {
          next[e.key] = { ...(next[e.key] || createDefaultSettings(tool.id)), ...patch };
        });
      } else if (activeKey) {
        next[activeKey] = { ...(next[activeKey] || createDefaultSettings(tool.id)), ...patch };
      }
      return next;
    });
  };

  useEffect(() => {
    if (!entries.length) return undefined;
    let cancelled = false;
    const loadedFonts = [];

    const runAll = async () => {
      const nextOutputs = {};

      for (const entry of entries) {
        const s = settingsByKey[entry.key] || createDefaultSettings(tool.id);
        const { file } = entry;

        if (TEXT_CATEGORIES.has(category.id)) {
          const text = await file.text();
          if (cancelled) return;
          let res;
          if (category.id === 'text') {
            res = processTextTool(tool.id, text, { baseName: file.name, ...s });
          } else if (category.id === 'web') {
            res = processWebTool(tool.id, text, s);
          } else if (category.id === 'data') {
            res = processDataTool(tool.id, text, s);
          } else {
            res = processSpreadsheetTool(tool.id, text, { ...s, rowLimit: s.lineLimit });
          }
          const wantsPdf = s.targetExt === 'pdf' || tool.id.includes('to-pdf');
          const blob = wantsPdf
            ? buildSimplePdfBlob(res.content)
            : new Blob([res.content], { type: res.mime || 'text/plain' });
          nextOutputs[entry.key] = {
            sourcePreview: text.slice(0, 1200),
            outputPreview: res.content.slice(0, 1200),
            rawSourceText: text,
            rawOutputText: res.content,
            sourceExt: file.name.split('.').pop()?.toLowerCase() || 'txt',
            metaLabel: `${(file.size / 1024).toFixed(1)} KB · ${text.split(/\r?\n/).length} lines`,
            blob,
            ext: wantsPdf ? 'pdf' : res.ext,
          };
          continue;
        }

        if (category.id === 'fonts') {
          if (entry.key === activeKey || entries.length === 1) {
            try {
              const buf = await file.arrayBuffer();
              const familyName = `filation-preview-${Date.now()}`;
              const face = new FontFace(familyName, buf);
              await face.load();
              document.fonts.add(face);
              loadedFonts.push(face);
              if (!cancelled) setFontFamilyLoaded(familyName);
            } catch {
              if (!cancelled) setFontFamilyLoaded(null);
            }
          }
          const res = await processFontTool(tool.id, file, { targetExt: s.targetExt });
          if (cancelled) return;
          const blob = res.blob || new Blob([res.content], { type: res.mime || 'text/plain' });
          nextOutputs[entry.key] = {
            sourcePreview: `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
            outputPreview: res.content || `Converted font ready (${(blob.size / 1024).toFixed(1)} KB · .${res.ext})`,
            rawSourceText: `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
            rawOutputText: res.content || '',
            metaLabel: `${(file.size / 1024).toFixed(1)} KB · Font`,
            blob,
            ext: res.ext,
          };
          continue;
        }

        // E-books, Presentations, Documents
        const inspected = await inspectBinaryFile(file);
        const res = await processDocumentPackageTool(category.id, tool.id, file, {
          watermark: s.watermark,
          wmMode: s.wmMode,
          targetExt: s.targetExt,
          targetKb: s.targetKb,
          metaTitle: s.metaTitle,
          metaAuthor: s.metaAuthor,
        });
        if (cancelled) return;
        const blob = res.blob || new Blob([res.content], { type: res.mime || 'text/plain' });
        nextOutputs[entry.key] = {
          sourcePreview: inspected.extractedText.slice(0, 1200) || `${file.name} (${inspected.sizeKb} KB)`,
          outputPreview: res.previewText.slice(0, 1200),
          rawSourceText: inspected.extractedText,
          rawOutputText: res.previewText,
          sourcePages: inspected.structuredPages || [],
          outputPages: res.structuredPages || inspected.structuredPages || [],
          metaLabel: `${inspected.sizeKb} KB${inspected.estimatedPages ? ` · ${inspected.estimatedPages} page(s)` : ''}`,
          blob,
          ext: res.ext,
        };
      }

      if (!cancelled) {
        setOutputs(nextOutputs);
        if (tool.id.includes('split')) {
          const allPages = [];
          entries.forEach((entry) => {
            const out = nextOutputs[entry.key];
            if (out?.sourcePages?.length) {
              out.sourcePages.forEach((sp, pIdx) => {
                allPages.push({
                  id: `${entry.key}-p${pIdx + 1}`,
                  fileName: entry.file.name,
                  page: sp,
                  text: sp.text || '',
                });
              });
            } else {
              const limit = Math.max(10, Number(settingsByKey[entry.key]?.lineLimit) || 50);
              const lines = (out?.rawSourceText || '').split(/\r?\n/);
              for (let i = 0; i < Math.max(1, lines.length); i += limit) {
                const chunk = lines.slice(i, i + limit).join('\n');
                const pageNum = Math.floor(i / limit) + 1;
                allPages.push({
                  id: `${entry.key}-c${pageNum}`,
                  fileName: entry.file.name,
                  page: {
                    pageNumber: pageNum,
                    kind: entry.file.name.split('.').pop()?.toLowerCase() || 'txt',
                    blocks: chunk.split(/\r?\n/).slice(0, 20).map((l) => ({
                      type: 'paragraph',
                      runs: [{ text: l, bold: false, italic: false, size: 10.5 }],
                      text: l,
                    })),
                    text: chunk,
                  },
                  text: chunk,
                });
              }
            }
          });
          setSplitPageItems(allPages);
        } else {
          setSplitPageItems([]);
          setMergedOutput(null);
        }
      }
    };

    runAll();
    return () => {
      cancelled = true;
      loadedFonts.forEach((f) => document.fonts.delete(f));
    };
  }, [entries, settingsByKey, category.id, tool.id, activeKey]);

  const downloadOne = (entry, out) => {
    if (!out?.blob) return;
    const url = URL.createObjectURL(out.blob);
    const base = entry.file.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${out.ext}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const isSplitOrMergeTool = tool.id.includes('split');
  const isMergeMode = isSplitOrMergeTool && currentSettings.splitMode === 'merge';

  const handleDownloadAll = async () => {
    if (isSplitOrMergeTool && splitPageItems.length > 0) {
      if (isMergeMode) {
        const combined = splitPageItems.map((it) => it.text).join('\n\n');
        const firstExt = entries[0]?.file.name.split('.').pop()?.toLowerCase() || 'txt';
        const url = URL.createObjectURL(new Blob([combined], { type: 'text/plain' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `merged-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${firstExt}`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else {
        const zip = new JSZip();
        splitPageItems.forEach((it, idx) => {
          zip.file(`page-${idx + 1}.txt`, it.text || '');
        });
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `split-pages-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.zip`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
      return;
    }
    if (isMergeMode && mergedOutput?.blob) {
      const url = URL.createObjectURL(mergedOutput.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `merged-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${mergedOutput.ext}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return;
    }
    entries.forEach((e) => {
      const out = outputs[e.key];
      if (out) downloadOne(e, out);
    });
  };

  const formatOptions = FORMAT_OPTIONS_BY_TOOL[tool.id];
  const activeEntry = entries.find((e) => e.key === activeKey) || entries[0];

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
          {entries.length > 1 && (
            <button
              type="button"
              onClick={() => setApplyToAll((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                applyToAll
                  ? 'border-white bg-white text-black'
                  : 'border-white/25 bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              {applyToAll ? `Select All (${entries.length})` : 'Individual Mode'}
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handleDownloadAll}
          disabled={isSplitOrMergeTool ? splitPageItems.length === 0 : Object.keys(outputs).length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {isSplitOrMergeTool
            ? isMergeMode
              ? `Download Merged (${splitPageItems.length})`
              : `Download Split ZIP (${splitPageItems.length})`
            : entries.length > 1
              ? `Download All (${entries.length})`
              : 'Download'}
        </button>
      </div>

      {/* Adaptive Split Workspace: Stacked on Smartphone, ~63% Previews + ~37% Sectioned Sidebar on Laptop/Desktop */}
      <div
        className={`flex flex-1 flex-col gap-4 overflow-hidden md:flex-row ${
          sidebarSide === 'left' ? 'md:flex-row-reverse' : ''
        }`}
      >
        {/* File Previews Area (Matches PdfToolEditor UI/UX) */}
        <div className="max-h-[44vh] flex-1 space-y-3 overflow-y-auto pr-1 md:max-h-none">
          {isSplitOrMergeTool ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {splitPageItems.map((item, idx) => (
                <div
                  key={item.id}
                  ref={(el) => {
                    if (el) tileRefs.current[item.id] = el;
                    else delete tileRefs.current[item.id];
                  }}
                  draggable
                  onDragStart={(e) => {
                    setDragIdx(idx);
                    if (e.dataTransfer) e.dataTransfer.effectAllowed = 'move';
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverIdx !== idx) setDragOverIdx(idx);
                  }}
                  onDragLeave={() => {
                    if (dragOverIdx === idx) setDragOverIdx(null);
                  }}
                  onDrop={() => {
                    if (dragIdx !== null && dragIdx !== idx) {
                      moveEntryToPosition(dragIdx, String(idx + 1));
                    }
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  onDragEnd={() => {
                    setDragIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`flex flex-col gap-2 rounded-2xl border p-3 transition-all duration-200 ${
                    dragIdx === idx
                      ? 'scale-[0.97] border-white/40 bg-white/10 opacity-50'
                      : dragOverIdx === idx
                        ? 'scale-[1.02] border-white bg-white/15 ring-2 ring-white/50'
                        : 'border-white/15 bg-black/30 hover:border-white/35'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-white/75">
                      <GripVertical className="h-4 w-4 cursor-grab text-white/50" />
                      <span className="max-w-[110px] truncate">{item.fileName}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        key={`${item.id}-${idx}`}
                        type="text"
                        inputMode="numeric"
                        defaultValue={idx + 1}
                        onBlur={(e) => moveEntryToPosition(idx, e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') moveEntryToPosition(idx, e.currentTarget.value);
                        }}
                        aria-label={`Page ${idx + 1} position`}
                        title="Type target page number & press Enter"
                        className="no-spinners w-10 rounded border border-white/25 bg-black/40 px-1 py-0.5 text-center text-xs font-bold text-white outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          snapshotTileRects();
                          setSplitPageItems((prev) => prev.filter((it) => it.id !== item.id));
                        }}
                        aria-label={`Remove page ${idx + 1}`}
                        className="rounded p-1 text-red-300/80 hover:bg-red-500/20 hover:text-red-200"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-56 overflow-y-auto">
                    <StructuredPageCard page={item.page} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            entries.map((entry) => {
              const out = outputs[entry.key];
              const isFocused = !applyToAll && activeKey === entry.key;
              const srcRows = category.id === 'spreadsheets' ? parseTablePreviewRows(out?.rawSourceText) : [];
              const outRows =
                category.id === 'spreadsheets'
                  ? out?.ext === 'json'
                    ? parseJsonTableRows(out?.rawOutputText)
                    : parseTablePreviewRows(out?.rawOutputText)
                  : [];
              const isSvgSource = category.id === 'web' && (entry.file.name.toLowerCase().endsWith('.svg') || tool.id === 'svg-opt') && out?.rawSourceText?.includes('<svg');

              return (
                <div
                  key={entry.key}
                  onClick={() => {
                    if (entries.length > 1) {
                      setApplyToAll(false);
                      setActiveKey(entry.key);
                    }
                  }}
                  className={`flex flex-col gap-3 rounded-2xl border p-4 transition-colors ${
                    entries.length > 1 ? 'cursor-pointer' : ''
                  } ${
                    isFocused
                      ? 'border-white bg-white/10 ring-1 ring-white/40'
                      : 'border-white/15 bg-black/25 hover:border-white/30'
                  }`}
                >
                  {/* Card Header Bar (Matches PdfToolEditor) */}
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <div className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-white/85">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-white/65" />
                      <span className="truncate">
                        {entry.file.name} · {out?.metaLabel || `${(entry.file.size / 1024).toFixed(1)} KB`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (out) downloadOne(entry, out);
                      }}
                      disabled={!out?.blob}
                      aria-label={`Download ${entry.file.name}`}
                      className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>

                  {/* Actual Source Left -> Converted Output Right (Matches PdfToolEditor) */}
                  <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-[1fr_auto_1fr]">
                    {/* Left: Rendered Source */}
                    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/15 bg-black/30 p-2.5">
                      {out?.sourcePages?.length ? (
                        out.sourcePages.slice(0, 6).map((pg) => (
                          <StructuredPageCard key={pg.pageNumber} page={pg} />
                        ))
                      ) : (
                        <div className="overflow-hidden rounded border border-slate-300 bg-white p-2.5 text-slate-900">
                          {category.id === 'fonts' && fontFamilyLoaded ? (
                            <div className="space-y-1.5">
                              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Original Font</div>
                              <p style={{ fontFamily: fontFamilyLoaded, fontSize: '20px' }} className="leading-snug text-slate-900">
                                {currentSettings.sampleText || 'The quick brown fox jumps over the lazy dog.'}
                              </p>
                              <p style={{ fontFamily: fontFamilyLoaded, fontSize: '13px' }} className="text-slate-600">
                                ABCDEFGHIJKLMNOPQRSTUVWXYZ 0123456789
                              </p>
                            </div>
                          ) : srcRows.length > 0 ? (
                            <ExcelGrid rows={srcRows} />
                          ) : isSvgSource ? (
                            <div className="flex max-h-56 items-center justify-center overflow-hidden p-2">
                              <img
                                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(out.rawSourceText)}`}
                                alt="Original SVG preview"
                                className="max-h-48 max-w-full object-contain"
                              />
                            </div>
                          ) : (
                            <pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-relaxed text-slate-800">
                              {out?.sourcePreview || 'Loading…'}
                            </pre>
                          )}
                        </div>
                      )}
                    </div>

                    <ArrowRight className="mx-auto my-auto h-5 w-5 rotate-90 text-white/60 sm:rotate-0" />

                    {/* Right: Actual Converted Output */}
                    <div className="max-h-72 space-y-2 overflow-y-auto rounded-xl border border-white/25 bg-black/35 p-2.5">
                      {out ? (
                        out.outputPages?.length ? (
                          out.outputPages.slice(0, 6).map((pg) => (
                            <StructuredPageCard key={pg.pageNumber} page={pg} />
                          ))
                        ) : (
                          <div className="overflow-hidden rounded border border-slate-300 bg-white p-2.5 text-slate-900">
                            <div className="mb-2 flex items-center justify-between border-b border-slate-200 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                              <span>.{out.ext}</span>
                              {out.blob && <span>{(out.blob.size / 1024).toFixed(1)} KB</span>}
                            </div>
                            {category.id === 'fonts' && fontFamilyLoaded && tool.id === 'font-preview' ? (
                              <div className="space-y-1.5">
                                <p
                                  className="leading-snug text-slate-900"
                                  style={{ fontFamily: fontFamilyLoaded, fontSize: `${currentSettings.fontSize}px` }}
                                >
                                  {currentSettings.sampleText || 'The quick brown fox jumps over the lazy dog.'}
                                </p>
                              </div>
                            ) : outRows.length > 0 ? (
                              <ExcelGrid rows={outRows} />
                            ) : isSvgSource && out.rawOutputText?.includes('<svg') ? (
                              <div className="flex max-h-56 items-center justify-center overflow-hidden p-2">
                                <img
                                  src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(out.rawOutputText)}`}
                                  alt="Converted SVG preview"
                                  className="max-h-48 max-w-full object-contain"
                                />
                              </div>
                            ) : (
                              <pre className="whitespace-pre-wrap break-words font-sans text-[11px] leading-relaxed text-slate-800">
                                {out.outputPreview || 'Ready'}
                              </pre>
                            )}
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

        {/* Section-Wise Options Sidebar (Right by default on Laptop/Desktop, stacked below on Smartphone) */}
        <aside className="flex max-h-[46vh] w-full shrink-0 flex-col rounded-2xl border border-white/15 bg-black/30 p-4 md:max-h-none md:w-[37%] md:min-w-[310px] md:max-w-[430px] md:p-5">
          <div
            className={`mb-3 flex items-center justify-between border-b border-white/10 pb-2.5 ${
              sidebarSide === 'right' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <InfoBadge text={tool.description} />
              <span className="truncate text-xs font-bold uppercase tracking-wider text-white/90 md:text-sm">
                {applyToAll || entries.length <= 1 ? `${tool.shortName} Options` : activeEntry?.file.name}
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
            {tool.id.endsWith('-convert') && (
              <SidebarSection title="Target Size" side={sidebarSide}>
                <SettingRow label="Target Size" side={sidebarSide}>
                  <select
                    value={currentSettings.convertSizePreset}
                    onChange={(e) => updateSettings({ convertSizePreset: e.target.value })}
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
            )}

            {formatOptions && (
              <SidebarSection title="Output Format" side={sidebarSide}>
                <div className="my-2 grid grid-cols-2 gap-2.5">
                  {formatOptions.map((fmt) => {
                    const isFmt = currentSettings.targetExt === fmt.id;
                    return (
                      <div
                        key={fmt.id}
                        onClick={() => updateSettings({ targetExt: fmt.id })}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') updateSettings({ targetExt: fmt.id });
                        }}
                        className={`relative flex h-12 cursor-pointer items-center justify-center rounded-xl border text-xs font-bold transition-colors md:text-sm ${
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
                            <p className="font-semibold text-white">{fmt.label}</p>
                            <p className="mt-0.5 text-white/75">{fmt.desc}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </SidebarSection>
            )}

            {tool.id === 'txt-edit' && (
              <SidebarSection title="Text Formatting" side={sidebarSide}>
                <SettingRow label="Case" side={sidebarSide}>
                  {['none', 'upper', 'lower', 'title'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateSettings({ caseMode: m })}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold uppercase ${
                        currentSettings.caseMode === m ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </SettingRow>
                <SettingRow label="Line Endings" side={sidebarSide}>
                  {['lf', 'crlf', 'cr'].map((e) => (
                    <button
                      key={e}
                      type="button"
                      onClick={() => updateSettings({ eol: e })}
                      className={`rounded-md px-2 py-1 text-[11px] font-semibold uppercase ${
                        currentSettings.eol === e ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {e}
                    </button>
                  ))}
                </SettingRow>
                <SettingRow label="Whitespace" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => updateSettings({ cleanWhitespace: !currentSettings.cleanWhitespace })}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      currentSettings.cleanWhitespace ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    Trim &amp; Clean
                  </button>
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id === 'txt-regex' && (
              <SidebarSection title="Search & Lines" side={sidebarSide}>
                <SettingRow label="Find Regex" side={sidebarSide}>
                  <input
                    type="text"
                    value={currentSettings.findPattern}
                    onChange={(e) => updateSettings({ findPattern: e.target.value })}
                    placeholder="Pattern"
                    className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Replace" side={sidebarSide}>
                  <input
                    type="text"
                    value={currentSettings.replaceText}
                    onChange={(e) => updateSettings({ replaceText: e.target.value })}
                    placeholder="Replacement"
                    className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Duplicates" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => updateSettings({ dedup: !currentSettings.dedup })}
                    className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                      currentSettings.dedup ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    Remove Dupes
                  </button>
                </SettingRow>
              </SidebarSection>
            )}

            {(tool.id === 'web-format' || tool.id === 'json-format') && (
              <SidebarSection title="Code Style" side={sidebarSide}>
                <SettingRow label="Formatting" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => updateSettings({ minify: !currentSettings.minify })}
                    className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                      currentSettings.minify ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    {currentSettings.minify ? 'Minified' : 'Pretty Print'}
                  </button>
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id === 'csv-delim' && (
              <SidebarSection title="CSV Delimiter" side={sidebarSide}>
                <SettingRow label="Delimiter" side={sidebarSide}>
                  {['comma', 'semi', 'tab', 'pipe'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateSettings({ outDelim: d })}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase ${
                        currentSettings.outDelim === d ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id === 'pdf-watermark' && (
              <SidebarSection title="Watermark & Sign" side={sidebarSide}>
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
                {currentSettings.wmMode === 'add' && (
                  <SettingRow label="Stamp Text" side={sidebarSide}>
                    <input
                      type="text"
                      value={currentSettings.watermark}
                      onChange={(e) => updateSettings({ watermark: e.target.value })}
                      className="w-32 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                    />
                  </SettingRow>
                )}
              </SidebarSection>
            )}

            {tool.id === 'font-preview' && (
              <SidebarSection title="Specimen Controls" side={sidebarSide}>
                <SettingRow label="Sample Text" side={sidebarSide}>
                  <input
                    type="text"
                    value={currentSettings.sampleText}
                    onChange={(e) => updateSettings({ sampleText: e.target.value })}
                    placeholder="Preview text"
                    className="w-36 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Font Size" side={sidebarSide}>
                  <input
                    type="range"
                    min="14"
                    max="56"
                    value={currentSettings.fontSize}
                    onChange={(e) => updateSettings({ fontSize: Number(e.target.value) })}
                    className="w-24 accent-white"
                  />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={currentSettings.fontSize}
                    onChange={(e) => {
                      const n = Number(e.target.value);
                      if (Number.isFinite(n)) updateSettings({ fontSize: Math.max(14, Math.min(56, n)) });
                    }}
                    className="no-spinners w-12 rounded border border-white/20 bg-black/35 px-1 py-0.5 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id.includes('split') && (
              <SidebarSection title="Merge or Split" side={sidebarSide}>
                <SettingRow label="Mode" side={sidebarSide}>
                  <button
                    type="button"
                    onClick={() => updateSettings({ splitMode: 'split' })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      currentSettings.splitMode !== 'merge' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    Split
                  </button>
                  <button
                    type="button"
                    onClick={() => updateSettings({ splitMode: 'merge' })}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      currentSettings.splitMode === 'merge' ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
                    }`}
                  >
                    Merge
                  </button>
                </SettingRow>
                {currentSettings.splitMode === 'merge' ? (
                  <SettingRow label="Total Files" side={sidebarSide}>
                    <span className="text-xs font-semibold text-white">{entries.length} files</span>
                  </SettingRow>
                ) : (
                  <SettingRow label="Max Lines/Rows" side={sidebarSide}>
                    <input
                      type="range"
                      min="10"
                      max="500"
                      step="10"
                      value={Math.min(500, Math.max(10, Number(currentSettings.lineLimit) || 50))}
                      onChange={(e) => updateSettings({ lineLimit: Number(e.target.value) })}
                      className="w-20 accent-white"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      value={currentSettings.lineLimit}
                      onChange={(e) => updateSettings({ lineLimit: e.target.value })}
                      className="no-spinners w-14 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                    />
                  </SettingRow>
                )}
              </SidebarSection>
            )}

            {(tool.id === 'ebook-optimize' || tool.id === 'ppt-compress' || tool.id === 'doc-compress') && (
              <SidebarSection title="Compression Target" side={sidebarSide}>
                <SettingRow label="Target KB" side={sidebarSide}>
                  <input
                    type="range"
                    min="10"
                    max="2000"
                    step="10"
                    value={Math.min(2000, Math.max(10, Number(currentSettings.targetKb) || 100))}
                    onChange={(e) => updateSettings({ targetKb: e.target.value })}
                    className="w-20 accent-white"
                  />
                  <input
                    type="text"
                    inputMode="decimal"
                    value={currentSettings.targetKb}
                    onChange={(e) => updateSettings({ targetKb: e.target.value })}
                    className="no-spinners w-16 rounded-lg border border-white/20 bg-black/35 px-2 py-1 text-center text-xs text-white outline-none"
                  />
                </SettingRow>
              </SidebarSection>
            )}

            {tool.id === 'ebook-meta' && (
              <SidebarSection title="Book Metadata" side={sidebarSide}>
                <SettingRow label="Title" side={sidebarSide}>
                  <input
                    type="text"
                    value={currentSettings.metaTitle}
                    onChange={(e) => updateSettings({ metaTitle: e.target.value })}
                    placeholder="Book title"
                    className="w-36 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                  />
                </SettingRow>
                <SettingRow label="Author" side={sidebarSide}>
                  <input
                    type="text"
                    value={currentSettings.metaAuthor}
                    onChange={(e) => updateSettings({ metaAuthor: e.target.value })}
                    placeholder="Author name"
                    className="w-36 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-xs text-white outline-none"
                  />
                </SettingRow>
              </SidebarSection>
            )}

            {!formatOptions && (
              <SidebarSection title="Summary" side={sidebarSide}>
                <SettingRow label="Tool" side={sidebarSide}>
                  <span className="text-xs text-white/75">{tool.name}</span>
                </SettingRow>
              </SidebarSection>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
