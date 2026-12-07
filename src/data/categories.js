import bg1 from '../assets/backgrounds/background-1.webp';
import bg3 from '../assets/backgrounds/background-3.webp';
import bg6 from '../assets/backgrounds/background-6.webp';
import bg7 from '../assets/backgrounds/background-7.webp';
import bg10 from '../assets/backgrounds/background-10.webp';

export const categories = [
  {
    id: 'pdfs',
    number: '01',
    title: 'PDFs',
    description: 'Merge, split, compress and preserve essential PDF archives.',
    color: '#EF4444',
    background: bg1,
    tools: [
      { id: 'pdf-convert', shortName: 'Convert', name: 'PDF Converter', description: 'Convert PDF to Word (DOCX), TXT, HTML, Images, or back to PDF.' },
      { id: 'pdf-organize', shortName: 'Split / Merge', name: 'Page Splitter & Merger', description: 'Split pages, extract ranges, or combine multiple PDFs.' },
      { id: 'pdf-compress', shortName: 'Compress', name: 'PDF Compressor', description: 'Reduce PDF file size toward a Target KB.' },
      { id: 'pdf-watermark', shortName: 'Watermark & Sign', name: 'Watermark & Clean', description: 'Stamp custom watermarks, page numbers, or strip overlays.' },
      { id: 'pdf-protect', shortName: 'Protect / OCR', name: 'Protect & OCR Text', description: 'Extract searchable OCR text or apply document protection.' },
    ],
  },
  {
    id: 'images',
    number: '02',
    title: 'Images',
    description: 'Convert, resize, crop and cherish visual memories with ease.',
    color: '#3B82F6',
    background: bg3,
    tools: [
      { id: 'img-convert', shortName: 'Convert', name: 'Format Converter', description: 'Convert between JPEG, PNG, WebP, GIF, SVG, AVIF, BMP, TIFF, ICO, HEIC, and PDF with optional Target KB.' },
      { id: 'img-resize', shortName: 'Resize', name: 'Image Resizer', description: 'Resize by 10 measurement units or automatically by Target KB.' },
      { id: 'img-edit', shortName: 'Edit', name: 'Image Studio (Crop, Rotate, Filters)', description: 'Crop with zoom/pan, rotate to any angle, flip, and apply 20 filter controls & presets.' },
      { id: 'img-bg-remove', shortName: 'Remove BG', name: 'Background Remover', description: 'Auto-remove backgrounds or manually Erase/Restore with zoom and undo.' },
      { id: 'img-watermark', shortName: 'Watermark & EXIF', name: 'Watermark & EXIF Cleaner', description: 'Add watermarks, detect & selectively delete watermarks, and strip EXIF/GPS metadata.' },
    ],
  },
  {
    id: 'documents',
    number: '03',
    title: 'Documents',
    description: 'Edit and convert formal DOCX, DOC and ODT records.',
    color: '#10B981',
    background: bg6,
    tools: [
      { id: 'doc-convert', shortName: 'Convert', name: 'Document Converter', description: 'Convert between DOCX, DOC, ODT, RTF, TXT, and PDF.' },
      { id: 'doc-extract', shortName: 'Extract Text', name: 'Text & Structure Extractor', description: 'Pull out clean plain text from documents.' },
      { id: 'doc-split', shortName: 'Split / Merge', name: 'Document Splitter & Merger', description: 'Split long documents by section or merge files.' },
      { id: 'doc-clean', shortName: 'Clean Metadata', name: 'Revision & Metadata Cleaner', description: 'Strip author info, tracked changes, and hidden comments.' },
      { id: 'doc-compress', shortName: 'Compress', name: 'Document Compressor', description: 'Shrink document size toward a Target KB.' },
    ],
  },
  {
    id: 'spreadsheets',
    number: '04',
    title: 'Spreadsheets',
    description: 'Manage budgets, XLSX, CSV and ODS financial ledgers.',
    color: '#8B5CF6',
    background: bg7,
    tools: [
      { id: 'sheet-convert', shortName: 'Convert', name: 'Spreadsheet Converter', description: 'Convert between CSV, TSV, XLSX, ODS, JSON, and PDF.' },
      { id: 'csv-delim', shortName: 'Delimiter', name: 'CSV Delimiter Switcher', description: 'Switch between comma, semicolon, tab, and pipe delimiters.' },
      { id: 'sheet-clean', shortName: 'Clean & Dedup', name: 'Row Cleaner & Deduplicator', description: 'Remove duplicate rows, drop blanks, and trim cells.' },
      { id: 'sheet-split', shortName: 'Split / Merge', name: 'Sheet Splitter', description: 'Split large spreadsheets by row count or merge files.' },
      { id: 'sheet-stats', shortName: 'Summary', name: 'Column & Row Inspector', description: 'Inspect headers, row counts, and flattened cell summary.' },
    ],
  },
  {
    id: 'presentations',
    number: '05',
    title: 'Presentations',
    description: 'Build, edit and convert PPT and PPTX slide decks.',
    color: '#F59E0B',
    background: bg10,
    tools: [
      { id: 'ppt-convert', shortName: 'Convert', name: 'Presentation Converter', description: 'Convert between PPTX, PPT, ODP, KEY, and PDF.' },
      { id: 'ppt-notes', shortName: 'Extract Notes', name: 'Speaker Notes & Text', description: 'Export all slide text and speaker notes to TXT or HTML.' },
      { id: 'ppt-split', shortName: 'Split / Merge', name: 'Slide Splitter & Merger', description: 'Extract specific slide ranges or combine multiple decks.' },
      { id: 'ppt-to-img', shortName: 'To Images', name: 'Slides to Images / HTML', description: 'Export slide previews as shareable images or web slides.' },
      { id: 'ppt-compress', shortName: 'Compress', name: 'Deck Compressor', description: 'Shrink presentation file size toward a Target KB.' },
    ],
  },
];
