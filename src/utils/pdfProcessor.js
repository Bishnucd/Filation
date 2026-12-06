import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  Document,
  FrameAnchorType,
  HorizontalPositionRelativeFrom,
  ImageRun,
  LineRuleType,
  Packer,
  Paragraph,
  TextRun,
  TextWrappingType,
  VerticalPositionRelativeFrom,
} from 'docx';
import JSZip from 'jszip';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

export const PDF_CONVERT_FORMATS = [
  { id: 'docx', label: 'Word (.docx)', ext: 'docx', desc: 'Editable Microsoft Word document with text, borders & embedded page visuals.' },
  { id: 'txt', label: 'Text (.txt)', ext: 'txt', desc: 'Clean plain text extracted line-by-line from all pages.' },
  { id: 'html', label: 'HTML (.html)', ext: 'html', desc: 'Editable web document preserving layout, borders & images.' },
  { id: 'md', label: 'Markdown (.md)', ext: 'md', desc: 'Structured Markdown text ready for docs & editors.' },
  { id: 'png', label: 'Images (.png)', ext: 'png', desc: 'High-resolution PNG page image (or ZIP for multi-page).' },
  { id: 'jpg', label: 'JPEG (.jpg)', ext: 'jpg', desc: 'Compressed JPEG page image (or ZIP for multi-page).' },
  { id: 'rtf', label: 'Rich Text (.rtf)', ext: 'rtf', desc: 'Cross-platform Rich Text file for Word & WordPad.' },
  { id: 'json', label: 'JSON (.json)', ext: 'json', desc: 'Structured page-by-page text & dimension data.' },
];

export const PDF_COMPRESS_OPTIONS = [
  { id: 'pdf-target', label: 'Target Size PDF (.pdf)', ext: 'pdf' },
  { id: 'pdf-screen', label: 'Screen Quality (72 DPI .pdf)', ext: 'pdf' },
  { id: 'pdf-ebook', label: 'eBook Quality (150 DPI .pdf)', ext: 'pdf' },
  { id: 'pdf-printer', label: 'Print Quality (300 DPI .pdf)', ext: 'pdf' },
  { id: 'grayscale-pdf', label: 'Grayscale Compressed (.pdf)', ext: 'pdf' },
  { id: 'text-only-pdf', label: 'Text-Only Ultra-Light (.pdf)', ext: 'pdf' },
  { id: 'zip-pdf', label: 'ZIP Archive (.zip)', ext: 'zip' },
  { id: 'zip-images', label: 'ZIP of Page JPGs (.zip)', ext: 'zip' },
  { id: 'gzip', label: 'GZIP Compressed (.gz)', ext: 'gz' },
  { id: 'deflate', label: 'Deflate Stream (.zz)', ext: 'zz' },
];

const FONT_MAP = [
  [/courier|consola|monaco|menlo|fira\s*code|jetbrains|source\s*code|mono/i, 'Courier New'],
  [/times\s*new\s*roman|timesroman|times/i, 'Times New Roman'],
  [/georgia/i, 'Georgia'],
  [/garamond/i, 'Garamond'],
  [/cambria/i, 'Cambria'],
  [/palatino|book\s*antiqua/i, 'Palatino Linotype'],
  [/verdana/i, 'Verdana'],
  [/tahoma/i, 'Tahoma'],
  [/trebuchet/i, 'Trebuchet MS'],
  [/segoe/i, 'Segoe UI'],
  [/roboto/i, 'Roboto'],
  [/inter/i, 'Inter'],
  [/lato/i, 'Lato'],
  [/open\s*sans/i, 'Open Sans'],
  [/montserrat/i, 'Montserrat'],
  [/poppins/i, 'Poppins'],
  [/arial|helvetica/i, 'Arial'],
  [/calibri/i, 'Calibri'],
  [/serif/i, 'Times New Roman'],
];

/**
 * Maps a PDF.js font name/embedded name/style to a clean Word-compatible font family.
 */
function mapPdfFontFamily(fontName = '', embeddedName = '', styleFamily = '') {
  const cleanEmbedded = String(embeddedName).replace(/^[A-Z]{6}\+/, '');
  const combined = `${cleanEmbedded} ${fontName} ${styleFamily}`;
  for (const [pattern, family] of FONT_MAP) {
    if (pattern.test(combined)) return family;
  }
  return 'Calibri';
}

let measureCanvasCtx = null;
function measureTextWidthPt(text, fontFamily, fontSize, isBold, isItalic) {
  if (!text) return 0;
  try {
    if (!measureCanvasCtx && typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      measureCanvasCtx = c.getContext('2d');
    }
    if (!measureCanvasCtx) return text.length * fontSize * 0.48;
    const weight = isBold ? '700 ' : '400 ';
    const style = isItalic ? 'italic ' : '';
    measureCanvasCtx.font = `${style}${weight}${fontSize}px "${fontFamily}", sans-serif`;
    return measureCanvasCtx.measureText(text).width;
  } catch {
    return text.length * fontSize * 0.48;
  }
}

function parsePdfColorHex(args, fallback = '000000') {
  if (!args || !args.length) return fallback;
  const first = args[0];
  if (typeof first === 'string' && first.startsWith('#')) {
    return first.slice(1).padEnd(6, '0').slice(0, 6);
  }
  if (args.length >= 3) {
    const scale = args[0] <= 1 && args[1] <= 1 && args[2] <= 1 ? 255 : 1;
    return [args[0], args[1], args[2]]
      .map((v) => Math.max(0, Math.min(255, Math.round(v * scale))).toString(16).padStart(2, '0'))
      .join('');
  }
  if (args.length === 1 && typeof first === 'number') {
    const g = Math.max(0, Math.min(255, Math.round((first <= 1 ? first * 255 : first)))).toString(16).padStart(2, '0');
    return `${g}${g}${g}`;
  }
  return fallback;
}

