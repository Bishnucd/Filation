/**
 * Client-side processors for Fonts, Documents, Presentations, and E-books.
 * Uses JSZip + XML/HTML parsing to render human-eye document pages, slides, and chapters without raw binary garbage.
 */
import JSZip from 'jszip';
import { Document, Packer, Paragraph, TextRun } from 'docx';

function decodeXmlEntities(str = '') {
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function stripHtmlToBlocks(html = '') {
  const cleaned = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  const blocks = [];
  const tagRegex = /<(h[1-6]|p|li|blockquote)[^>]*>([\s\S]*?)<\/\1>/gi;
  let m;
  while ((m = tagRegex.exec(cleaned)) !== null && blocks.length < 180) {
    const tag = m[1].toLowerCase();
    const text = decodeXmlEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (!text) continue;
    blocks.push({
      type: tag.startsWith('h') ? 'heading' : 'paragraph',
      level: tag.startsWith('h') ? Number(tag[1]) : 0,
      runs: [{ text, bold: tag.startsWith('h'), italic: false, size: tag === 'h1' ? 16 : tag.startsWith('h') ? 13 : 10.5 }],
      text,
    });
  }
  if (!blocks.length) {
    const fallback = decodeXmlEntities(cleaned.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (fallback) {
      blocks.push({
        type: 'paragraph',
        level: 0,
        runs: [{ text: fallback.slice(0, 2400), bold: false, italic: false, size: 10.5 }],
        text: fallback.slice(0, 2400),
      });
    }
  }
  return blocks;
}

async function parseDocxZip(zip) {
  const docXml = await zip.file('word/document.xml')?.async('string');
  if (!docXml) return null;

  const blocks = [];
  const pages = [];
  let currentBlocks = [];

  const pushPage = () => {
    if (!currentBlocks.length) return;
    pages.push({
      pageNumber: pages.length + 1,
      kind: 'docx',
      blocks: currentBlocks,
      text: currentBlocks.map((b) => b.text).join('\n'),
    });
    currentBlocks = [];
  };

  // Extract paragraphs (<w:p>) and tables (<w:tbl>) in order
  const bodyMatch = docXml.match(/<w:body[^>]*>([\s\S]*)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : docXml;
  const topTokens = bodyXml.match(/<w:tbl[\s\S]*?<\/w:tbl>|<w:p[\s\S]*?<\/w:p>/g) || [];

  for (const tok of topTokens) {
    if (tok.startsWith('<w:tbl')) {
      const rows = [];
      const trs = tok.match(/<w:tr[\s\S]*?<\/w:tr>/g) || [];
      for (const tr of trs.slice(0, 20)) {
        const cells = [];
        const tcs = tr.match(/<w:tc[\s\S]*?<\/w:tc>/g) || [];
        for (const tc of tcs.slice(0, 8)) {
          const texts = (tc.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || []).map((t) =>
            decodeXmlEntities(t.replace(/<[^>]+>/g, ''))
          );
          cells.push(texts.join('').trim());
        }
        if (cells.some(Boolean)) rows.push(cells);
      }
      if (rows.length) {
        const tblBlock = { type: 'table', rows, text: rows.map((r) => r.join(' | ')).join('\n') };
        blocks.push(tblBlock);
        currentBlocks.push(tblBlock);
      }
      continue;
    }

    if (tok.includes('w:type="page"')) {
      pushPage();
    }

    const styleMatch = tok.match(/<w:pStyle[^>]*w:val="([^"]+)"/);
    const styleVal = styleMatch ? styleMatch[1] : '';
    const isHeading = /heading|title|subtitle/i.test(styleVal);

    const runs = [];
    const runMatches = tok.match(/<w:r[\s\S]*?<\/w:r>/g) || [];
    for (const r of runMatches) {
      const tParts = (r.match(/<w:t[^>]*>([\s\S]*?)<\/w:t>/g) || []).map((t) =>
        decodeXmlEntities(t.replace(/<[^>]+>/g, ''))
      );
      const text = tParts.join('');
      if (!text) continue;
      const bold = isHeading || /<w:b(?:\s|\/|>)/.test(r);
      const italic = /<w:i(?:\s|\/|>)/.test(r);
      const szMatch = r.match(/<w:sz[^>]*w:val="(\d+)"/);
      const colorMatch = r.match(/<w:color[^>]*w:val="([0-9a-fA-F]{6})"/);
      runs.push({
        text,
        bold,
        italic,
        size: szMatch ? Math.max(8, Math.min(24, Number(szMatch[1]) / 2)) : isHeading ? 14 : 10.5,
        color: colorMatch ? colorMatch[1] : '111827',
      });
    }

    const fullLine = runs.map((r) => r.text).join('').trim();
    if (fullLine) {
      const pBlock = {
        type: isHeading ? 'heading' : 'paragraph',
        runs,
        text: fullLine,
      };
      blocks.push(pBlock);
      currentBlocks.push(pBlock);
      if (currentBlocks.length >= 24) pushPage();
    }
  }
  pushPage();

  return {
    structuredPages: pages.length
      ? pages
      : [{ pageNumber: 1, kind: 'docx', blocks: [], text: 'Empty Word Document' }],
    extractedText: blocks.map((b) => b.text).join('\n') || 'Word Document ready.',
  };
}

async function parsePptxZip(zip) {
  const slideNames = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/i.test(n))
    .sort((a, b) => {
      const na = parseInt(a.match(/\d+/)?.[0] || '0', 10);
      const nb = parseInt(b.match(/\d+/)?.[0] || '0', 10);
      return na - nb;
    });

  if (!slideNames.length) return null;
  const pages = [];

  for (let i = 0; i < slideNames.length; i += 1) {
    const xml = await zip.file(slideNames[i])?.async('string');
    if (!xml) continue;
    const paras = xml.match(/<a:p[\s\S]*?<\/a:p>/g) || [];
    const blocks = [];
    paras.forEach((p, idx) => {
      const texts = (p.match(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g) || []).map((t) =>
        decodeXmlEntities(t.replace(/<[^>]+>/g, ''))
      );
      const line = texts.join('').trim();
      if (!line) return;
      blocks.push({
        type: idx === 0 ? 'heading' : 'paragraph',
        runs: [{ text: line, bold: idx === 0, italic: false, size: idx === 0 ? 15 : 10.5, color: '111827' }],
        text: line,
      });
    });
    pages.push({
      pageNumber: i + 1,
      kind: 'pptx',
      title: `Slide ${i + 1}`,
      blocks,
      text: blocks.map((b) => b.text).join('\n') || `Slide ${i + 1}`,
    });
  }

  return {
    structuredPages: pages,
    extractedText: pages.map((p) => `--- Slide ${p.pageNumber} ---\n${p.text}`).join('\n\n'),
  };
}

async function parseEpubZip(zip) {
  const htmlFiles = Object.keys(zip.files)
    .filter((n) => /\.(xhtml|html|htm)$/i.test(n) && !/toc|nav|cover/i.test(n))
    .sort();
  if (!htmlFiles.length) return null;

  let bookMeta = {};
  const opfName = Object.keys(zip.files).find((n) => /\.opf$/i.test(n));
  if (opfName) {
    const opf = await zip.file(opfName)?.async('string');
    if (opf) {
      const titleM = opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
      const authorM = opf.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i);
      bookMeta = {
        title: titleM ? decodeXmlEntities(titleM[1]).trim() : '',
        author: authorM ? decodeXmlEntities(authorM[1]).trim() : '',
      };
    }
  }

  const pages = [];
  for (let i = 0; i < Math.min(htmlFiles.length, 40); i += 1) {
    const content = await zip.file(htmlFiles[i])?.async('string');
    if (!content) continue;
    const blocks = stripHtmlToBlocks(content).slice(0, 30);
    if (!blocks.length) continue;
    pages.push({
      pageNumber: pages.length + 1,
      kind: 'epub',
      title: `Chapter ${pages.length + 1}`,
      blocks,
      text: blocks.map((b) => b.text).join('\n'),
    });
  }

  return {
    bookMeta,
    structuredPages: pages.length
      ? pages
      : [{ pageNumber: 1, kind: 'epub', blocks: [], text: 'EPUB Book ready.' }],
    extractedText: pages.map((p) => p.text).join('\n\n') || 'EPUB Book ready.',
  };
}

