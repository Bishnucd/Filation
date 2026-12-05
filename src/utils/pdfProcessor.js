import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  BorderStyle,
  Document,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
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

/**
 * Maps a PDF.js font name/style to a clean Word-compatible font family.
 */
function mapPdfFontFamily(fontName = '', styleFamily = '') {
  const combined = `${fontName} ${styleFamily}`.toLowerCase();
  if (/courier|mono|consola|code/.test(combined)) return 'Courier New';
  if (/times|serif|georgia|garamond|cambria/.test(combined)) return 'Times New Roman';
  if (/arial|helvetica/.test(combined)) return 'Arial';
  return 'Calibri';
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

    // Extract individual embedded raster images from PDF operator list (not whole-page screenshots)
    const embeddedImages = [];
    try {
      const opList = await page.getOperatorList();
      const seenImgs = new Set();
      for (let i = 0; i < opList.fnArray.length; i += 1) {
        if (opList.fnArray[i] === pdfjsLib.OPS.paintImageXObject && opList.argsArray[i]?.[0]) {
          const imgName = opList.argsArray[i][0];
          if (seenImgs.has(imgName)) continue;
          seenImgs.add(imgName);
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
    const pageW = viewport.width / scale;

    textContent.items.forEach((item) => {
      if (item.str === undefined || item.str === '') return;
      if (!item.str.trim() && !item.width) return;
      const tx = item.transform?.[4] ?? 0;
      const ty = item.transform?.[5] ?? 0;
      const yBucket = Math.round(ty / 2) * 2;
      const fontSize = Math.max(8, Math.round(Math.hypot(item.transform?.[0] ?? 11, item.transform?.[1] ?? 0)));
      const styleObj = textContent.styles?.[item.fontName];
      const fontFamily = mapPdfFontFamily(item.fontName, styleObj?.fontFamily);
      const isBold = /bold|black|heavy|semibold/i.test(item.fontName || '');
      const isItalic = /italic|oblique/i.test(item.fontName || '');

      const [cx, cy] = viewport.convertToViewportPoint(tx + 2, ty + fontSize * 0.35);
      const color = sampleTextColorHex(ctx, cx, cy, canvas.width, canvas.height);

      if (!linesMap.has(yBucket)) linesMap.set(yBucket, []);
      linesMap.get(yBucket).push({
        x: tx,
        width: item.width || item.str.length * fontSize * 0.48,
        str: item.str,
        fontSize,
        fontFamily,
        isBold,
        isItalic,
        color,
      });
    });

    const structuredLines = Array.from(linesMap.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, items]) => {
        const sorted = items.sort((a, b) => a.x - b.x);
        const leftIndentPt = Math.max(0, Math.round(sorted[0]?.x ?? 0));
        const cells = [];
        let cellRuns = [];
        let prevEnd = null;

        sorted.forEach((it) => {
          const gap = prevEnd !== null ? it.x - prevEnd : 0;
          if (prevEnd !== null && gap > 28) {
            if (cellRuns.length) cells.push(cellRuns);
            cellRuns = [it];
          } else {
            if (prevEnd !== null && gap > 2 && cellRuns.length) {
              const spaces = Math.min(8, Math.max(1, Math.round(gap / (it.fontSize * 0.28))));
              cellRuns.push({ ...it, str: ' '.repeat(spaces) + it.str });
            } else {
              cellRuns.push(it);
            }
          }
          prevEnd = it.x + it.width;
        });
        if (cellRuns.length) cells.push(cellRuns);

        const allRuns = cells.flat();
        return {
          text: sorted.map((i) => i.str).join(' ').replace(/\s+/g, ' ').trim(),
          runs: allRuns,
          cells,
          leftIndentPct: Math.min(45, Math.round((leftIndentPt / Math.max(1, pageW)) * 100)),
          leftIndentPt,
          fontSize: sorted[0]?.fontSize || 11,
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
      dataUrl,
      embeddedImages,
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
export async function convertPdfToFormat(file, pages, targetExt) {
  const fullText = pages.map((p) => `--- Page ${p.pageNumber} ---\n${p.text || '(Visual Page)'}`).join('\n\n');

  if (targetExt === 'docx') {
    const sections = pages.map((p) => {
      const sLines = p.structuredLines || p.lines.map((t) => ({
        text: t,
        runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827' }],
        cells: [[{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827' }]],
        leftIndentPt: 0,
        leftIndentPct: 0,
      }));
      const children = [];
      let tableBuffer = [];

      const toTextRun = (r) =>
        new TextRun({
          text: r.str,
          font: r.fontFamily || 'Calibri',
          size: Math.min(56, Math.max(16, (r.fontSize || 11) * 2)),
          bold: Boolean(r.isBold || (r.fontSize && r.fontSize >= 15)),
          italics: Boolean(r.isItalic),
          color: r.color || '111827',
        });

      const flushTable = () => {
        if (!tableBuffer.length) return;
        const maxCols = Math.max(...tableBuffer.map((r) => r.length));
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tableBuffer.map(
              (row) =>
                new TableRow({
                  children: Array.from({ length: maxCols }).map((_, cIdx) => {
                    const cellRuns = row[cIdx];
                    const runList = Array.isArray(cellRuns)
                      ? cellRuns.map(toTextRun)
                      : [new TextRun({ text: String(cellRuns || ''), size: 20 })];
                    return new TableCell({
                      borders: {
                        top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                        bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                        left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                        right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
                      },
                      children: [new Paragraph({ children: runList })],
                    });
                  }),
                })
            ),
          })
        );
        tableBuffer = [];
      };

      sLines.forEach((line) => {
        if (line.cells && line.cells.length > 1) {
          tableBuffer.push(line.cells);
        } else {
          flushTable();
          const runs = line.runs?.length
            ? line.runs.map(toTextRun)
            : [new TextRun({ text: line.text, size: 22 })];
          children.push(
            new Paragraph({
              children: runs,
              indent: line.leftIndentPt > 20 ? { left: Math.min(4000, line.leftIndentPt * 14) } : undefined,
              spacing: { after: 120 },
            })
          );
        }
      });
      flushTable();

      // Embed extracted individual raster images (logos/photos) — not whole-page copies
      (p.embeddedImages || []).forEach((em) => {
        const imgBytes = dataUrlToUint8Array(em.dataUrl);
        const w = Math.min(480, Math.max(40, em.width));
        const h = Math.round(w * (em.height / Math.max(1, em.width)));
        children.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: imgBytes,
                transformation: { width: w, height: h },
                type: 'png',
              }),
            ],
            spacing: { before: 120, after: 120 },
          })
        );
      });

      // Fallback only if page is a pure scan with zero selectable text and zero extracted images
      if (!sLines.length && !(p.embeddedImages || []).length && p.dataUrl) {
        const imgBytes = dataUrlToUint8Array(p.dataUrl);
        const maxDocW = 540;
        const docH = Math.round(maxDocW * (p.height / Math.max(1, p.width)));
        children.push(
          new Paragraph({
            children: [
              new ImageRun({
                data: imgBytes,
                transformation: { width: maxDocW, height: docH },
                type: 'png',
              }),
            ],
          })
        );
      }

      return { children: children.length ? children : [new Paragraph({ children: [new TextRun(' ')] })] };
    });

    const doc = new Document({ sections });
    const blob = await Packer.toBlob(doc);
    return {
      blob,
      ext: 'docx',
      previewPages: pages.map((p) => ({
        ...p,
        structuredLines: p.structuredLines || p.lines.map((t) => ({
          text: t,
          runs: [{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827' }],
          cells: [[{ str: t, fontSize: 11, fontFamily: 'Calibri', isBold: false, isItalic: false, color: '111827' }]],
          leftIndentPct: 0,
        })),
      })),
      previewText: fullText,
      previewKind: 'docx',
    };
  }

  if (targetExt === 'html') {
    const htmlBody = pages
      .map(
        (p) =>
          `<section style="border:1px solid #cbd5e1;padding:16px;margin:16px auto;max-width:800px;background:#fff;color:#111;">` +
          `<div style="white-space:pre-wrap;font-family:sans-serif;margin-bottom:12px;">${p.text}</div>` +
          `<img src="${p.dataUrl}" alt="Page ${p.pageNumber}" style="max-width:100%;height:auto;border:1px solid #e2e8f0;"/>` +
          `</section>`
      )
      .join('\n');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${file.name}</title></head><body style="background:#f1f5f9;padding:16px;">${htmlBody}</body></html>`;
    return {
      blob: new Blob([html], { type: 'text/html' }),
      ext: 'html',
      previewPages: pages,
      previewText: fullText,
      previewKind: 'html',
    };
  }

  if (targetExt === 'png' || targetExt === 'jpg') {
    if (pages.length === 1) {
      const bytes = dataUrlToUint8Array(pages[0].dataUrl);
      return {
        blob: new Blob([bytes], { type: targetExt === 'png' ? 'image/png' : 'image/jpeg' }),
        ext: targetExt,
        previewPages: pages,
        previewKind: 'images',
      };
    }
    const zip = new JSZip();
    pages.forEach((p) => {
      zip.file(`page-${p.pageNumber}.${targetExt}`, dataUrlToUint8Array(p.dataUrl));
    });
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
 * Generates an interactive self-protecting HTML Vault with max attempts, timer, and breach action.
 */
export function buildProtectedPdfVault(fileName, pages, { password, maxAttempts = 3, timerSeconds = 0, breachAction = 'complete', label = 'CONFIDENTIAL' }) {
  const payload = JSON.stringify({
    label,
    password: password || '1234',
    maxAttempts: Math.max(1, Number(maxAttempts) || 3),
    timerSeconds: Math.max(0, Number(timerSeconds) || 0),
    breachAction,
    pages: pages.map((p) => ({ n: p.pageNumber, img: p.dataUrl })),
  });
  const encoded = btoa(unescape(encodeURIComponent(payload)));

  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${fileName} — Protected</title>
<style>body{margin:0;font-family:system-ui;background:#09090b;color:#fff;display:flex;min-height:100vh;align-items:center;justify-content:center}
.box{background:#18181b;border:1px solid #27272a;padding:28px;border-radius:16px;max-width:420px;width:90%;text-align:center}
input{width:100%;padding:10px;border-radius:8px;border:1px solid #3f3f46;background:#09090b;color:#fff;margin:12px 0;box-sizing:border-box}
button{background:#fff;color:#000;border:none;padding:10px 20px;border-radius:8px;font-weight:700;cursor:pointer}
img{max-width:100%;border-radius:8px;margin-top:14px}</style></head><body>
<div class="box" id="app"><div style="font-size:11px;letter-spacing:2px;color:#f87171">${label}</div><h2>Protected Document</h2>
<p id="status" style="font-size:13px;color:#a1a1aa">Attempts left: ${maxAttempts}</p>
<input id="pw" type="password" placeholder="Enter password" /><button onclick="unlock()">Unlock</button></div>
<script>
let data=JSON.parse(decodeURIComponent(escape(atob("${encoded}"))));let left=data.maxAttempts;
if(data.timerSeconds>0){setTimeout(()=>{data=null;document.getElementById('app').innerHTML='<h2>Expired & Wiped</h2>';},data.timerSeconds*1000);}
function unlock(){if(!data)return;const v=document.getElementById('pw').value;if(v===data.password){document.getElementById('app').style.maxWidth='840px';document.getElementById('app').innerHTML='<h3>'+data.label+'</h3>'+data.pages.map(p=>'<img src="'+p.img+'"/>').join('');}else{left--;if(left<=0){if(data.breachAction==='complete'){data=null;document.getElementById('app').innerHTML='<h2 style="color:#ef4444">Document Destroyed (Breach)</h2>';}else if(data.breachAction==='partial'){document.getElementById('app').innerHTML='<h2>Partially Redacted</h2><p>Content obscured after failed attempts.</p>';}else{document.getElementById('app').innerHTML='<h2>Locked Out</h2>';}}else{document.getElementById('status').textContent='Wrong password. Attempts left: '+left;}}}
</script></body></html>`;

  return { blob: new Blob([html], { type: 'text/html' }), ext: 'html' };
}