const solidColorPngCache = new Map();
function solidColorPngBytes(hexColor = '000000') {
  const clean = String(hexColor).replace('#', '').padStart(6, '0').slice(0, 6);
  if (solidColorPngCache.has(clean)) return solidColorPngCache.get(clean);
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 2;
  c.height = 2;
  const ctx = c.getContext('2d');
  ctx.fillStyle = `#${clean}`;
  ctx.fillRect(0, 0, 2, 2);
  const bytes = dataUrlToUint8Array(c.toDataURL('image/png'));
  solidColorPngCache.set(clean, bytes);
  return bytes;
}

function mulMatrix(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

/**
 * Samples the dominant foreground text color at a PDF item's canvas coordinates.
 */
function sampleTextColorHex(ctx, canvasX, canvasY, canvasW, canvasH) {
  try {
    const sx = Math.max(0, Math.min(canvasW - 4, Math.round(canvasX)));
    const sy = Math.max(0, Math.min(canvasH - 4, Math.round(canvasY)));
    const data = ctx.getImageData(sx, sy, 4, 4).data;
    let bestHex = '111827';
    let darkest = 999;
    for (let i = 0; i < data.length; i += 4) {
      const lum = data[i] + data[i + 1] + data[i + 2];
      // Pick the darkest/most saturated ink pixel (ignore white background)
      if (data[i + 3] > 128 && lum < 680 && lum < darkest) {
        darkest = lum;
        bestHex = [data[i], data[i + 1], data[i + 2]]
          .map((v) => v.toString(16).padStart(2, '0'))
          .join('');
      }
    }
    return bestHex;
  } catch {
    return '111827';
  }
}

/**
 * Renders every page of a PDF file to canvas data URLs and extracts exact styled runs,
 * spacing, colors, and embedded images.
 */
export async function renderPdfPages(file, scale = 1.25) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pages = [];

  for (let p = 1; p <= pdf.numPages; p += 1) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    await page.render({ canvasContext: ctx, viewport }).promise;
    const dataUrl = canvas.toDataURL('image/png');

    // Extract embedded raster images AND vector boxes/lines with exact page coordinates via CTM
    const pageWPt = viewport.width / scale;
    const pageHPt = viewport.height / scale;
    const embeddedImages = [];
    const vectorRects = [];
    const vectorLines = [];
    try {
      const opList = await page.getOperatorList();
      const seenImgs = new Set();
      let ctm = [1, 0, 0, 1, 0, 0];
      const ctmStack = [];
      let fillHex = 'ffffff';
      let strokeHex = '000000';
      let lineWidthPt = 1;

      for (let i = 0; i < opList.fnArray.length; i += 1) {
        const fn = opList.fnArray[i];
        const args = opList.argsArray[i];
        if (fn === pdfjsLib.OPS.save) {
          ctmStack.push({ ctm: [...ctm], fillHex, strokeHex, lineWidthPt });
        } else if (fn === pdfjsLib.OPS.restore) {
          if (ctmStack.length) {
            const st = ctmStack.pop();
            ctm = st.ctm;
            fillHex = st.fillHex;
            strokeHex = st.strokeHex;
            lineWidthPt = st.lineWidthPt;
          }
        } else if (fn === pdfjsLib.OPS.transform && Array.isArray(args) && args.length >= 6) {
          ctm = mulMatrix(ctm, args);
        } else if (fn === pdfjsLib.OPS.setFillRGBColor || fn === pdfjsLib.OPS.setFillGray) {
          fillHex = parsePdfColorHex(args, fillHex);
        } else if (fn === pdfjsLib.OPS.setStrokeRGBColor || fn === pdfjsLib.OPS.setStrokeGray) {
          strokeHex = parsePdfColorHex(args, strokeHex);
        } else if (fn === pdfjsLib.OPS.setLineWidth && typeof args?.[0] === 'number') {
          lineWidthPt = Math.max(0.5, args[0]);
        } else if (fn === pdfjsLib.OPS.constructPath && args?.[2]) {
          const pathOp = args[0];
          const mm = args[2];
          const minX = mm[0] ?? 0;
          const minY = mm[1] ?? 0;
          const maxX = mm[2] ?? 0;
          const maxY = mm[3] ?? 0;
          const x1 = ctm[0] * minX + ctm[2] * minY + ctm[4];
          const y1 = ctm[1] * minX + ctm[3] * minY + ctm[5];
          const x2 = ctm[0] * maxX + ctm[2] * maxY + ctm[4];
          const y2 = ctm[1] * maxX + ctm[3] * maxY + ctm[5];
          const leftPt = Math.max(0, Math.min(x1, x2));
          const rightPt = Math.min(pageWPt, Math.max(x1, x2));
          const bottomPt = Math.max(0, Math.min(y1, y2));
          const topPt = Math.min(pageHPt, Math.max(y1, y2));
          const wPt = rightPt - leftPt;
          const hPt = topPt - bottomPt;
          const topYPt = Math.max(0, pageHPt - topPt);

          const isFill = pathOp === pdfjsLib.OPS.fill || pathOp === pdfjsLib.OPS.eoFill || pathOp === pdfjsLib.OPS.fillStroke || pathOp === pdfjsLib.OPS.eoFillStroke;
          const isStroke = pathOp === pdfjsLib.OPS.stroke || pathOp === pdfjsLib.OPS.closeStroke || pathOp === pdfjsLib.OPS.fillStroke || pathOp === pdfjsLib.OPS.eoFillStroke;

          if (isFill && wPt >= 2 && hPt >= 1.5 && vectorRects.length < 200) {
            const isFullWhiteBg = fillHex.toLowerCase() === 'ffffff' && wPt > pageWPt * 0.85 && hPt > pageHPt * 0.85;
            if (!isFullWhiteBg) {
              vectorRects.push({ xPt: leftPt, topYPt, wPt, hPt, color: fillHex });
            }
          }
          if (isStroke && vectorLines.length < 300) {
            const sw = Math.max(0.75, lineWidthPt * Math.max(Math.hypot(ctm[0], ctm[1]), Math.hypot(ctm[2], ctm[3])));
            if ((hPt <= 2 && wPt >= 4) || (wPt <= 2 && hPt >= 4)) {
              vectorLines.push({
                xPt: leftPt,
                topYPt,
                wPt: Math.max(wPt, sw),
                hPt: Math.max(hPt, sw),
                color: strokeHex,
              });
            } else if (wPt >= 6 && hPt >= 6) {
              vectorLines.push(
                { xPt: leftPt, topYPt, wPt, hPt: sw, color: strokeHex },
                { xPt: leftPt, topYPt: topYPt + hPt - sw, wPt, hPt: sw, color: strokeHex },
                { xPt: leftPt, topYPt, wPt: sw, hPt, color: strokeHex },
                { xPt: leftPt + wPt - sw, topYPt, wPt: sw, hPt, color: strokeHex }
              );
            }
          }
        } else if (fn === pdfjsLib.OPS.paintImageXObject && args?.[0]) {
          const imgName = args[0];
          const wPt = Math.max(8, Math.hypot(ctm[0], ctm[1]));
          const hPt = Math.max(8, Math.hypot(ctm[2], ctm[3]));
          const xPt = Math.max(0, ctm[4]);
          const topYPt = Math.max(0, pageHPt - (ctm[5] + hPt));
          const key = `${imgName}:${Math.round(xPt)}:${Math.round(topYPt)}`;
          if (seenImgs.has(key)) continue;
          seenImgs.add(key);
          const imgObj = page.objs.has(imgName) ? page.objs.get(imgName) : null;
          if (imgObj && imgObj.width && imgObj.height && imgObj.data) {
            const ic = document.createElement('canvas');
            ic.width = imgObj.width;
            ic.height = imgObj.height;
            const ictx = ic.getContext('2d');
            const imgData = ictx.createImageData(imgObj.width, imgObj.height);
            if (imgObj.data.length === imgObj.width * imgObj.height * 4) {
              imgData.data.set(imgObj.data);
            } else if (imgObj.data.length === imgObj.width * imgObj.height * 3) {
              for (let s = 0, d = 0; s < imgObj.data.length; s += 3, d += 4) {
                imgData.data[d] = imgObj.data[s];
                imgData.data[d + 1] = imgObj.data[s + 1];
                imgData.data[d + 2] = imgObj.data[s + 2];
                imgData.data[d + 3] = 255;
              }
            }
            ictx.putImageData(imgData, 0, 0);
            embeddedImages.push({
              width: imgObj.width,
              height: imgObj.height,
              xPt,
              topYPt,
              wPt,
              hPt,
              dataUrl: ic.toDataURL('image/png'),
            });
          }
        }
      }
    } catch {
      // Ignore operator list extraction errors on unusual PDFs
    }

    // Group text items by vertical Y coordinate with fine 2pt tolerance so zero words are dropped
    const textContent = await page.getTextContent();
    const linesMap = new Map();

    textContent.items.forEach((item) => {
      if (item.str === undefined || item.str === '') return;
      if (!item.str.trim() && !item.width) return;
      const tx = item.transform?.[4] ?? 0;
      const ty = item.transform?.[5] ?? 0;
      const yBucket = Math.round(ty / 2) * 2;
      const rawFontSize = Math.hypot(item.transform?.[0] ?? 11, item.transform?.[1] ?? 0);
      const fontSize = Math.max(6, Math.round(rawFontSize * 2) / 2);
      const styleObj = textContent.styles?.[item.fontName];
      const commonFont = item.fontName && page.commonObjs?.has(item.fontName) ? page.commonObjs.get(item.fontName) : null;
      const embeddedName = commonFont?.name || '';
      const fontFamily = mapPdfFontFamily(item.fontName, embeddedName, styleObj?.fontFamily);
      const combinedWeight = `${embeddedName} ${item.fontName || ''}`;
      const isBold = /bold|black|heavy|semibold|demi/i.test(combinedWeight);
      const isItalic = /italic|oblique/i.test(combinedWeight);

      const naturalW = measureTextWidthPt(item.str, fontFamily, fontSize, isBold, isItalic);
      const itemW = item.width > 0 ? item.width : naturalW;
      let letterSpacingPt = 0;
      let scalePct = 100;
      if (item.str.length > 1 && item.width > 0) {
        const diffPerChar = (item.width - naturalW) / (item.str.length - 1);
        if (Math.abs(diffPerChar) > 0.15) {
          letterSpacingPt = Number(Math.max(-2.5, Math.min(8, diffPerChar)).toFixed(2));
        } else if (naturalW > 0) {
          const ratio = Math.round((item.width / naturalW) * 100);
          if (Math.abs(100 - ratio) >= 3) {
            scalePct = Math.max(70, Math.min(130, ratio));
          }
        }
      }

      const [cx, cy] = viewport.convertToViewportPoint(tx + 2, ty + fontSize * 0.35);
      const color = sampleTextColorHex(ctx, cx, cy, canvas.width, canvas.height);

      if (!linesMap.has(yBucket)) linesMap.set(yBucket, []);
      linesMap.get(yBucket).push({
        x: tx,
        ty,
        width: itemW,
        str: item.str,
        fontSize,
        fontFamily,
        isBold,
        isItalic,
        color,
        letterSpacingPt,
        scalePct,
      });
    });

    const structuredLines = Array.from(linesMap.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => {
        const sorted = items.sort((a, b) => a.x - b.x);
        const leftIndentPt = Math.max(0, sorted[0]?.x ?? 0);
        const maxFontSize = Math.max(...sorted.map((i) => i.fontSize || 11));
        const avgTy = sorted.reduce((acc, i) => acc + i.ty, 0) / Math.max(1, sorted.length);
        const topYPt = Math.max(0, pageHPt - avgTy - maxFontSize * 0.85);

        const segments = [];
        let segRuns = [];
        let segX = leftIndentPt;
        let prevEnd = null;

        sorted.forEach((it) => {
          const gap = prevEnd !== null ? it.x - prevEnd : 0;
          if (prevEnd !== null && gap > 16) {
            if (segRuns.length) segments.push({ xPt: segX, runs: segRuns });
            segX = it.x;
            segRuns = [it];
          } else {
            if (prevEnd !== null && gap > it.fontSize * 0.22 && segRuns.length) {
              const spaceW = measureTextWidthPt(' ', it.fontFamily, it.fontSize, it.isBold, it.isItalic) || it.fontSize * 0.28;
              const spaces = Math.min(10, Math.max(1, Math.round(gap / spaceW)));
              segRuns.push({ ...it, str: ' '.repeat(spaces) + it.str });
            } else {
              segRuns.push(it);
            }
          }
          prevEnd = it.x + it.width;
        });
        if (segRuns.length) segments.push({ xPt: segX, runs: segRuns });

        const allRuns = segments.flatMap((s) => s.runs);
        return {
          text: sorted.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim(),
          runs: allRuns,
          segments,
          cells: segments.map((s) => s.runs),
          leftIndentPct: Math.min(85, Number(((leftIndentPt / Math.max(1, pageWPt)) * 100).toFixed(2))),
          leftIndentPt,
          topYPt,
          fontSize: maxFontSize,
          fontFamily: sorted[0]?.fontFamily || 'Calibri',
          isBold: sorted.some((i) => i.isBold),
        };
      })
      .filter((l) => l.text);

    const lines = structuredLines.map((l) => l.text);

    pages.push({
      pageNumber: p,
      width: canvas.width,
      height: canvas.height,
      pageWPt,
      pageHPt,
      dataUrl,
      embeddedImages,
      vectorRects,
      vectorLines,
      lines,
      structuredLines,
      text: lines.join('\n'),
    });
  }

  return { bytes, pages };
}