/**
 * Generates a valid, standards-compliant single-page PDF containing plain text lines.
 */
export function buildSimplePdfBlob(textContent) {
  const lines = String(textContent || 'Filation Export')
    .replace(/\r?\n/g, '\n')
    .split('\n')
    .slice(0, 45)
    .map((l) => l.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)').slice(0, 90));

  const streamOps = [
    'BT',
    '/F1 11 Tf',
    '50 760 Td',
    '14 TL',
    ...lines.map((line) => `(${line}) Tj T*`),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${streamOps.length} >> stream\n${streamOps}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefPos = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

/**
 * Parses binary Office/EPUB ZIP packages (DOCX, PPTX, EPUB) into clean structured pages/slides/chapters,
 * never leaking raw ZIP/binary garbage into previews.
 */
export async function inspectBinaryFile(file) {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  // ZIP-based Office / EPUB formats start with PK (0x50 0x4B)
  if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
    try {
      const zip = await JSZip.loadAsync(bytes);
      const parsed =
        ext === 'pptx' || zip.file('ppt/presentation.xml')
          ? await parsePptxZip(zip)
          : ext === 'epub' || zip.file('META-INF/container.xml')
            ? await parseEpubZip(zip)
            : await parseDocxZip(zip);

      if (parsed) {
        return {
          bytes,
          zip,
          sizeKb: (file.size / 1024).toFixed(1),
          estimatedPages: parsed.structuredPages.length,
          structuredPages: parsed.structuredPages,
          bookMeta: parsed.bookMeta || null,
          extractedText: parsed.extractedText,
        };
      }
    } catch {
      // Fall through if archive is malformed
    }
  }

  // Plain-text / RTF fallback
  const decoder = new TextDecoder('utf-8', { fatal: false });
  const raw = decoder.decode(bytes);
  const cleanText = raw
    .replace(/\\par\b/g, '\n')
    .replace(/\\[a-z]+\d* ?/gi, '')
    .replace(/[{}]/g, '')
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const lines = cleanText.split(/\r?\n/).filter((l) => l.trim());
  const blocks = lines.slice(0, 40).map((l) => ({
    type: 'paragraph',
    runs: [{ text: l, bold: false, italic: false, size: 10.5, color: '111827' }],
    text: l,
  }));

  return {
    bytes,
    sizeKb: (file.size / 1024).toFixed(1),
    estimatedPages: Math.max(1, Math.ceil(lines.length / 28)),
    structuredPages: [{ pageNumber: 1, kind: ext || 'doc', blocks, text: cleanText }],
    extractedText: cleanText || `${file.name} (${(file.size / 1024).toFixed(1)} KB)`,
  };
}

export async function processFontTool(toolId, file, opts = {}) {
  const baseName = file.name.replace(/\.[^.]+$/, '');
  const family = opts.familyName || baseName.replace(/[^a-zA-Z0-9_-]/g, '');

  if (toolId === 'font-css') {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'woff2';
    const css = `@font-face {\n  font-family: '${family}';\n  src: url('./${file.name}') format('${ext}');\n  font-weight: 400;\n  font-style: normal;\n  font-display: swap;\n}`;
    return { content: css, ext: 'css', mime: 'text/css' };
  }

  if (toolId === 'font-glyphs') {
    const sample = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ\nabcdefghijklmnopqrstuvwxyz\n0123456789\n!@#$%^&*()_+-=[]{}|;:\'",.<>?/';
    return { content: sample, ext: 'txt', mime: 'text/plain' };
  }

  if (toolId === 'font-meta') {
    const info = `Font File: ${file.name}\nFamily: ${family}\nSize: ${(file.size / 1024).toFixed(1)} KB\nType: ${file.type || 'font/sfnt'}`;
    return { content: info, ext: 'txt', mime: 'text/plain' };
  }

  const buffer = await file.arrayBuffer();
  const targetExt = opts.targetExt || 'woff2';
  return { blob: new Blob([buffer], { type: 'font/woff2' }), ext: targetExt };
}

export async function processDocumentPackageTool(categoryId, toolId, file, opts = {}) {
  const inspected = await inspectBinaryFile(file);
  const wantsPdf = opts.targetExt === 'pdf' || toolId === 'pdf-watermark' || toolId === 'pdf-compress';

  if (wantsPdf) {
    const header = opts.watermark && opts.wmMode !== 'delete' ? `[${opts.watermark}]\n\n` : '';
    const blob = buildSimplePdfBlob(`${header}${file.name}\n\n${inspected.extractedText}`);
    return {
      blob,
      previewText: `${header}${inspected.extractedText}`,
      structuredPages: inspected.structuredPages,
      ext: 'pdf',
    };
  }

  // Lossless DEFLATE-9 recompression for DOCX / EPUB / PPTX (preserves 100% of text, styles, tables & images)
  if ((toolId === 'doc-compress' || toolId === 'ebook-optimize' || toolId === 'ppt-compress') && inspected.zip) {
    const compressedBlob = await inspected.zip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    });
    return {
      blob: compressedBlob,
      previewText: inspected.extractedText,
      structuredPages: inspected.structuredPages,
      ext: file.name.split('.').pop()?.toLowerCase() || 'docx',
    };
  }

  // Strip author/revision metadata while keeping 100% of document content
  if (toolId === 'doc-clean' && inspected.zip) {
    const cleanZip = await JSZip.loadAsync(inspected.bytes);
    cleanZip.remove('docProps/core.xml');
    cleanZip.remove('docProps/app.xml');
    const cleanBlob = await cleanZip.generateAsync({
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    });
    return {
      blob: cleanBlob,
      previewText: inspected.extractedText,
      structuredPages: inspected.structuredPages,
      ext: file.name.split('.').pop()?.toLowerCase() || 'docx',
    };
  }

  if (
    toolId.includes('extract') ||
    toolId.includes('notes') ||
    opts.targetExt === 'txt'
  ) {
    const summary = inspected.extractedText;
    return {
      content: summary,
      previewText: summary,
      structuredPages: inspected.structuredPages,
      ext: 'txt',
      mime: 'text/plain',
    };
  }

  if (opts.targetExt === 'docx' && categoryId === 'documents') {
    const doc = new Document({
      sections: (inspected.structuredPages || []).map((p) => ({
        children: (p.blocks || []).map(
          (b) =>
            new Paragraph({
              children: (b.runs || [{ text: b.text }]).map(
                (r) =>
                  new TextRun({
                    text: r.text,
                    bold: Boolean(r.bold),
                    italics: Boolean(r.italic),
                    size: Math.round((r.size || 11) * 2),
                    color: r.color || '111827',
                  })
              ),
              spacing: { after: 140 },
            })
        ),
      })),
    });
    const docxBlob = await Packer.toBlob(doc);
    return {
      blob: docxBlob,
      previewText: inspected.extractedText,
      structuredPages: inspected.structuredPages,
      ext: 'docx',
    };
  }

  const fallbackExt =
    opts.targetExt ||
    (categoryId === 'ebooks' ? 'epub'
      : categoryId === 'presentations' ? 'pptx'
        : categoryId === 'documents' ? 'docx'
          : 'pdf');

  return {
    blob: new Blob([inspected.bytes], { type: file.type || 'application/octet-stream' }),
    previewText: inspected.extractedText,
    structuredPages: inspected.structuredPages,
    ext: fallbackExt,
  };
}
