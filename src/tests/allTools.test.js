import { describe, it, expect } from 'vitest';
import { categories } from '../data/categories';
import { environmentStages } from '../data/environmentStages';
import {
  processTextTool,
  processWebTool,
  processDataTool,
  processSpreadsheetTool,
} from '../utils/textDataProcessor';
import {
  buildSimplePdfBlob,
  inspectBinaryFile,
  processDocumentPackageTool,
  processFontTool,
} from '../utils/docFontProcessor';

describe('Filation Top-5 Catalog & Environmental Stages', () => {
  it('defines the top 5 categories with 5 focused tools each (25 total)', () => {
    expect(categories).toHaveLength(5);
    expect(categories.map((c) => c.id)).toEqual([
      'pdfs',
      'images',
      'documents',
      'spreadsheets',
      'presentations',
    ]);
    const totalTools = categories.reduce((sum, c) => sum + c.tools.length, 0);
    expect(totalTools).toBe(25);
    categories.forEach((cat) => {
      expect(cat.tools).toHaveLength(5);
      cat.tools.forEach((tool) => {
        expect(tool.id).toBeTruthy();
        expect(tool.shortName).toBeTruthy();
        expect(tool.name).toBeTruthy();
        expect(tool.description).toBeTruthy();
      });
    });
  });

  it('defines 5 celestial environment stages aligned with categories', () => {
    expect(environmentStages).toHaveLength(5);
    expect(environmentStages[0].orbState).toBe('sun');
    expect(environmentStages[4].orbState).toBe('moon');
  });
});

describe('Text Files processor across formats', () => {
  const sample = '# Hello\n**World**  \nhello\nhello\n';

  it('runs all Text processor tools cleanly', () => {
    ['txt-convert', 'txt-edit', 'txt-regex', 'txt-count', 'txt-split'].forEach((id) => {
      const res = processTextTool(id, sample, {
        baseName: 'notes.txt',
        targetExt: 'rtf',
        caseMode: 'upper',
        eol: 'crlf',
        findPattern: 'hello',
        replaceText: 'hi',
        sortOrder: 'asc',
      });
      expect(res.content).toBeTruthy();
      expect(res.ext).toBeTruthy();
    });

    expect(processTextTool('txt-convert', 'abc', { targetExt: 'rtf' }).content).toContain('\\rtf1');
    expect(processTextTool('txt-edit', 'a\nb', { eol: 'crlf', caseMode: 'upper' }).content).toBe('A\r\nB');
    expect(processTextTool('txt-regex', 'b\na\na', { dedup: true }).content).toBe('b\na');
  });
});

describe('Web Documents processor across HTML/CSS/SVG/MD', () => {
  const sampleHtml = '<html><head><title>Test</title><meta name="description" content="demo"/></head><body><h1>Hi</h1><!-- c --><p>World</p></body></html>';

  it('runs all Web processor tools cleanly', () => {
    ['web-convert', 'web-format', 'svg-opt', 'web-meta', 'html-strip'].forEach((id) => {
      const res = processWebTool(id, sampleHtml);
      expect(res.content).toBeTruthy();
      expect(res.ext).toBeTruthy();
    });

    expect(processWebTool('web-convert', '<h1>Heading</h1>', { targetExt: 'md' }).content).toBe('# Heading');
    expect(processWebTool('web-format', '<div>  hello  </div><!-- x -->', { minify: true }).content).toBe('<div> hello </div>');
    expect(processWebTool('web-convert', 'hello', { targetExt: 'base64' }).content).toContain('data:text/html;base64,');
  });
});