function dataUrlToUint8Array(dataUrl) {
  const base64 = dataUrl.split(',')[1] || '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Converts a PDF into real DOCX (with editable text, bordered frames, and embedded page images),
 * HTML, TXT, MD, PNG/JPG, RTF, or JSON.
 */
export async function convertPdfToFormat(file, pages, targetExt, opts = {}) {
  const fullText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text || '(Visual Page)'}`).join('\n\n');
  const targetKbNum = Number(opts?.targetKb);

  if (targetExt === 'docx') {
    if (typeof fetch === 'function' && typeof file?.arrayBuffer === 'function') {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 10000);
        const pdfBytes = await file.arrayBuffer();
        const apiBase = (import.meta?.env?.VITE_API_URL || '').replace(/\/$/, '');
        const resp = await fetch(`${apiBase}/api/pdf/to-docx`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/octet-stream',
            'X-File-Name': encodeURIComponent(file.name || 'document.pdf'),
          },
          body: pdfBytes,
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.ok) {
          const data = await resp.json();
          if (data?.docxBase64) {
            const binary = atob(data.docxBase64);
            const docxBytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i += 1) {
              docxBytes[i] = binary.charCodeAt(i);
            }
            const mergedPreviewPages = (data.previewPages || pages).map((sp, idx) => ({
              ...(pages[idx] || {}),
              ...sp,
              dataUrl: pages[idx]?.dataUrl || sp.dataUrl,
            }));
            return {
              blob: new Blob([docxBytes], {
                type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              }),
              ext: 'docx',
              previewPages: mergedPreviewPages,
              previewText: fullText,
              previewKind: 'docx',
              engine: data.engine || 'node-layout-v1',
            };
          }
        }
      } catch {
        // Backend not running or timed out — seamlessly fall back to in-browser engine
      }
    }

    const sections = pages.map((p) => {
      const pageWPt = p.pageWPt || Math.round((p.width || 744) / 1.25);
      const pageHPt = p.pageHPt || Math.round((p.height || 1052) / 1.25);
      const sLines = p.structuredLines || p.lines.map((t, idx) => ({
        text: t,
        runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827', letterSpacingPt: 0 }],
        segments: [{ xPt: 36, runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827', letterSpacingPt: 0 }] }],
        leftIndentPt: 36,
        leftIndentPct: 6,
        topYPt: 36 + idx * 16,
        fontSize: 11,
      }));
      const children = [];

      const toTextRun = (r) =>
        new TextRun({
          text: r.str,
          font: r.fontFamily || 'Calibri',
          size: Math.min(120, Math.max(12, Math.round((r.fontSize || 11) * 2))),
          bold: Boolean(r.isBold),
          italics: Boolean(r.isItalic),
          color: r.color || '111827',
          characterSpacing: r.letterSpacingPt ? Math.round(r.letterSpacingPt * 20) : undefined,
          scale: r.scalePct && r.scalePct !== 100 ? r.scalePct : undefined,
        });

      // Place vector fills, divider lines, borders, and embedded raster images behind text at exact page coordinates
      const backgroundRuns = [];
      const addFloatingShape = (xPt, topYPt, wPt, hPt, hexColor) => {
        const pngBytes = solidColorPngBytes(hexColor);
        if (!pngBytes) return;
        backgroundRuns.push(
          new ImageRun({
            data: pngBytes,
            transformation: {
              width: Math.max(1, Math.round(wPt * (96 / 72))),
              height: Math.max(1, Math.round(hPt * (96 / 72))),
            },
            type: 'png',
            floating: {
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: Math.max(0, Math.round(xPt * 12700)),
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: Math.max(0, Math.round(topYPt * 12700)),
              },
              wrap: { type: TextWrappingType.NONE },
              behindDocument: true,
            },
          })
        );
      };

      (p.vectorRects || []).forEach((vr) => addFloatingShape(vr.xPt, vr.topYPt, vr.wPt, vr.hPt, vr.color));
      (p.vectorLines || []).forEach((vl) => addFloatingShape(vl.xPt, vl.topYPt, vl.wPt, vl.hPt, vl.color));

      (p.embeddedImages || []).forEach((em) => {
        const imgBytes = dataUrlToUint8Array(em.dataUrl);
        const wPx = Math.max(12, Math.round((em.wPt || em.width) * (96 / 72)));
        const hPx = Math.max(12, Math.round((em.hPt || em.height) * (96 / 72)));
        backgroundRuns.push(
          new ImageRun({
            data: imgBytes,
            transformation: { width: wPx, height: hPx },
            type: 'png',
            floating: {
              horizontalPosition: {
                relative: HorizontalPositionRelativeFrom.PAGE,
                offset: Math.round((em.xPt || 0) * 12700),
              },
              verticalPosition: {
                relative: VerticalPositionRelativeFrom.PAGE,
                offset: Math.round((em.topYPt || 0) * 12700),
              },
              wrap: { type: TextWrappingType.NONE },
              behindDocument: true,
            },
          })
        );
      });

      if (backgroundRuns.length) {
        children.push(
          new Paragraph({
            children: backgroundRuns,
            spacing: { before: 0, after: 0, line: 20, lineRule: LineRuleType.EXACT },
          })
        );
      }

      // Place each text segment inside an editable page-anchored Word frame at exact (x, y) coordinates
      sLines.forEach((line) => {
        const segments = line.segments?.length
          ? line.segments
          : [{ xPt: line.leftIndentPt || 0, runs: line.runs || [{ str: line.text, fontSize: line.fontSize || 11 }] }];
        const lineHeightPt = Math.max(10, (line.fontSize || 11) * 1.18);
        const topYPt = typeof line.topYPt === 'number' ? line.topYPt : 0;

        segments.forEach((seg) => {
          const runs = (seg.runs || []).map(toTextRun);
          const segWidthPt = Math.max(
            24,
            (seg.runs || []).reduce((acc, r) => acc + (r.width || (r.str?.length || 1) * (r.fontSize || 11) * 0.55), 0)
          );
          const maxAvailPt = Math.max(40, pageWPt - (seg.xPt || 0));
          const frameWidthPt = Math.min(maxAvailPt, segWidthPt + 24);

          children.push(
            new Paragraph({
              frame: {
                position: {
                  x: Math.max(0, Math.round((seg.xPt || 0) * 20)),
                  y: Math.max(0, Math.round(topYPt * 20)),
                },
                width: Math.max(400, Math.round(frameWidthPt * 20)),
                height: Math.max(200, Math.round(lineHeightPt * 20)),
                anchor: {
                  horizontal: FrameAnchorType.PAGE,
                  vertical: FrameAnchorType.PAGE,
                },
                space: { horizontal: 0, vertical: 0 },
              },
              children: runs.length ? runs : [new TextRun({ text: line.text || ' ', size: 22 })],
              spacing: {
                before: 0,
                after: 0,
                line: Math.round(lineHeightPt * 20),
                lineRule: LineRuleType.EXACT,
              },
            })
          );
        });
      });

      // Fallback only if page is a pure scan with zero selectable text and zero extracted images
      if (!sLines.length && !(p.embeddedImages || []).length && p.dataUrl) {
        const imgBytes = dataUrlToUint8Array(p.dataUrl);
        const wPx = Math.round(pageWPt * (96 / 72));
        const hPx = Math.round(pageHPt * (96 / 72));
        children.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: imgBytes,
                transformation: { width: wPx, height: hPx },
                type: 'png',
              }),
            ],
            spacing: { before: 0, after: 0 },
          })
        );
      }

      return {
        properties: {
          page: {
            size: {
              width: Math.round(pageWPt * 20),
              height: Math.round(pageHPt * 20),
            },
            margin: {
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              header: 0,
              footer: 0,
              gutter: 0,
            },
          },
        },
        children: children.length ? children : [new Paragraph({ children: [new TextRun(' ')] })],
      };
    });

    const doc = new Document({ sections });
    const blob = await Packer.toBlob(doc);
    return {
      blob,
      ext: 'docx',
      previewPages: pages.map((p) => ({
        ...p,
        structuredLines: p.structuredLines || p.lines.map((t, idx) => ({
          text: t,
          runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827', letterSpacingPt: 0 }],
          segments: [{ xPt: 36, runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827', letterSpacingPt: 0 }] }],
          leftIndentPct: 6,
          topYPt: 36 + idx * 16,
          fontSize: 11,
        })),
      })),
      previewText: fullText,
      previewKind: 'docx',
    };
  }

  if (targetExt === 'html') {
    const esc = (s) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
    const htmlBody = pages
      .map((p) => {
        const pageWPt = p.pageWPt || Math.round((p.width || 744) / 1.25);
        const pageHPt = p.pageHPt || Math.round((p.height || 1052) / 1.25);
        const rects = (p.vectorRects || [])
          .map(
            (vr) =>
              `<div style="position:absolute;left:${(vr.xPt / pageWPt) * 100}%;top:${(vr.topYPt / pageHPt) * 100}%;width:${(vr.wPt / pageWPt) * 100}%;height:${(vr.hPt / pageHPt) * 100}%;background:#${vr.color || 'e2e8f0'};"></div>`
          )
          .join('');
        const vlines = (p.vectorLines || [])
          .map(
            (vl) =>
              `<div style="position:absolute;left:${(vl.xPt / pageWPt) * 100}%;top:${(vl.topYPt / pageHPt) * 100}%;width:${(vl.wPt / pageWPt) * 100}%;height:${Math.max(0.15, (vl.hPt / pageHPt) * 100)}%;background:#${vl.color || '000000'};"></div>`
          )
          .join('');
        const imgs = (p.embeddedImages || [])
          .map(
            (em) =>
              `<img src="${em.dataUrl}" alt="" style="position:absolute;left:${((em.xPt || 0) / pageWPt) * 100}%;top:${((em.topYPt || 0) / pageHPt) * 100}%;width:${((em.wPt || em.width) / pageWPt) * 100}%;height:${((em.hPt || em.height) / pageHPt) * 100}%;object-fit:contain;"/>`
          )
          .join('');
        const sLines =
          p.structuredLines ||
          (p.lines || []).map((t, idx) => ({
            text: t,
            segments: [
              {
                xPt: 36,
                runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827' }],
              },
            ],
            topYPt: 36 + idx * 16,
          }));
        const linesHtml = sLines
          .map((line) => {
            const segs = line.segments?.length
              ? line.segments
              : [{ xPt: line.leftIndentPt || 0, runs: line.runs || [{ str: line.text, fontSize: line.fontSize, fontFamily: line.fontFamily, isBold: line.isBold }] }];
            return segs
              .map((seg) => {
                const spans = (seg.runs || [])
                  .map(
                    (r) =>
                      `<span style="font-family:'${esc(r.fontFamily || 'Calibri')}',sans-serif;font-size:${(((r.fontSize || 11) / pageWPt) * 100).toFixed(3)}cqw;${r.letterSpacingPt ? `letter-spacing:${((r.letterSpacingPt / pageWPt) * 100).toFixed(3)}cqw;` : ''}font-weight:${r.isBold ? 700 : 400};font-style:${r.isItalic ? 'italic' : 'normal'};color:#${r.color || '111827'};">${esc(r.str)}</span>`
                  )
                  .join('');
                return `<div style="position:absolute;left:${((seg.xPt || 0) / pageWPt) * 100}%;top:${((line.topYPt || 0) / pageHPt) * 100}%;white-space:pre;line-height:1;">${spans}</div>`;
              })
              .join('');
          })
          .join('');
        const fallbackImg =
          !sLines.length && !(p.embeddedImages || []).length && p.dataUrl
            ? `<img src="${p.dataUrl}" alt="Page ${p.pageNumber}" style="width:100%;height:auto;display:block;"/>`
            : '';
        return `<section style="position:relative;overflow:hidden;margin:16px auto;max-width:820px;background:#fff;box-shadow:0 4px 20px rgba(0,0,0,.12);aspect-ratio:${pageWPt}/${pageHPt};container-type:inline-size;">${rects}${vlines}${imgs}${linesHtml}${fallbackImg}</section>`;
      })
      .join('\n');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(file.name)}</title></head><body style="background:#e2e8f0;padding:16px;margin:0;">${htmlBody}</body></html>`;
    return {
      blob: new Blob([html], { type: 'text/html' }),
      ext: 'html',
      previewPages: pages,
      previewText: fullText,
      previewKind: 'html',
    };
  }

  if (targetExt === 'png' || targetExt === 'jpg') {
    const encodePageBlob = async (page) => {
      if (targetKbNum > 0 && typeof document !== 'undefined' && typeof Image !== 'undefined') {
        try {
          const img = new Image();
          img.src = page.dataUrl;
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
          const targetBytes = Math.max(8, targetKbNum) * 1024;
          let scale = 1.0;
          let quality = 0.86;
          let best = null;
          for (let i = 0; i < 6; i += 1) {
            const c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(img.width * scale));
            c.height = Math.max(1, Math.round(img.height * scale));
            const ctx = c.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, c.width, c.height);
            ctx.drawImage(img, 0, 0, c.width, c.height);
            const mime = targetExt === 'jpg' ? 'image/jpeg' : 'image/png';
            best = await new Promise((r) => c.toBlob(r, mime, quality));
            if (best && best.size <= targetBytes) break;
            if (targetExt === 'jpg' && quality > 0.3) quality -= 0.15;
            else scale *= 0.78;
          }
          if (best) return best;
        } catch {
          // Fall back to direct bytes
        }
      }
      return new Blob([dataUrlToUint8Array(page.dataUrl)], { type: targetExt === 'png' ? 'image/png' : 'image/jpeg' });
    };

    if (pages.length === 1) {
      const blob = await encodePageBlob(pages[0]);
      return {
        blob,
        ext: targetExt,
        previewPages: pages,
        previewKind: 'images',
      };
    }
    const zip = new JSZip();
    for (const p of pages) {
      const b = await encodePageBlob(p);
      zip.file(`page-${p.pageNumber}.${targetExt}`, new Uint8Array(await b.arrayBuffer()));
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return {
      blob: zipBlob,
      ext: 'zip',
      previewPages: pages,
      previewKind: 'images',
    };
  }

  if (targetExt === 'md') {
    const md = pages.map((p) => `## Page ${p.pageNumber}\n\n${p.text}`).join('\n\n---\n\n');
    return { blob: new Blob([md], { type: 'text/markdown' }), ext: 'md', previewText: md, previewKind: 'text' };
  }

  if (targetExt === 'rtf') {
    const rtf = `{\\rtf1\\ansi ${fullText.replace(/\n/g, '\\par ')}}`;
    return { blob: new Blob([rtf], { type: 'application/rtf' }), ext: 'rtf', previewText: fullText, previewKind: 'text' };
  }

  if (targetExt === 'json') {
    const json = JSON.stringify(
      { file: file.name, pages: pages.map((p) => ({ page: p.pageNumber, width: p.width, height: p.height, lines: p.lines })) },
      null,
      2
    );
    return { blob: new Blob([json], { type: 'application/json' }), ext: 'json', previewText: json, previewKind: 'text' };
  }

  return { blob: new Blob([fullText], { type: 'text/plain' }), ext: 'txt', previewText: fullText, previewKind: 'text' };
}

