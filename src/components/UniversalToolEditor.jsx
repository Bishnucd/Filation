import React, { useEffect, useState } from 'react';
import { ArrowRight, Download, FileText, Info } from 'lucide-react';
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

const TEXT_CATEGORIES = new Set(['text', 'web', 'data', 'spreadsheets']);

export default function UniversalToolEditor({ category, tool, file, onResetFile }) {
  const [sourcePreview, setSourcePreview] = useState('');
  const [outputPreview, setOutputPreview] = useState('');
  const [outputBlob, setOutputBlob] = useState(null);
  const [outputExt, setOutputExt] = useState('txt');
  const [fontFamilyLoaded, setFontFamilyLoaded] = useState(null);

  // Tool control states
  const [targetExt, setTargetExt] = useState('md');
  const [caseMode, setCaseMode] = useState('upper');
  const [eol, setEol] = useState('lf');
  const [findPattern, setFindPattern] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [minify, setMinify] = useState(false);
  const [outDelim, setOutDelim] = useState('semi');
  const [watermark, setWatermark] = useState('CONFIDENTIAL');
  const [fontSize, setFontSize] = useState(28);

  useEffect(() => {
    let cancelled = false;
    let loadedFont = null;

    const load = async () => {
      if (TEXT_CATEGORIES.has(category.id)) {
        const text = await file.text();
        if (cancelled) return;
        setSourcePreview(text.slice(0, 1200));

        let res;
        if (category.id === 'text') {
          res = processTextTool(tool.id, text, {
            baseName: file.name,
            targetExt,
            caseMode,
            eol,
            findPattern,
            replaceText,
          });
        } else if (category.id === 'web') {
          res = processWebTool(tool.id, text);
        } else if (category.id === 'data') {
          res = processDataTool(tool.id, text, { minify, targetExt });
        } else {
          res = processSpreadsheetTool(tool.id, text, { outDelim, targetExt });
        }

        if (cancelled) return;
        if (tool.id.includes('to-pdf')) {
          const pdfBlob = buildSimplePdfBlob(res.content);
          setOutputBlob(pdfBlob);
          setOutputExt('pdf');
          setOutputPreview(res.content.slice(0, 1200));
        } else {
          setOutputBlob(new Blob([res.content], { type: res.mime || 'text/plain' }));
          setOutputExt(res.ext || 'txt');
          setOutputPreview(res.content.slice(0, 1200));
        }
        return;
      }

      if (category.id === 'fonts') {
        try {
          const buf = await file.arrayBuffer();
          const familyName = `filation-preview-${Date.now()}`;
          const face = new FontFace(familyName, buf);
          await face.load();
          document.fonts.add(face);
          loadedFont = face;
          if (!cancelled) setFontFamilyLoaded(familyName);
        } catch {
          if (!cancelled) setFontFamilyLoaded(null);
        }

        const res = await processFontTool(tool.id, file, { targetExt });
        if (cancelled) return;
        if (res.blob) {
          setOutputBlob(res.blob);
          setOutputExt(res.ext);
          setSourcePreview(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
          setOutputPreview(`Converted font ready (${(res.blob.size / 1024).toFixed(1)} KB · .${res.ext})`);
        } else {
          setOutputBlob(new Blob([res.content], { type: res.mime }));
          setOutputExt(res.ext);
          setSourcePreview(`${file.name} (${(file.size / 1024).toFixed(1)} KB)`);
          setOutputPreview(res.content);
        }
        return;
      }

      // E-books, Presentations, Documents, PDFs
      const inspected = await inspectBinaryFile(file);
      const res = await processDocumentPackageTool(category.id, tool.id, file, {
        watermark,
        targetExt,
      });
      if (cancelled) return;
      setSourcePreview(
        `${file.name} (${inspected.sizeKb} KB)${
          inspected.estimatedPages ? ` · ${inspected.estimatedPages} pages` : ''
        }\n\n${inspected.extractedText.slice(0, 500)}`
      );
      setOutputPreview(res.previewText.slice(0, 800));
      setOutputBlob(res.blob || new Blob([res.content], { type: res.mime || 'text/plain' }));
      setOutputExt(res.ext);
    };

    load();
    return () => {
      cancelled = true;
      if (loadedFont) document.fonts.delete(loadedFont);
    };
  }, [
    category.id,
    tool.id,
    file,
    targetExt,
    caseMode,
    eol,
    findPattern,
    replaceText,
    minify,
    outDelim,
    watermark,
  ]);

  const handleDownload = () => {
    if (!outputBlob) return;
    const url = URL.createObjectURL(outputBlob);
    const base = file.name.replace(/\.[^.]+$/, '');
    const a = document.createElement('a');
    a.href = url;
    a.download = `${base}-${tool.shortName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${outputExt}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex h-full flex-col justify-between gap-4">
      {/* Top Action Bar */}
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
          disabled={!outputBlob}
          className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-1.5 text-xs font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          Download
        </button>
      </div>

      {/* Center: Before -> After Preview */}
      <div className="grid flex-1 grid-cols-1 items-center gap-4 overflow-hidden sm:grid-cols-[1fr_auto_1fr]">
        <div className="flex h-full max-h-64 flex-col overflow-hidden rounded-2xl border border-white/15 bg-black/30 p-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-white/60">
            <FileText className="h-3.5 w-3.5" />
            <span className="truncate">{file.name}</span>
          </div>
          <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-white/80">
            {sourcePreview || 'Loading…'}
          </pre>
        </div>

        <ArrowRight className="mx-auto h-6 w-6 rotate-90 text-white/60 sm:rotate-0" />

        <div className="flex h-full max-h-64 flex-col overflow-hidden rounded-2xl border border-white/25 bg-black/35 p-4">
          <div className="mb-2 flex items-center justify-between text-xs font-semibold text-white">
            <span>.{outputExt}</span>
            {outputBlob && <span>{(outputBlob.size / 1024).toFixed(1)} KB</span>}
          </div>
          {category.id === 'fonts' && fontFamilyLoaded && tool.id === 'font-preview' ? (
            <div
              className="flex-1 overflow-auto text-white"
              style={{ fontFamily: fontFamilyLoaded, fontSize: `${fontSize}px` }}
            >
              The quick brown fox jumps over the lazy dog. 0123456789
            </div>
          ) : (
            <pre className="flex-1 overflow-auto whitespace-pre-wrap break-words font-mono text-xs text-white/90">
              {outputPreview || 'Processing…'}
            </pre>
          )}
        </div>
      </div>

      {/* Bottom: Simplified Tool Controls */}
      <div className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-3">
        <InfoBadge text={tool.description} />

        {tool.id === 'txt-case' &&
          ['upper', 'lower', 'title'].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setCaseMode(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                caseMode === m ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {m}
            </button>
          ))}

        {tool.id === 'txt-eol' &&
          ['lf', 'crlf', 'cr'].map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setEol(mode)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                eol === mode ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {mode}
            </button>
          ))}

        {tool.id === 'txt-regex' && (
          <>
            <input
              type="text"
              value={findPattern}
              onChange={(e) => setFindPattern(e.target.value)}
              placeholder="Find regex"
              className="w-32 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-xs text-white outline-none"
            />
            <input
              type="text"
              value={replaceText}
              onChange={(e) => setReplaceText(e.target.value)}
              placeholder="Replace"
              className="w-32 rounded-lg border border-white/20 bg-black/30 px-2.5 py-1.5 text-xs text-white outline-none"
            />
          </>
        )}

        {tool.id === 'json-format' && (
          <button
            type="button"
            onClick={() => setMinify((v) => !v)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
              minify ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
            }`}
          >
            {minify ? 'Minified' : 'Pretty'}
          </button>
        )}

        {tool.id === 'csv-delim' &&
          ['comma', 'semi', 'tab', 'pipe'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setOutDelim(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                outDelim === d ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {d}
            </button>
          ))}

        {tool.id === 'pdf-watermark' && (
          <input
            type="text"
            value={watermark}
            onChange={(e) => setWatermark(e.target.value)}
            placeholder="Watermark"
            className="w-40 rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-xs text-white outline-none"
          />
        )}

        {tool.id === 'font-preview' && (
          <input
            type="range"
            min="14"
            max="56"
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
            className="w-28 accent-white"
          />
        )}

        {['txt-convert', 'font-convert', 'data-convert', 'ebook-convert', 'ppt-convert', 'doc-convert', 'sheet-convert'].includes(tool.id) &&
          (
            tool.id === 'txt-convert' ? ['txt', 'md', 'rtf', 'log', 'html']
              : tool.id === 'font-convert' ? ['woff2', 'woff', 'ttf', 'otf', 'eot']
                : tool.id === 'data-convert' ? ['xml', 'yaml', 'toml', 'csv', 'json']
                  : tool.id === 'ebook-convert' ? ['epub', 'mobi', 'azw3', 'fb2', 'pdf']
                    : tool.id === 'ppt-convert' ? ['pptx', 'ppt', 'odp', 'key', 'pdf']
                      : tool.id === 'doc-convert' ? ['docx', 'doc', 'odt', 'rtf', 'txt', 'pdf']
                        : ['csv', 'tsv', 'xlsx', 'ods', 'json']
          ).map((ext) => (
            <button
              key={ext}
              type="button"
              onClick={() => setTargetExt(ext)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold uppercase ${
                targetExt === ext ? 'bg-white text-black' : 'bg-white/10 text-white/80 hover:bg-white/20'
              }`}
            >
              {ext}
            </button>
          ))}
      </div>
    </div>
  );
}