describe('Data Files processor across JSON/XML/YAML/TOML/CSV/SQL', () => {
  const sampleJson = JSON.stringify([{ name: 'Alice', email: 'alice@example.com', phone: '555-123-4567' }]);
  const sampleCsv = 'name,role\nAlice,Admin\nBob,User';

  it('runs all Data processor tools across multiple formats', () => {
    ['data-convert', 'json-format', 'json-schema', 'data-mask', 'data-split'].forEach((id) => {
      const res = processDataTool(id, sampleJson, { targetExt: 'yaml' });
      expect(res.content).toBeTruthy();
    });

    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'xml' }).content).toContain('<a>1</a>');
    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'yaml' }).content).toContain('a: 1');
    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'toml' }).content).toContain('a = 1');
    expect(processDataTool('data-convert', '[{"a":1}]', { targetExt: 'csv' }).content).toContain('a\n1');
    expect(processDataTool('data-mask', sampleJson).content).toContain('***@***.***');
    expect(processDataTool('data-convert', sampleCsv, { targetExt: 'sql' }).content).toContain('INSERT INTO records');
  });
});

describe('Spreadsheets (5 tools) across CSV/TSV/Pipe/Semicolon/JSON', () => {
  const sampleCsv = 'id,name\n1,Alice\n1,Alice\n,\n2,Bob';
  const sheetCat = categories.find((c) => c.id === 'spreadsheets');

  it('runs all 5 Spreadsheets tools cleanly', () => {
    sheetCat.tools.forEach((tool) => {
      const res = processSpreadsheetTool(tool.id, sampleCsv, { outDelim: 'tab', dedup: true });
      expect(res.content).toBeTruthy();
    });
    expect(processSpreadsheetTool('csv-delim', 'a,b\n1,2', { outDelim: 'semi' }).content).toBe('a;b\n1;2');
    expect(processSpreadsheetTool('sheet-clean', sampleCsv, { dedup: true }).content.split('\n')).toHaveLength(3);
  });
});

describe('Fonts, Documents, Presentations, E-books & PDFs (50 tools)', () => {
  const fontFile = new File([new Uint8Array([0, 1, 0, 0, 65, 66])], 'Inter-Regular.ttf', { type: 'font/ttf' });
  const docFile = new File([new TextEncoder().encode('%PDF-1.4\n1 0 obj << /Type /Page >>\nHello Filation Document')], 'sample.pdf', { type: 'application/pdf' });

  it('runs Fonts processor tools across TTF/OTF/WOFF/WOFF2/EOT', async () => {
    for (const id of ['font-convert', 'font-preview', 'font-css', 'font-glyphs', 'font-meta']) {
      const res = await processFontTool(id, fontFile, { targetExt: 'woff2' });
      expect(res.ext).toBeTruthy();
      expect(res.blob || res.content).toBeTruthy();
    }
  });

  it('runs all Presentation, Document & PDF tools', async () => {
    const docCats = categories.filter((c) => ['presentations', 'documents', 'pdfs'].includes(c.id));
    for (const cat of docCats) {
      for (const tool of cat.tools) {
        const res = await processDocumentPackageTool(cat.id, tool.id, docFile, { watermark: 'DRAFT' });
        expect(res.ext).toBeTruthy();
        expect(res.blob || res.content).toBeTruthy();
      }
    }
  });

  it('generates a valid PDF binary header and inspects pages', async () => {
    const pdfBlob = buildSimplePdfBlob('Line 1\nLine 2');
    const text = await pdfBlob.text();
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('%%EOF');

    const inspected = await inspectBinaryFile(docFile);
    expect(inspected.estimatedPages).toBe(1);
    expect(inspected.extractedText).toContain('Hello Filation Document');
  });
});