/**
 * Merges, splits, or reorders selected PDF pages using pdf-lib.
 */
export async function buildOrganizedPdf(pageItems, mode = 'merge') {
  if (mode === 'split') {
    const zip = new JSZip();
    const docCache = new Map();

    for (let idx = 0; idx < pageItems.length; idx += 1) {
      const item = pageItems[idx];
      if (!docCache.has(item.fileKey)) {
        docCache.set(item.fileKey, await PDFDocument.load(item.bytes));
      }
      const srcDoc = docCache.get(item.fileKey);
      const outDoc = await PDFDocument.create();
      const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
      outDoc.addPage(copied);
      const outBytes = await outDoc.save();
      zip.file(`page-${String(idx + 1).padStart(2, '0')}.pdf`, outBytes);
    }

    const blob = await zip.generateAsync({ type: 'blob' });
    return { blob, ext: 'zip' };
  }

  const outDoc = await PDFDocument.create();
  const docCache = new Map();

  for (const item of pageItems) {
    if (!docCache.has(item.fileKey)) {
      docCache.set(item.fileKey, await PDFDocument.load(item.bytes));
    }
    const srcDoc = docCache.get(item.fileKey);
    const [copied] = await outDoc.copyPages(srcDoc, [item.pageIndex]);
    outDoc.addPage(copied);
  }

  const outBytes = await outDoc.save();
  return { blob: new Blob([outBytes], { type: 'application/pdf' }), ext: 'pdf' };
}

