import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, FileText, Info, PanelLeft, PanelRight, Trash2 } from 'lucide-react';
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

const createDefaultSettings = (toolId) => {
  const formats = FORMAT_OPTIONS_BY_TOOL[toolId];
  return {
    targetExt: formats?.[0]?.id || 'txt',
    targetKb: '',
    caseMode: 'none',
    eol: 'lf',
    cleanWhitespace: false,
    findPattern: '',
    replaceText: '',
    dedup: true,
    sortOrder: 'none',
    lineLimit: 50,
    minify: false,
    outDelim: 'semi',
    wmMode: 'add',
    watermark: 'CONFIDENTIAL',
    fontSize: 26,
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
            sourcePreview: text.slice(0, 900),
            outputPreview: res.content.slice(0, 900),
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
            blob,
            ext: res.ext,
          };
          continue;
        }

        // E-books, Presentations, Documents, PDFs
        const inspected = await inspectBinaryFile(file);
        const res = await processDocumentPackageTool(category.id, tool.id, file, {
          watermark: s.watermark,
          wmMode: s.wmMode,
          targetExt: s.targetExt,
        });
        if (cancelled) return;
        const blob = res.blob || new Blob([res.content], { type: res.mime || 'text/plain' });
        nextOutputs[entry.key] = {
          sourcePreview: `${file.name} (${inspected.sizeKb} KB)${
            inspected.estimatedPages ? ` · ${inspected.estimatedPages} pages` : ''
          }\n\n${inspected.extractedText.slice(0, 450)}`,
          outputPreview: res.previewText.slice(0, 650),
          blob,
          ext: res.ext,
        };
      }

      if (!cancelled) setOutputs(nextOutputs);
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

  const handleDownloadAll = () => {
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
          disabled={Object.keys(outputs).length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          {entries.length > 1 ? `Download All (${entries.length})` : 'Download'}
        </button>
      </div>

      {/* Adaptive Split Workspace: Stacked on Smartphone, ~63% Previews + ~37% Sectioned Sidebar on Laptop/Desktop */}
      <div
        className={`flex flex-1 flex-col gap-4 overflow-hidden md:flex-row ${
          sidebarSide === 'left' ? 'md:flex-row-reverse' : ''
        }`}
      >
        {/* File Previews Area */}
        <div className="max-h-[44vh] flex-1 space-y-3 overflow-y-auto pr-1 md:max-h-none">
          {entries.map((entry) => {
            const out = outputs[entry.key];
            const isFocused = !applyToAll && activeKey === entry.key;
            return (
              <div
                key={entry.key}
                onClick={() => {
                  if (entries.length > 1) {
                    setApplyToAll(false);
                    setActiveKey(entry.key);
                  }
                }}
                className={`flex flex-col items-center justify-between gap-4 rounded-2xl border p-4 transition-colors sm:flex-row sm:gap-5 ${
                  entries.length > 1 ? 'cursor-pointer' : ''
                } ${
                  isFocused
                    ? 'border-white bg-white/10 ring-1 ring-white/40'
                    : 'border-white/15 bg-black/20 hover:border-white/30'
                }`}
              >
                <div className="grid w-full flex-1 grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
                  <div className="flex h-36 flex-col overflow-hidden rounded-xl border border-white/15 bg-black/30 p-3">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-white/65">
                      <FileText className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{entry.file.name}</span>
                    </div>
                    <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-white/80">
                      {out?.sourcePreview || 'Loading…'}
                    </pre>
                  </div>

                  <ArrowRight className="mx-auto h-5 w-5 rotate-90 text-white/60 sm:rotate-0" />

                  <div className="flex h-36 flex-col overflow-hidden rounded-xl border border-white/25 bg-black/35 p-3">
                    <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-white">
                      <span>.{out?.ext || 'txt'}</span>
                      {out?.blob && <span>{(out.blob.size / 1024).toFixed(1)} KB</span>}
                    </div>
                    {category.id === 'fonts' && fontFamilyLoaded && tool.id === 'font-preview' ? (
                      <div
                        className="flex-1 overflow-auto text-white"
                        style={{ fontFamily: fontFamilyLoaded, fontSize: `${currentSettings.fontSize}px` }}
                      >
                        The quick brown fox jumps over the lazy dog.
                      </div>
                    ) : (
                      <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words font-mono text-[11px] text-white/90">
                        {out?.outputPreview || 'Processing…'}
                      </pre>
                    )}
                  </div>
                </div>

                {/* Matching Individual Download Button on the Right */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (out) downloadOne(entry, out);
                  }}
                  disabled={!out}
                  aria-label={`Download ${entry.file.name}`}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download
                </button>
              </div>
            );
          })}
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
              <SidebarSection title="Specimen Size" side={sidebarSide}>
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

            {(tool.id.includes('split') || tool.id === 'pdf-organize') && (
              <SidebarSection title="Split Bounds" side={sidebarSide}>
                <SettingRow label="Max Lines/Rows" side={sidebarSide}>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={currentSettings.lineLimit}
                    onChange={(e) => updateSettings({ lineLimit: e.target.value })}
                    className="no-spinners w-20 rounded-lg border border-white/20 bg-black/35 px-2.5 py-1 text-center text-xs text-white outline-none"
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