describe('Images (10 tools) across all 10 formats, units, target KB & watermarks', async () => {
  const {
    CONVERT_IMAGE_FORMATS,
    RESIZE_UNITS,
    unitToPixels,
    convertImage,
    resizeImage,
    compressImage,
    transformImage,
    filterOrWatermarkImage,
    editImagePipeline,
    detectWatermarkRegions,
    applyWatermarkOrClean,
    removeBackgroundSimple,
    imageToPdf,
  } = await import('../utils/imageProcessor');

  const createMockImg = () => ({ naturalWidth: 200, naturalHeight: 100 });

  it('supports all 10 convert formats, 10 resize units, target KB, crop, rotate, watermark, filters, and PDF target KB', async () => {
    expect(CONVERT_IMAGE_FORMATS).toHaveLength(10);
    expect(RESIZE_UNITS).toHaveLength(10);
    expect(unitToPixels(50, '%', 200)).toBe(100);
    expect(unitToPixels(1, 'in', 200)).toBe(96);

    const originalDocument = globalThis.document;
    globalThis.document = {
      createElement: (tag) => {
        if (tag !== 'canvas') return {};
        const ctx = {
          fillStyle: '',
          filter: 'none',
          font: '',
          textAlign: 'left',
          fillRect: () => {},
          drawImage: () => {},
          translate: () => {},
          rotate: () => {},
          scale: () => {},
          fillText: () => {},
          save: () => {},
          restore: () => {},
          beginPath: () => {},
          rect: () => {},
          clip: () => {},
          getImageData: () => ({ data: new Uint8ClampedArray(16) }),
          putImageData: () => {},
        };
        return {
          width: 200,
          height: 100,
          getContext: () => ctx,
          toDataURL: () => 'data:image/png;base64,AAAA',
          toBlob: (cb, mime = 'image/png') => cb(new Blob(['mock-bytes'], { type: mime })),
        };
      },
    };

    try {
      const img = createMockImg();
      for (const fmt of CONVERT_IMAGE_FORMATS) {
        const res = await convertImage(img, { mimeType: fmt.mime, extOverride: fmt.ext });
        expect(res.blob).toBeTruthy();
        expect(res.ext).toBe(fmt.ext);
      }

      const targetedPng = await convertImage(img, { mimeType: 'image/png', targetKb: 70 });
      expect(targetedPng.ext).toBe('png');
      expect(targetedPng.blob).toBeTruthy();

      const resized = await resizeImage(img, { width: 80, height: 40 });
      expect(resized.width).toBe(80);
      expect(resized.height).toBe(40);

      const targetResized = await resizeImage(img, { targetKb: 50 });
      expect(targetResized.blob).toBeTruthy();

      const lossy = await compressImage(img, { targetKb: 15, mode: 'lossy' });
      expect(lossy.ext).toBe('jpg');
      const lossless = await compressImage(img, { targetKb: 15, mode: 'lossless' });
      expect(lossless.ext).toBe('png');

      const rotated = await transformImage(img, { rotateDeg: 90, flipH: true });
      expect(rotated.width).toBe(100);
      expect(rotated.height).toBe(200);

      const cropped = await filterOrWatermarkImage(img, { cropRatio: '1:1', innerZoom: 1.2, watermarkType: 'tiled', watermarkText: 'Filation' });
      expect(cropped.width).toBe(100);

      const bgRemoved = await removeBackgroundSimple(img);
      expect(bgRemoved.ext).toBe('png');

      const pdf = await imageToPdf(img, 100);
      expect(pdf.ext).toBe('pdf');
      expect(await pdf.blob.text()).toContain('%PDF-1.4');

      const edited = await editImagePipeline(img, { cropRatio: '1:1', zoomPercent: 20, rotateDeg: 45, brightness: 110 });
      expect(edited.ext).toBe('png');

      const regions = detectWatermarkRegions(img);
      expect(regions.length).toBeGreaterThanOrEqual(4);
      const cleanedWm = await applyWatermarkOrClean(img, { mode: 'delete', selectedRegionId: 'bottom-right' });
      expect(cleanedWm.ext).toBe('png');
    } finally {
      globalThis.document = originalDocument;
    }
  });
});

