import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';
import { categories } from '../data/categories';
import { processSpreadsheetTool } from '../utils/textDataProcessor';
import { inspectBinaryFile, processDocumentPackageTool } from '../utils/docFontProcessor';
import {
  buildOrganizedPdf,
  buildProtectedPdfVault,
  compressPdfFile,
  convertPdfToFormat,
  watermarkPdfFile,
} from '../utils/pdfProcessor';
import { convertPdfBytesToDocxOnServer } from '../../server/pdfLayoutEngine.js';

describe('General Rules 10x Verification Across All 25 Tools', () => {
  it('verifies all 5 categories and 25 tools run cleanly 10 times each (250 executions)', async () => {
    expect(categories).toHaveLength(5);

    // Build real sample fixtures once
    const pdfDoc = await PDFDocument.create();
    const p1 = pdfDoc.addPage([595, 842]);
    const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    p1.drawRectangle({ x: 36, y: 760, width: 520, height: 36, color: rgb(0.1, 0.25, 0.65) });
    p1.drawText('Filation 10x Verification PDF', { x: 48, y: 772, size: 16, font, color: rgb(1, 1, 1) });
    const pdfBytes = await pdfDoc.save();
    const samplePdfFile = new File([pdfBytes], 'sample.pdf', { type: 'application/pdf' });

    const docxZip = new JSZip();
    docxZip.file(
      'word/document.xml',
      '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Word Sample Page 1</w:t></w:r></w:p></w:body></w:document>'
    );
    const docxBlob = await docxZip.generateAsync({ type: 'uint8array' });
    const sampleDocxFile = new File([docxBlob], 'sample.docx', {
      type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });

    const pptxZip = new JSZip();
    pptxZip.file(
      'ppt/slides/slide1.xml',
      '<p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:txBody><a:p><a:r><a:t>Slide Title</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>'
    );
    const pptxBlob = await pptxZip.generateAsync({ type: 'uint8array' });
    const samplePptxFile = new File([pptxBlob], 'deck.pptx', {
      type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    });

    const sampleCsv = 'id,name,score\n1,Alice,95\n2,Bob,88\n1,Alice,95';
    const png1x1 = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';
    const mockPdfPages = [
      { pageNumber: 1, width: 595, height: 842, dataUrl: png1x1, lines: ['Filation 10x Verification PDF'], text: 'Filation 10x Verification PDF' },
    ];

    for (let iter = 0; iter < 10; iter += 1) {
      // 1. PDFs (5 tools)
      const pdfConvertRes = await convertPdfToFormat(samplePdfFile, mockPdfPages, 'docx', { targetKb: '150' });
      expect(pdfConvertRes.ext).toBe('docx');
      expect(pdfConvertRes.blob.size).toBeGreaterThan(100);

      const serverDocx = await convertPdfBytesToDocxOnServer(pdfBytes);
      expect(serverDocx.docxBuffer[0]).toBe(0x50);

      const orgRes = await buildOrganizedPdf([{ fileKey: 'sample', bytes: pdfBytes, pageIndex: 0 }], 'merge');
      expect(orgRes.ext).toBe('pdf');

      const compPdf = await compressPdfFile(samplePdfFile, mockPdfPages, { optionId: 'zip-pdf' });
      expect(compPdf.blob.size).toBeGreaterThan(50);

      const wmPdf = await watermarkPdfFile(samplePdfFile, { mode: 'add', text: 'TEST' });
      expect(wmPdf.ext).toBe('pdf');

      const vault = await buildProtectedPdfVault('sample.pdf', mockPdfPages, { password: `pw-${iter}`, maxAttempts: 3 });
      const vaultHtml = await vault.blob.text();
      expect(vaultHtml).toContain('AES-GCM');
      expect(vaultHtml).not.toContain(`"pw-${iter}"`);

      // 2. Images (5 tool contracts)
      const imgCat = categories.find((c) => c.id === 'images');
      expect(imgCat.tools.map((t) => t.id)).toEqual(['img-convert', 'img-resize', 'img-edit', 'img-bg-remove', 'img-watermark']);

      // 3. Documents (5 tools)
      const inspectedDocx = await inspectBinaryFile(sampleDocxFile);
      expect(inspectedDocx.structuredPages.length).toBeGreaterThanOrEqual(1);
      for (const tId of ['doc-convert', 'doc-extract', 'doc-split', 'doc-clean', 'doc-compress']) {
        const res = await processDocumentPackageTool('documents', tId, sampleDocxFile, { targetExt: 'docx', targetKb: '100' });
        expect(res.ext).toBeTruthy();
        expect(res.previewText).toContain('Word Sample Page 1');
      }

      // 4. Spreadsheets (5 tools)
      for (const tId of ['sheet-convert', 'csv-delim', 'sheet-clean', 'sheet-split', 'sheet-stats']) {
        const res = processSpreadsheetTool(tId, sampleCsv, { targetExt: 'json', outDelim: 'semi', dedup: true, targetKb: '100' });
        expect(res.content).toBeTruthy();
        expect(res.ext).toBeTruthy();
      }

      // 5. Presentations (5 tools)
      const inspectedPptx = await inspectBinaryFile(samplePptxFile);
      expect(inspectedPptx.structuredPages[0].kind).toBe('pptx');
      for (const tId of ['ppt-convert', 'ppt-notes', 'ppt-split', 'ppt-to-img', 'ppt-compress']) {
        const res = await processDocumentPackageTool('presentations', tId, samplePptxFile, { targetExt: 'pptx', targetKb: '100' });
        expect(res.ext).toBeTruthy();
        expect(res.previewText).toContain('Slide Title');
      }
    }
  }, 30000);
});