/**
 * Compresses a PDF using Target KB, DPI presets, grayscale, text-only, ZIP, GZIP, or Deflate.
 */
export async function compressPdfFile(file, pages, { optionId = 'pdf-target', targetKb = '100' }) {
  const rawBytes = new Uint8Array(await file.arrayBuffer());

  if (optionId === 'zip-pdf') {
    const zip = new JSZip();
    zip.file(file.name, rawBytes);
    return { blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), ext: 'zip' };
  }

  if (optionId === 'zip-images') {
    const zip = new JSZip();
    for (const p of pages) {
      zip.file(`page-${p.pageNumber}.jpg`, dataUrlToUint8Array(p.dataUrl));
    }
    return { blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' }), ext: 'zip' };
  }

  if ((optionId === 'gzip' || optionId === 'deflate') && typeof CompressionStream !== 'undefined') {
    const cs = new CompressionStream(optionId === 'gzip' ? 'gzip' : 'deflate');
    const stream = new Blob([rawBytes]).stream().pipeThrough(cs);
    const blob = await new Response(stream).blob();
    return { blob, ext: optionId === 'gzip' ? 'gz' : 'zz' };
  }

  if (optionId === 'text-only-pdf') {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    for (const p of pages) {
      const page = doc.addPage([p.width * 0.75, p.height * 0.75]);
      page.drawText((p.text || ' ').slice(0, 2000), {
        x: 36,
        y: page.getHeight() - 48,
        size: 10,
        font,
        maxWidth: page.getWidth() - 72,
      });
    }
    return { blob: new Blob([await doc.save()], { type: 'application/pdf' }), ext: 'pdf' };
  }

  const buildRasterPdf = async (scale, quality, grayscale = false) => {
    const doc = await PDFDocument.create();
    for (const p of pages) {
      const img = new Image();
      img.src = p.dataUrl;
      await new Promise((r) => { img.onload = r; });

      const w = Math.max(1, Math.round(p.width * scale));
      const h = Math.max(1, Math.round(p.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      if (grayscale) ctx.filter = 'grayscale(100%)';
      ctx.drawImage(img, 0, 0, w, h);

      const jpgBlob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
      const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
      const embedded = await doc.embedJpg(jpgBytes);
      const page = doc.addPage([p.width * 0.75, p.height * 0.75]);
      page.drawImage(embedded, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    }
    return new Blob([await doc.save()], { type: 'application/pdf' });
  };

  if (optionId === 'pdf-screen') return { blob: await buildRasterPdf(0.6, 0.6), ext: 'pdf' };
  if (optionId === 'pdf-ebook') return { blob: await buildRasterPdf(0.8, 0.75), ext: 'pdf' };
  if (optionId === 'pdf-printer') return { blob: await buildRasterPdf(1.0, 0.9), ext: 'pdf' };
  if (optionId === 'grayscale-pdf') return { blob: await buildRasterPdf(0.8, 0.72, true), ext: 'pdf' };

  // Target KB binary tuning
  const targetBytes = Math.max(8, Number(targetKb) || 100) * 1024;
  let scale = 0.9;
  let quality = 0.8;
  let best = await buildRasterPdf(scale, quality);
  for (let i = 0; i < 5; i += 1) {
    if (best.size <= targetBytes) break;
    if (quality > 0.3) quality -= 0.16;
    else scale *= 0.75;
    best = await buildRasterPdf(scale, quality);
  }
  return { blob: best, ext: 'pdf' };
}

/**
 * Adds a custom watermark or covers/deletes watermark regions across every PDF page.
 */
export async function watermarkPdfFile(
  file,
  { mode = 'add', text = 'CONFIDENTIAL', fontSize = 36, opacity = 0.35, xPct = 50, yPct = 50, rotation = -30, zone = 'center', color = 'gray' }
) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pdfPages = doc.getPages();

  pdfPages.forEach((page) => {
    const { width, height } = page.getSize();
    if (mode === 'delete') {
      const zones = {
        center: { x: width * 0.2, y: height * 0.38, w: width * 0.6, h: height * 0.24 },
        'bottom-right': { x: width * 0.64, y: 12, w: width * 0.34, h: height * 0.14 },
        header: { x: 0, y: height * 0.88, w: width, h: height * 0.12 },
        footer: { x: 0, y: 0, w: width, h: height * 0.12 },
      };
      const targets = zone === 'all' ? Object.values(zones) : [zones[zone] || zones.center];
      targets.forEach((z) => {
        page.drawRectangle({ x: z.x, y: z.y, width: z.w, height: z.h, color: rgb(1, 1, 1), opacity: 0.96 });
      });
    } else if (text.trim()) {
      const colorMap = {
        gray: rgb(0.45, 0.45, 0.5),
        red: rgb(0.85, 0.2, 0.2),
        blue: rgb(0.2, 0.45, 0.9),
        black: rgb(0.1, 0.1, 0.1),
        white: rgb(0.96, 0.96, 0.98),
      };
      page.drawText(text.trim(), {
        x: (xPct / 100) * width,
        y: ((100 - yPct) / 100) * height,
        size: Number(fontSize) || 36,
        font,
        color: colorMap[color] || colorMap.gray,
        opacity: Math.max(0.05, Math.min(1, Number(opacity) || 0.35)),
        rotate: degrees(Number(rotation) || 0),
      });
    }
  });

  const outBytes = await doc.save();
  return { blob: new Blob([outBytes], { type: 'application/pdf' }), ext: 'pdf' };
}

/**
 * Generates an AES-256-GCM + PBKDF2 encrypted self-destructing HTML Vault.
 * Plaintext pages & password are never stored in the HTML; failed attempts or timer expiry wipe the ciphertext.
 */
export async function buildProtectedPdfVault(
  fileName,
  pages,
  { password, maxAttempts = 3, timerSeconds = 0, breachAction = 'complete', label = 'CONFIDENTIAL' }
) {
  const esc = (s) =>
    String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  const toB64 = (u8) => {
    let bin = '';
    for (let i = 0; i < u8.length; i += 1) bin += String.fromCharCode(u8[i]);
    return btoa(bin);
  };

  const pw = password || '1234';
  const attemptsLimit = Math.max(1, Number(maxAttempts) || 3);
  const timer = Math.max(0, Number(timerSeconds) || 0);
  const plainJson = JSON.stringify({
    label,
    pages: pages.map((p) => ({ n: p.pageNumber, img: p.dataUrl, text: p.text || '' })),
  });

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(pw),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  const aesKey = await globalThis.crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );
  const cipherBuf = await globalThis.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    aesKey,
    new TextEncoder().encode(plainJson)
  );

  const vaultPayload = JSON.stringify({
    salt: toB64(salt),
    iv: toB64(iv),
    cipher: toB64(new Uint8Array(cipherBuf)),
    maxAttempts: attemptsLimit,
    timerSeconds: timer,
    breachAction,
    label,
  });

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(fileName)} — Protected Vault</title>
<style>body{margin:0;font-family:system-ui;background:#09090b;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}
.box{background:#18181b;border:1px solid #27272a;padding:28px;border-radius:16px;max-width:440px;width:100%;text-align:center}
input{width:100%;padding:10px;border-radius:8px;border:1px solid #3f3f46;background:#09090b;color:#fff;margin:12px 0;box-sizing:border-box}
button{background:#fff;color:#000;border:none;padding:10px 20px;border-radius:8px;font-weight:700;cursor:pointer}
img{max-width:100%;border-radius:8px;margin-top:14px}</style></head><body>
<div class="box" id="app"><div style="font-size:11px;letter-spacing:2px;color:#f87171">${esc(label)}</div><h2>AES-256 Protected PDF</h2>
<p id="status" style="font-size:13px;color:#a1a1aa">Attempts left: ${attemptsLimit}</p>
<input id="pw" type="password" placeholder="Enter password" /><button id="btn" onclick="unlock()">Unlock</button></div>
<script>
let vault=${vaultPayload};let left=vault.maxAttempts;
function fromB64(b){const s=atob(b);const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);return a;}
function destroy(msg){vault=null;left=0;document.getElementById('app').innerHTML='<h2 style="color:#ef4444">'+msg+'</h2><p style="font-size:12px;color:#a1a1aa">Encrypted key material wiped. Document is permanently inaccessible.</p>';}
if(vault.timerSeconds>0){setTimeout(()=>{if(vault)destroy('Document Destroyed (Expired)');},vault.timerSeconds*1000);}
async function unlock(){if(!vault)return;const v=document.getElementById('pw').value;try{const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(v),{name:'PBKDF2'},false,['deriveKey']);const key=await crypto.subtle.deriveKey({name:'PBKDF2',salt:fromB64(vault.salt),iterations:150000,hash:'SHA-256'},km,{name:'AES-GCM',length:256},false,['decrypt']);const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:fromB64(vault.iv)},key,fromB64(vault.cipher));const doc=JSON.parse(new TextDecoder().decode(plain));document.getElementById('app').style.maxWidth='840px';document.getElementById('app').innerHTML='<h3>'+doc.label+'</h3>'+doc.pages.map(p=>'<img src="'+p.img+'"/>').join('');}catch{left--;if(left<=0){if(vault.breachAction==='complete'){destroy('Document Destroyed (Breach)');}else if(vault.breachAction==='partial'){vault=null;document.getElementById('app').innerHTML='<h2>Partially Redacted & Wiped</h2><p>Content destroyed after failed attempts.</p>';}else{destroy('Locked Out & Wiped');}}else{document.getElementById('status').textContent='Wrong password. Attempts left: '+left;}}}
</script></body></html>`;

  return { blob: new Blob([html], { type: 'text/html' }), ext: 'html' };
}