describe('PDF Studio (pdf-lib, docx, jszip)', async () => {
  const {
    PDF_CONVERT_FORMATS,
    PDF_COMPRESS_OPTIONS,
    convertPdfToFormat,
    buildProtectedPdfVault,
    watermarkPdfFile,
  } = await import('../utils/pdfProcessor');
  const { PDFDocument } = await import('pdf-lib');

  it('provides 8 PDF convert formats, 10 compress options, real DOCX generation, watermark, and protected vault', async () => {
    expect(PDF_CONVERT_FORMATS.length).toBeGreaterThanOrEqual(6);
    expect(PDF_COMPRESS_OPTIONS).toHaveLength(10);

    const mockPages = [
      {
        pageNumber: 1,
        width: 400,
        height: 600,
        dataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
        lines: ['Invoice #101', 'Total: $42.00'],
        text: 'Invoice #101\nTotal: $42.00',
      },
    ];
    const dummyFile = new File(['%PDF-1.4'], 'invoice.pdf', { type: 'application/pdf' });

    const docxRes = await convertPdfToFormat(dummyFile, mockPages, 'docx');
    expect(docxRes.ext).toBe('docx');
    const docxHeader = new Uint8Array(await docxRes.blob.arrayBuffer()).slice(0, 2);
    expect(String.fromCharCode(...docxHeader)).toBe('PK'); // Valid ZIP/DOCX container

    const htmlRes = await convertPdfToFormat(dummyFile, mockPages, 'html');
    expect(htmlRes.ext).toBe('html');
    expect(await htmlRes.blob.text()).toContain('Invoice #101');

    const vault = await buildProtectedPdfVault('invoice.pdf', mockPages, {
      password: 'secret',
      maxAttempts: 3,
      timerSeconds: 60,
      breachAction: 'complete',
    });
    expect(vault.ext).toBe('html');
    const vaultText = await vault.blob.text();
    expect(vaultText).toContain('Document Destroyed');
    expect(vaultText).toContain('AES-GCM');
    expect(vaultText).not.toContain('"secret"');

    // Real pdf-lib watermark test
    const pdfDoc = await PDFDocument.create();
    pdfDoc.addPage([400, 600]);
    const pdfBytes = await pdfDoc.save();
    const realPdfFile = new File([pdfBytes], 'real.pdf', { type: 'application/pdf' });
    const wmRes = await watermarkPdfFile(realPdfFile, { mode: 'add', text: 'DRAFT', fontSize: 32 });
    expect(wmRes.ext).toBe('pdf');
    expect((await wmRes.blob.text()).startsWith('%PDF-')).toBe(true);
  });

  it('runs server-side PDF-to-DOCX layout engine with vector shapes and text frames', async () => {
    const { PDFDocument, rgb, StandardFonts } = await import('pdf-lib');
    const { convertPdfBytesToDocxOnServer } = await import('../../server/pdfLayoutEngine.js');
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 842]);
    const font = await doc.embedFont(StandardFonts.HelveticaBold);
    page.drawRectangle({ x: 40, y: 740, width: 515, height: 40, color: rgb(0.1, 0.3, 0.7) });
    page.drawText('INVOICE #101', { x: 50, y: 752, size: 18, font, color: rgb(1, 1, 1) });
    page.drawLine({ start: { x: 40, y: 720 }, end: { x: 555, y: 720 }, thickness: 2, color: rgb(0.2, 0.2, 0.2) });
    const bytes = await doc.save();

    const { docxBuffer, previewPages } = await convertPdfBytesToDocxOnServer(bytes);
    expect(docxBuffer[0]).toBe(0x50); // 'P'
    expect(docxBuffer[1]).toBe(0x4b); // 'K'
    expect(previewPages).toHaveLength(1);
    expect(previewPages[0].vectorRects.length).toBeGreaterThanOrEqual(1);
    expect(previewPages[0].vectorLines.length).toBeGreaterThanOrEqual(1);
    expect(previewPages[0].text).toContain('INVOICE #101');
  });
});
