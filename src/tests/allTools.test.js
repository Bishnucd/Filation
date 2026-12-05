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

describe('Filation 100-Tool Catalog & Environmental Stages', () => {
  it('defines all 10 categories (5 consolidated Image tools + 90 across other categories)', () => {
    expect(categories).toHaveLength(10);
    const totalTools = categories.reduce((sum, c) => sum + c.tools.length, 0);
    expect(totalTools).toBe(95);
    categories.forEach((cat) => {
      expect(cat.tools.length).toBeGreaterThanOrEqual(5);
      cat.tools.forEach((tool) => {
        expect(tool.id).toBeTruthy();
        expect(tool.shortName).toBeTruthy();
        expect(tool.name).toBeTruthy();
        expect(tool.description).toBeTruthy();
      });
    });
  });

  it('defines 10 celestial environment stages aligned with categories', () => {
    expect(environmentStages).toHaveLength(10);
    expect(environmentStages[0].orbState).toBe('sun');
    expect(environmentStages[9].orbState).toBe('moon');
  });
});

describe('Text Files (10 tools) across formats', () => {
  const sample = '# Hello\n**World**  \nhello\nhello\n';
  const textCat = categories.find((c) => c.id === 'text');

  it('runs all 10 Text Files tools cleanly', () => {
    textCat.tools.forEach((tool) => {
      const res = processTextTool(tool.id, sample, {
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
    expect(processTextTool('md-render', '# Title').content).toContain('<h1>Title</h1>');
    expect(processTextTool('txt-eol', 'a\nb', { eol: 'crlf' }).content).toBe('a\r\nb');
    expect(processTextTool('txt-dedup', 'b\na\na').content).toBe('b\na');
  });
});

describe('Web Documents (10 tools) across HTML/CSS/SVG/MD', () => {
  const sampleHtml = '<html><head><title>Test</title><meta name="description" content="demo"/></head><body><h1>Hi</h1><!-- c --><p>World</p></body></html>';
  const webCat = categories.find((c) => c.id === 'web');

  it('runs all 10 Web Documents tools cleanly', () => {
    webCat.tools.forEach((tool) => {
      const res = processWebTool(tool.id, sampleHtml);
      expect(res.content).toBeTruthy();
      expect(res.ext).toBeTruthy();
    });

    expect(processWebTool('html-to-md', '<h1>Heading</h1>').content).toBe('# Heading');
    expect(processWebTool('web-minify', '<div>  hello  </div><!-- x -->').content).toBe('<div> hello </div>');
    expect(processWebTool('web-base64', 'hello').content).toContain('data:text/plain;base64,');
  });
});

describe('Data Files (10 tools) across JSON/XML/YAML/TOML/CSV/SQL', () => {
  const sampleJson = JSON.stringify([{ name: 'Alice', email: 'alice@example.com', phone: '555-123-4567' }]);
  const sampleCsv = 'name,role\nAlice,Admin\nBob,User';
  const dataCat = categories.find((c) => c.id === 'data');

  it('runs all 10 Data Files tools across multiple formats', () => {
    dataCat.tools.forEach((tool) => {
      const input = tool.id === 'csv-to-json' || tool.id === 'data-sql' ? sampleCsv : sampleJson;
      const res = processDataTool(tool.id, input, { targetExt: 'yaml' });
      expect(res.content).toBeTruthy();
    });

    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'xml' }).content).toContain('<a>1</a>');
    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'yaml' }).content).toContain('a: 1');
    expect(processDataTool('data-convert', '{"a":1}', { targetExt: 'toml' }).content).toContain('a = 1');
    expect(processDataTool('data-convert', '[{"a":1}]', { targetExt: 'csv' }).content).toContain('a\n1');
    expect(processDataTool('data-mask', sampleJson).content).toContain('***@***.***');
    expect(processDataTool('data-sql', sampleCsv).content).toContain('INSERT INTO records');
  });
});

describe('Spreadsheets (10 tools) across CSV/TSV/Pipe/Semicolon', () => {
  const sampleCsv = 'id,name\n1,Alice\n1,Alice\n,\n2,Bob';
  const sheetCat = categories.find((c) => c.id === 'spreadsheets');

  it('runs all 10 Spreadsheets tools cleanly', () => {
    sheetCat.tools.forEach((tool) => {
      const res = processSpreadsheetTool(tool.id, sampleCsv, { outDelim: 'tab' });
      expect(res.content).toBeTruthy();
    });
    expect(processSpreadsheetTool('csv-delim', 'a,b\n1,2', { outDelim: 'semi' }).content).toBe('a;b\n1;2');
    expect(processSpreadsheetTool('sheet-dedup', sampleCsv).content.split('\n')).toHaveLength(4);
  });
});

describe('Fonts, Documents, Presentations, E-books & PDFs (50 tools)', () => {
  const fontFile = new File([new Uint8Array([0, 1, 0, 0, 65, 66])], 'Inter-Regular.ttf', { type: 'font/ttf' });
  const docFile = new File([new TextEncoder().encode('%PDF-1.4\n1 0 obj << /Type /Page >>\nHello Filation Document')], 'sample.pdf', { type: 'application/pdf' });

  it('runs all 10 Fonts tools across TTF/OTF/WOFF/WOFF2/EOT', async () => {
    const fontCat = categories.find((c) => c.id === 'fonts');
    for (const tool of fontCat.tools) {
      const res = await processFontTool(tool.id, fontFile, { targetExt: 'woff2' });
      expect(res.ext).toBeTruthy();
      expect(res.blob || res.content).toBeTruthy();
    }
  });

  it('runs all 40 E-book, Presentation, Document & PDF tools', async () => {
    const docCats = categories.filter((c) => ['ebooks', 'presentations', 'documents', 'pdfs'].includes(c.id));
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
